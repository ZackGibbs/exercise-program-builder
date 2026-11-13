import "./styles.css";
import { loadCatalog } from "./data/catalog.ts";
import { remapPlacement, remapProgram, stepVariation } from "./model/ladder.ts";
import {
  addExercise,
  buildFromGoal,
  changeSets,
  emptyProgram,
  fewestDay,
  programText,
  removeExercise,
} from "./model/program.ts";
import { computeVolumes } from "./model/volume.ts";
import { track } from "./analytics/events.ts";
import {
  clampTarget,
  DEFAULT_SETTINGS,
  INTENSITY_PRESETS,
  loadState,
  saveState,
  STATE_VERSION,
} from "./state/store.ts";
import { controlsMarkup, figureToggleMarkup } from "./ui/controls.ts";
import { dayColumnsMarkup } from "./ui/days.ts";
import { heroMarkup, heroStatsMarkup } from "./ui/hero.ts";
import { regionTip, renderFigures, tipMarkup } from "./ui/map.ts";
import { barsMarkup, detailMarkup, gapsMarkup, legendMarkup, scoreMarkup, tallyMarkup } from "./ui/panel.ts";
import { emailCaptureMarkup, submitEmail } from "./ui/emailCapture.ts";
import { shareUrl, takeSharedState } from "./state/share.ts";
import type { AppState, DayCount, EquipmentChoice, Level } from "./types.ts";

const COPY_LABEL = "Copy program as text";
const SHARE_LABEL = "Copy shareable link";

/**
 * The one window listener this module adds. Held here so a remount replaces it
 * rather than stacking a second one bound to the previous, discarded state: two
 * live listeners race, and the stale one wins by being registered first.
 */
let hashListener: (() => void) | null = null;

export function shellMarkup(): string {
  return `<div class="wrap">
  <!--
    One grid, seven children, so a phone can reorder them: the headline and score
    first, then the map, then the settings and the lifts. On a wide screen the two dark cards sit side by side as one stage.
  -->
  <div class="board">
    <section class="stage lead" aria-label="Coverage">
      <header class="top" id="hero"></header>
      <p class="score" id="summary"></p>
      <ul class="tally" id="tally" aria-label="Major muscle groups by status"></ul>
    </section>
    <!--
      Not part of the dark stage. The figure's fills, textures and separation
      lines were tuned against the page's own light and dark palettes, so the
      map keeps those rather than taking the stage's recoloured ones.
    -->
    <section class="mapcard" aria-label="Muscle map">
      <div class="maphead"><h2>Muscle map</h2><div id="figureToggle"></div></div>
      <div class="figures" id="figures"></div>
      <div class="tip" id="tip" hidden aria-hidden="true"></div>
      <div class="legend" id="legend"></div>
      <div id="detail"></div>
    </section>
    <!--
      The gaps, as a card of their own after the map. Under the headline on a
      wide screen; on a phone it lets the map come before the list of fixes.
    -->
    <section class="stage gapscard" aria-label="Gaps"><div id="gaps"></div></section>
    <div class="setupwrap">
      <div id="controls"></div>
      <p class="notice" id="equipNotice" role="status" aria-live="polite"></p>
    </div>
    <section class="days" id="days" aria-label="Workout days"></section>
    <aside class="panel" aria-label="Weekly volume">
      <div id="bars"></div>
      <div class="block">
        <button class="btn primary" data-action="copy" id="copyBtn">${COPY_LABEL}</button>
        <button class="btn" data-action="share" id="shareBtn">${SHARE_LABEL}</button>
        <textarea id="copyText" hidden readonly aria-label="Program as plain text"></textarea>
        <div id="emailCapture"></div>
      </div>
      <div class="block">
        <details>
          <summary>How the map counts sets</summary>
          <p>Each exercise adds a full set to the muscle groups it trains directly and half a set to the groups it trains indirectly, a fractional-counting approach used in recent training-volume research. An exercise counts once per muscle group, however many regions of that group it works.</p>
          <p>The default target of 10 to 20 weekly sets per muscle reflects the dose-response findings summarized by Schoenfeld, Ogborn and Krieger (2017). Newer lifters often grow well on less, so adjust the target to fit you.</p>
          <p>Training frequency is shown separately from volume because they are different things: ten sets spread over two days is not the same week as ten sets in one. Schoenfeld, Ogborn and Krieger (2016) is the review behind showing it. The day count beside each bar reports what your week does and sets no target.</p>
        <p>Most muscle mappings now trace to an open-access study, and the few that do not are marked draft in the data. <a href="/how-it-works.html">How this works</a> says which, and what each source does and does not cover.</p>
        <p>Exercises marked <b>Core lift</b> are well studied compound patterns that make sensible defaults to build a week around. The mark does not say they suit you better than the alternatives, or that swapping one out is a mistake. Treat it as a starting point, not a ranking.</p>
        </details>
        <p class="meta"><a href="/how-it-works.html">How this works: the counting rules and their sources</a></p>
        <p class="meta"><a href="/privacy.html">Privacy</a> &middot; <a href="/terms.html">Terms</a> &middot; <a href="/attributions.html">Attributions</a></p>
        <p class="note">General education, not medical advice.</p>
      </div>
    </aside>
    <footer class="foot" id="stats"></footer>
  </div>
</div>`;
}

export function mount(root: HTMLElement): void {
  const catalog = loadCatalog();
  // A link someone was sent is the reason they opened the page, so it beats
  // whatever this browser happens to have stored. Taking it strips the hash.
  const shared = takeSharedState(catalog);
  const stored = shared ?? loadState(catalog);
  const state: AppState = stored ?? {
    version: STATE_VERSION,
    ...DEFAULT_SETTINGS,
    program: buildFromGoal(catalog, DEFAULT_SETTINGS),
  };
  if (!stored) track("program_created", { days: state.days, equipment: state.equipment });

  let selectedRegion: string | null = null;
  let hoveredFamily: string | null = null;
  let howToFamily: string | null = null;
  /** Which row the open how-to belongs to, as "day-index". The family alone is
   *  not enough: the same lift can appear on two days. */
  let howToAt: string | null = null;
  /**
   * Which day the narrow layout shows. View state, not program state: it is
   * nobody's business but this browser tab's, so it stays out of the one
   * serializable object that a future sync would carry.
   */
  let visibleDay = 0;
  /**
   * Whether the settings card is unfolded. Starts folded at every width: most
   * people set these once, and open they pushed the lifts a screen down. After
   * that it follows whatever the reader does with it, so a re-render never
   * folds the card back up under their hands.
   */
  let setupOpen = false;

  root.innerHTML = shellMarkup();
  // The hero reads only the catalog, which cannot change while the page is
  // open, so it is written once rather than on every render.
  const heroEl = root.querySelector("#hero");
  if (heroEl) heroEl.innerHTML = heroMarkup(catalog);
  const statsEl = root.querySelector("#stats");
  if (statsEl) statsEl.innerHTML = heroStatsMarkup(catalog);
  const part = (id: string): HTMLElement => {
    const el = root.querySelector<HTMLElement>(`#${id}`);
    if (!el) throw new Error(`missing shell element #${id}`);
    return el;
  };

  const figures = part("figures");
  const days = part("days");

  /**
   * A re-render replaces whole subtrees, which would drop the keyboard user's place.
   * These two rebuild a selector for the focused control and put focus back on its
   * replacement, so stepping a ladder twice does not cost two tab traversals.
   */
  const FOCUS_ATTRS = ["data-d", "data-i", "data-delta", "data-dir", "data-n", "data-f", "data-figure"];

  function focusedSelector(): string | null {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body || !root.contains(el)) return null;
    if (el.id) return `#${el.id}`;
    const action = el.getAttribute("data-action");
    if (!action) return null;
    const parts = [`[data-action="${action}"]`];
    for (const attr of FOCUS_ATTRS) {
      const value = el.getAttribute(attr);
      if (value !== null) parts.push(`[${attr}="${value}"]`);
    }
    return parts.join("");
  }

  function restoreFocus(selector: string | null): void {
    if (!selector) return;
    const target = root.querySelector<HTMLElement>(selector);
    if (target && !target.hasAttribute("disabled")) target.focus?.();
  }

  function renderPanel(): void {
    const volumes = computeVolumes(state.program, catalog);
    renderFigures(figures, catalog, volumes, state, {
      view: "front",
      selectedRegion,
      // Hover wins: it is the transient one, and the map should keep answering
      // the pointer while the panel stays put on what was chosen.
      hoveredFamily: hoveredFamily ?? howToFamily,
    });
    part("legend").innerHTML = legendMarkup();
    part("summary").innerHTML = scoreMarkup(volumes, catalog, state);
    part("tally").innerHTML = tallyMarkup(volumes, catalog, state);
    part("bars").innerHTML = barsMarkup(volumes, catalog, state, state.program);
    part("detail").innerHTML = detailMarkup(selectedRegion, volumes, catalog, state, state.program);
    part("gaps").innerHTML = gapsMarkup(volumes, catalog, state, state.program);
  }

  function render(): void {
    const focus = focusedSelector();
    part("controls").innerHTML = controlsMarkup(state, catalog.goals, catalog.placementQuestions, setupOpen);
    // Clamped here rather than at every edit: the program is the only thing that
    // can invalidate it, and it is rebuilt from scratch on every render anyway.
    if (visibleDay >= state.program.length) visibleDay = 0;
    // An edit can move or remove the row the how-to was opened on. If the row
    // at that position is no longer the same lift, close it rather than let it
    // reopen under whatever slid into its place.
    if (howToAt !== null) {
      const [d, i] = howToAt.split("-").map(Number);
      if (state.program[d ?? -1]?.[i ?? -1]?.family !== howToFamily) {
        howToAt = null;
        howToFamily = null;
      }
    }
    days.innerHTML = dayColumnsMarkup(state.program, catalog, state, howToFamily, visibleDay, howToAt);
    // Here and not in renderPanel: that one runs on every hover, and rewriting
    // the switch then would pull focus out from under a keyboard user.
    part("figureToggle").innerHTML = figureToggleMarkup(state);
    part("emailCapture").innerHTML = emailCaptureMarkup();
    renderPanel();
    saveState(state);
    restoreFocus(focus);
  }

  function toggleRegion(regionId: string | null): void {
    selectedRegion = selectedRegion === regionId ? null : regionId;
    renderPanel();
  }

  function copyProgram(): void {
    const text = programText(state.program, catalog, state);
    track("program_copied", { days: state.days, equipment: state.equipment });
    const area = root.querySelector<HTMLTextAreaElement>("#copyText");
    const button = root.querySelector<HTMLButtonElement>("#copyBtn");
    const fallback = (): void => {
      if (!area) return;
      area.hidden = false;
      area.value = text;
      area.focus();
      area.select();
      if (button) button.textContent = "Select the text below to copy";
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        if (!button) return;
        button.textContent = "Copied";
        setTimeout(() => {
          button.textContent = COPY_LABEL;
        }, 1800);
      }, fallback);
    } else {
      fallback();
    }
  }

  /**
   * The link carries the program itself, so it needs no server and keeps
   * working if this tool ever goes away. Same clipboard fallback as the text
   * copy: a browser that refuses the clipboard shows the value to select.
   */
  function copyLink(): void {
    const url = shareUrl(state);
    track("program_shared", { days: state.days, equipment: state.equipment });
    const area = root.querySelector<HTMLTextAreaElement>("#copyText");
    const button = root.querySelector<HTMLButtonElement>("#shareBtn");
    const fallback = (): void => {
      if (!area) return;
      area.hidden = false;
      area.value = url;
      area.focus();
      area.select();
      if (button) button.textContent = "Select the link below to copy";
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(() => {
        if (!button) return;
        button.textContent = "Link copied";
        setTimeout(() => {
          button.textContent = SHARE_LABEL;
        }, 1800);
      }, fallback);
    } else {
      fallback();
    }
  }

  root.addEventListener("click", (event) => {
    const target = event.target as Element | null;
    if (!target?.closest) return;

    const region = target.closest("[data-region]");
    if (region) {
      toggleRegion(region.getAttribute("data-region"));
      return;
    }

    // The headline button points at the settings. Folded, that is one line, so
    // following the link also opens it: arriving at a closed card is no answer.
    if (target.closest('a[href="#controls"]')) {
      // The scroll is done here rather than left to the link: the re-render
      // that opens the card landed mid-jump and the page stayed where it was.
      event.preventDefault();
      if (!setupOpen) {
        setupOpen = true;
        render();
      }
      part("controls").scrollIntoView?.({ block: "start" });
      return;
    }

    const button = target.closest("[data-action]");
    if (!button) return;
    const day = Number(button.getAttribute("data-d"));
    const index = Number(button.getAttribute("data-i"));

    switch (button.getAttribute("data-action")) {
      case "days":
        state.days = Number(button.getAttribute("data-n")) as DayCount;
        state.program = buildFromGoal(catalog, state);
        track("template_loaded", { days: state.days, equipment: state.equipment });
        break;
      case "figure": {
        const next = button.getAttribute("data-figure");
        if (next === "male" || next === "female") state.figure = next;
        break;
      }
      case "template":
        state.program = buildFromGoal(catalog, state);
        track("template_loaded", { days: state.days, equipment: state.equipment });
        break;
      case "clear":
        state.program = emptyProgram(state.days);
        howToFamily = null;
        break;
      case "remove":
        state.program = removeExercise(state.program, day, index);
        hoveredFamily = null;
        howToFamily = null;
        break;
      case "sets":
        state.program = changeSets(
          state.program,
          day,
          index,
          Number(button.getAttribute("data-delta")),
        );
        break;
      case "step": {
        const entry = state.program[day]?.[index];
        const family = entry ? catalog.familyById.get(entry.family) : undefined;
        if (!entry || !family) return;
        const dir = Number(button.getAttribute("data-dir")) as -1 | 1;
        const variation = stepVariation(family, state.equipment, entry.variation, dir);
        if (variation !== entry.variation) {
          track("exercise_swapped", { direction: dir === 1 ? "harder" : "easier" });
        }
        state.program = state.program.map((entries, d) =>
          d === day
            ? entries.map((e, i) => (i === index ? { ...e, variation } : e))
            : entries,
        );
        break;
      }
      case "add": {
        const select = root.querySelector<HTMLSelectElement>(`#add-${day}`);
        if (!select) return;
        state.program = addExercise(state.program, day, select.value, catalog, state);
        break;
      }
      case "suggest": {
        const familyId = button.getAttribute("data-f");
        if (!familyId) return;
        state.program = addExercise(
          state.program,
          fewestDay(state.program),
          familyId,
          catalog,
          state,
        );
        track("gap_fixed", { group: button.getAttribute("data-group") ?? "" });
        break;
      }
      case "day": {
        const picked = Number(button.getAttribute("data-d"));
        if (Number.isInteger(picked) && picked >= 0 && picked < state.program.length) {
          visibleDay = picked;
        }
        break;
      }
      case "howto":
        {
          const at = `${button.getAttribute("data-d")}-${button.getAttribute("data-i")}`;
          const closing = howToAt === at;
          howToAt = closing ? null : at;
          howToFamily = closing ? null : button.getAttribute("data-f");
        }
        break;
      case "outbound": {
        // Two markups share this action: how-to links carry data-f, affiliate
        // links carry data-host. Send whichever is there, never an empty one.
        const familyId = button.getAttribute("data-f");
        const host = button.getAttribute("data-host");
        track("outbound_link_clicked", {
          ...(familyId ? { family: familyId } : {}),
          ...(host ? { host } : {}),
        });
        return;
      }
      case "copy":
        copyProgram();
        return;
      case "share":
        copyLink();
        return;
      default:
        return;
    }
    render();
  });

  root.addEventListener("submit", (event) => {
    const form = (event.target as Element | null)?.closest?.('[data-action="email-form"]');
    if (!form) return;
    event.preventDefault();
    const input = form.querySelector<HTMLInputElement>("#emailAddress");
    const status = form.querySelector<HTMLElement>(".email-status");
    if (!input) return;
    void submitEmail(input.value, programText(state.program, catalog, state)).then((result) => {
      if (!status) return;
      if (result === "sent") {
        status.textContent = "Sent. Check your inbox.";
        input.value = "";
      } else if (result === "invalid") {
        status.textContent = "That does not look like an email address.";
      } else {
        status.textContent = "Email is not available right now.";
      }
    });
  });

  root.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      hideTip();
      return;
    }
    if (event.key !== "Enter" && event.key !== " ") return;
    const region = (event.target as Element | null)?.closest?.("[data-region]");
    if (!region) return;
    event.preventDefault();
    const regionId = region.getAttribute("data-region");
    toggleRegion(regionId);
    const again = root.querySelector<SVGElement & HTMLElement>(`[data-region="${regionId}"]`);
    again?.focus?.();
  });

  root.addEventListener("change", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    // The four chip settings are radio groups: the radio that changed carries
    // the setting in its name and the choice in its value.
    // Only a radio may speak for a chip setting. Reading the fieldset's own id
    // here let a change event dispatched at the group, with a made up value
    // property, change the setting: a path no person can take, and one that
    // kept a dozen old dropdown tests green after the dropdowns were gone.
    const isRadio = target instanceof HTMLInputElement && target.type === "radio";
    const key = isRadio ? target.name : target instanceof HTMLFieldSetElement ? "" : target.id;
    if (key === "equip") {
      const before = state.program.flat().length;
      state.equipment = (target as HTMLInputElement).value as EquipmentChoice;
      state.program = remapProgram(state.program, catalog, state.equipment);
      const removed = before - state.program.flat().length;
      part("equipNotice").textContent =
        removed > 0
          ? `${removed} ${removed === 1 ? "exercise was" : "exercises were"} removed because your equipment does not reach them.`
          : "";
    } else if (key === "goal") {
      state.goal = (target as HTMLSelectElement).value;
      state.program = buildFromGoal(catalog, state);
      track("template_loaded", { days: state.days, equipment: state.equipment });
    } else if (key === "intensity") {
      const next = (target as HTMLSelectElement).value as AppState["intensity"];
      state.intensity = next;
      const preset = next === "custom" ? undefined : INTENSITY_PRESETS[next];
      if (preset) {
        state.min = preset.min;
        state.max = preset.max;
      }
    } else if (key === "level") {
      state.level = Number((target as HTMLSelectElement).value) as Level;
    } else if (target.id === "min" || target.id === "max") {
      const next = clampTarget(state, target.id, Number((target as HTMLInputElement).value));
      state.min = next.min;
      state.max = next.max;
    } else if (target.getAttribute("data-action") === "place") {
      const familyId = target.getAttribute("data-f");
      const value = (target as HTMLSelectElement).value;
      if (!familyId) return;
      const next = { ...state.placement };
      // The empty option means "use my starting level", which is an absent key
      // rather than a stored empty string: the state should hold no answer.
      if (value === "") delete next[familyId];
      else next[familyId] = value;
      state.placement = next;
      state.program = remapPlacement(state.program, catalog, state, familyId);
    } else {
      return;
    }
    render();
  });

  /**
   * The muscle tooltip. The figure is the thing people look at, so hovering a
   * muscle answers the obvious question where the pointer already is, rather
   * than only outlining the shape and making them hunt for the panel.
   *
   * It follows the pointer on hover and sits under the shape on keyboard focus,
   * which is where someone tabbing the map is looking. It is decoration for
   * assistive tech: the region's own aria-label carries the same sentence.
   */
  function showTip(region: Element, at: { x: number; y: number } | null): void {
    const tip = part("tip");
    const info = regionTip(
      region.getAttribute("data-region") ?? "",
      computeVolumes(state.program, catalog),
      catalog,
      state,
    );
    if (!info) {
      hideTip();
      return;
    }
    tip.innerHTML = tipMarkup(info);
    tip.hidden = false;
    const box = tip.getBoundingClientRect?.() ?? { width: 0, height: 0 };
    const point = at ?? (() => {
      const r = region.getBoundingClientRect?.();
      return r ? { x: r.left + r.width / 2, y: r.top } : { x: 0, y: 0 };
    })();
    // Clamped to the viewport, so a muscle near an edge does not push the
    // tooltip off screen. 14px keeps it clear of the pointer itself.
    const width = window.innerWidth || 0;
    const left = Math.max(8, Math.min(point.x + 14, width - box.width - 8));
    const top = Math.max(8, point.y - box.height - 10);
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  }

  function hideTip(): void {
    const tip = part("tip");
    if (!tip.hidden) tip.hidden = true;
  }

  root.addEventListener(
    "toggle",
    (event) => {
      const el = event.target as HTMLElement | null;
      if (el instanceof HTMLDetailsElement && el.classList.contains("setup")) {
        setupOpen = el.open;
      }
    },
    true,
  );

  figures.addEventListener("pointerover", (event) => {
    const region = (event.target as Element | null)?.closest?.("[data-region]");
    if (!region) return;
    const point = event instanceof MouseEvent ? { x: event.clientX, y: event.clientY } : null;
    showTip(region, point);
  });

  figures.addEventListener("pointermove", (event) => {
    if (part("tip").hidden) return;
    const region = (event.target as Element | null)?.closest?.("[data-region]");
    if (!region) return;
    showTip(region, { x: event.clientX, y: event.clientY });
  });

  figures.addEventListener("pointerout", (event) => {
    const to = (event as PointerEvent).relatedTarget as Element | null;
    // Moving between two muscles keeps it up; leaving the figure closes it.
    if (to?.closest?.("[data-region]")) return;
    hideTip();
  });

  figures.addEventListener("focusin", (event) => {
    const region = (event.target as Element | null)?.closest?.("[data-region]");
    if (!region) return;
    showTip(region, null);
  });

  figures.addEventListener("focusout", () => hideTip());
  figures.addEventListener("pointerdown", () => hideTip());
  window.addEventListener("scroll", () => hideTip(), { passive: true });

  /**
   * A finger is not a hover. A touch browser sends a made up mouseover ahead of
   * the click, and iOS Safari drops the click when that mouseover changes the
   * page. Redrawing the map here did exactly that, so the first tap on a row
   * was eaten and How needed a second. Pointer events arrive before the made up
   * mouse ones and say what kind of pointer it was, so that is remembered and a
   * touch is let through untouched.
   */
  let lastPointer = "mouse";
  days.addEventListener(
    "pointerover",
    (event) => {
      lastPointer = (event as PointerEvent).pointerType || "mouse";
    },
    true,
  );

  days.addEventListener("mouseover", (event) => {
    if (lastPointer === "touch") return;
    const row = (event.target as Element | null)?.closest?.(".item");
    const familyId = row?.getAttribute("data-f") ?? null;
    if (familyId !== hoveredFamily) {
      hoveredFamily = familyId;
      renderPanel();
    }
  });

  days.addEventListener("mouseleave", () => {
    if (hoveredFamily !== null) {
      hoveredFamily = null;
      renderPanel();
    }
  });

  /**
   * The same outline from the keyboard. SPEC.md says hovering or focusing an
   * exercise shows what it trains, and only the pointer half was wired, so a
   * keyboard user tabbing a day column saw nothing move.
   *
   * focusin, not focus, because focus does not bubble. Moving between two
   * controls in one row lands on the same family and re-renders nothing.
   */
  days.addEventListener("focusin", (event) => {
    const row = (event.target as Element | null)?.closest?.(".item");
    const familyId = row?.getAttribute("data-f") ?? null;
    if (familyId !== hoveredFamily) {
      hoveredFamily = familyId;
      renderPanel();
    }
  });

  days.addEventListener("focusout", (event) => {
    // Leaving one control for another inside the columns is not leaving: the
    // focusin that follows decides. Only a destination outside clears.
    const to = (event as FocusEvent).relatedTarget as Node | null;
    if (to && days.contains(to)) return;
    if (hoveredFamily !== null) {
      hoveredFamily = null;
      renderPanel();
    }
  });

  /**
   * Changing only the hash is a same-document navigation: nothing reloads. A
   * link pasted into a tab that already has the builder open would otherwise
   * do nothing at all, which is how it looks to anyone who was sent one.
   */
  if (hashListener) window.removeEventListener("hashchange", hashListener);
  hashListener = () => {
    const incoming = takeSharedState(catalog);
    if (!incoming) return;
    Object.assign(state, incoming);
    selectedRegion = null;
    hoveredFamily = null;
    howToFamily = null;
    render();
  };
  window.addEventListener("hashchange", hashListener);

  render();
}

if (!import.meta.env.VITEST) {
  const root = document.getElementById("app");
  if (root) mount(root);
}
