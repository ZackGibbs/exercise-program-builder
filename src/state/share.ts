import type { Catalog } from "../data/catalog.ts";
import { sanitizeState, STATE_VERSION } from "./store.ts";
import type { AppState } from "../types.ts";

/**
 * A program in the url hash, so one can be sent to someone.
 *
 * SPEC.md asks for plain name fragments and no secrets, so this is readable
 * text rather than an encoded blob: a reader can see exactly what a link they
 * were sent will load before they open it, and so can we when one is reported
 * as broken. Only `;` `,` and `:` separate things, all three legal in a
 * fragment, and every value is an id or a small number that already lives in
 * the state object. Nothing personal is in the state object to leak.
 *
 * Validation is not duplicated here. The decoded shape goes through
 * `sanitizeState`, the same gate stored state passes, so a hand-edited link
 * can do nothing that hand-edited storage could not.
 */

const SEP_DAY = ";";
const SEP_ENTRY = ",";
const SEP_FIELD = ":";

function encodeProgram(state: AppState): string {
  return state.program
    .map((day) =>
      day.map((e) => [e.family, e.variation, e.sets].join(SEP_FIELD)).join(SEP_ENTRY),
    )
    .join(SEP_DAY);
}

/** The hash body for a state, with no leading `#`. */
export function encodeShare(state: AppState): string {
  return [
    `v=${state.version}`,
    `d=${state.days}`,
    `e=${state.equipment}`,
    `l=${state.level}`,
    `i=${state.intensity}`,
    `g=${state.goal}`,
    `f=${state.figure}`,
    `t=${state.min}-${state.max}`,
    `p=${encodeProgram(state)}`,
  ].join("&");
}

function fields(hash: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const part of hash.replace(/^#/, "").split("&")) {
    const at = part.indexOf("=");
    if (at > 0) out.set(part.slice(0, at), part.slice(at + 1));
  }
  return out;
}

/**
 * The state a hash carries, or null when it carries none we can trust.
 *
 * An entry naming data that is no longer in the catalog is dropped and the rest
 * of the program kept, matching how stored state is treated: one retired
 * exercise should not cost someone the link they were sent.
 */
export function decodeShare(hash: string, catalog: Catalog): AppState | null {
  const f = fields(hash);
  if (f.size === 0) return null;
  if (Number(f.get("v")) !== STATE_VERSION) return null;

  const target = (f.get("t") ?? "").split("-");
  const days = Number(f.get("d"));
  const program = (f.get("p") ?? "")
    .split(SEP_DAY)
    .map((day) =>
      day
        .split(SEP_ENTRY)
        .filter((entry) => entry !== "")
        .map((entry) => {
          const [family = "", variation = "", sets = ""] = entry.split(SEP_FIELD);
          return { family, variation, sets: Number(sets) };
        }),
    );

  // A program whose day count disagrees with `d` is a truncated or edited link,
  // not a program: sanitizeState rejects it rather than guessing which is right.
  return sanitizeState(
    {
      version: STATE_VERSION,
      days,
      equipment: f.get("e"),
      level: Number(f.get("l")),
      intensity: f.get("i"),
      goal: f.get("g"),
      figure: f.get("f"),
      min: Number(target[0]),
      max: Number(target[1]),
      program,
    },
    catalog,
  );
}

/** The full url someone can paste to share `state`. */
export function shareUrl(state: AppState): string {
  const { origin, pathname } = window.location;
  return `${origin}${pathname}#${encodeShare(state)}`;
}

/**
 * The state the current url carries, consumed: the hash is stripped so the
 * address bar cannot go stale the moment the program is edited. The program
 * is saved to storage by the caller, so a reload still opens it.
 */
export function takeSharedState(catalog: Catalog): AppState | null {
  let shared: AppState | null = null;
  try {
    shared = decodeShare(window.location.hash, catalog);
  } catch {
    return null;
  }
  if (!shared) return null;
  try {
    history.replaceState(null, "", window.location.pathname + window.location.search);
  } catch {
    window.location.hash = "";
  }
  return shared;
}
