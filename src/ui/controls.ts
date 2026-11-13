import type { Goal, PlacementQuestion, Settings } from "../types.ts";
import { escapeHtml } from "./html.ts";
import { MAX_TARGET, MIN_TARGET } from "../state/store.ts";
import { loadCatalog } from "../data/catalog.ts";

const DAY_COUNTS = [1, 2, 3, 4, 5] as const;

const FIGURE_OPTIONS: Array<[Settings["figure"], string]> = [
  ["male", "Male"],
  ["female", "Female"],
];

const EQUIPMENT_OPTIONS: Array<[Settings["equipment"], string]> = [
  ["full", "Full gym"],
  ["speediance", "Cable gym or Speediance"],
  ["db", "Dumbbells and bands"],
  ["bw", "Bodyweight and bands"],
];

const INTENSITY_OPTIONS: Array<[Settings["intensity"], string]> = [
  ["build", "Build muscle"],
  ["maintain", "Keep what I have"],
  ["push", "Push hard"],
  ["custom", "Custom"],
];

const LEVEL_OPTIONS: Array<[Settings["level"], string]> = [
  [1, "New to lifting"],
  [2, "Some experience"],
  [3, "Experienced"],
];

/**
 * A setting as a row of chips. Underneath it is a radio group, because that is
 * what a set of mutually exclusive choices is: arrow keys move between chips and
 * a screen reader announces "3 of 4" with no script involved. Each radio has an
 * id so focus can be put back on it after the re-render a choice triggers.
 */
function chipGroup(
  key: string,
  legend: string,
  options: Array<[string, string]>,
  current: string,
  hint = "",
): string {
  const chips = options
    .map(
      ([value, label]) =>
        `<label class="chip" for="${escapeHtml(key)}-${escapeHtml(value)}"><input type="radio" name="${escapeHtml(key)}" id="${escapeHtml(key)}-${escapeHtml(value)}" value="${escapeHtml(value)}"${value === current ? " checked" : ""}><span>${escapeHtml(label)}</span></label>`,
    )
    .join("");
  return `<fieldset class="field chips" id="${escapeHtml(key)}">
    <legend>${escapeHtml(legend)}</legend>
    <div class="chiprow">${chips}</div>
    ${hint}
  </fieldset>`;
}

function option(value: string, label: string, selected: boolean): string {
  return `<option value="${escapeHtml(value)}"${selected ? " selected" : ""}>${escapeHtml(label)}</option>`;
}

/**
 * SPEC.md's placement questions. The starting level dropdown stays above as the
 * quick default, so this is strictly an override: a question left unanswered
 * changes nothing at all, and answering one moves only that one exercise.
 *
 * Folded into a details element because seven questions above the program would
 * bury the controls that most people actually touch.
 */
function placementMarkup(settings: Settings, questions: PlacementQuestion[]): string {
  if (questions.length === 0) return "";
  const answered = questions.filter((q) => settings.placement?.[q.family]).length;
  const fields = questions
    .map((question) => {
      const chosen = settings.placement?.[question.family] ?? "";
      const options = [
        option("", "Use my starting level", chosen === ""),
        ...question.answers.map((a) => option(a.variation, a.label, a.variation === chosen)),
      ].join("");
      return `<label class="field">${escapeHtml(question.ask)}
      <select data-action="place" data-f="${escapeHtml(question.family)}">${options}</select>
    </label>`;
    })
    .join("");

  return `<details class="placement"${answered > 0 ? " open" : ""}>
    <summary>Place yourself lift by lift${answered > 0 ? ` (${answered} answered)` : ""}</summary>
    <p class="hint">Answer any of these to set where a lift starts. Anything you skip uses your starting level, as it does now.</p>
    <div class="controls">${fields}</div>
  </details>`;
}

/**
 * One line naming what the settings currently say, shown on the folded card so
 * a phone reader knows what they are opening without opening it. Built from the
 * same option labels the controls use, lower cased mid-sentence, so the summary
 * and the dropdowns can never disagree.
 */
export function setupSummary(settings: Settings, goals: Goal[]): string {
  const lower = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);
  const label = <T,>(options: Array<[T, string]>, value: T): string =>
    lower(options.find(([v]) => v === value)?.[1] ?? "");

  const parts = [
    `${settings.days} days a week`,
    label(EQUIPMENT_OPTIONS, settings.equipment),
    lower(goals.find((g) => g.id === settings.goal)?.name ?? ""),
    settings.intensity === "custom"
      ? `${settings.min} to ${settings.max} sets a week`
      : label(INTENSITY_OPTIONS, settings.intensity),
  ];
  return parts.filter(Boolean).join(", ");
}

/**
 * Which body the map draws. It lives on the map card, not in the settings: it
 * changes nothing about the program, only the drawing beside it, and a switch
 * belongs next to the thing it switches.
 */
export function figureToggleMarkup(settings: Settings): string {
  const buttons = FIGURE_OPTIONS.map(
    ([value, label]) =>
      `<button data-action="figure" data-figure="${value}" aria-pressed="${settings.figure === value}">${label}</button>`,
  ).join("");
  return `<div class="seg" role="group" aria-label="Figure">${buttons}</div>`;
}

export function controlsMarkup(
  settings: Settings,
  goals: Goal[] = loadCatalog().goals,
  questions: PlacementQuestion[] = loadCatalog().placementQuestions,
  setupOpen = false,
): string {
  const days = DAY_COUNTS.map(
    (n) =>
      `<button data-action="days" data-n="${n}" aria-pressed="${settings.days === n}">${n}</button>`,
  ).join("");

  const chosen = goals.find((goal) => goal.id === settings.goal) ?? goals[0];
  const equipment = chipGroup("equip", "Equipment", EQUIPMENT_OPTIONS, settings.equipment);
  const level = chipGroup(
    "level",
    "Starting level",
    LEVEL_OPTIONS.map(([value, label]) => [String(value), label]),
    String(settings.level),
  );
  const goal = chipGroup(
    "goal",
    "Start from a program",
    goals.map((g) => [g.id, g.name]),
    chosen?.id ?? "",
    `<span class="hint">${escapeHtml(chosen?.blurb ?? "")}</span>`,
  );
  const intensity = chipGroup(
    "intensity",
    "Training intensity",
    INTENSITY_OPTIONS,
    settings.intensity,
    `<span class="hint">Shading each muscle against ${settings.min} to ${settings.max} sets a week. Most research on muscle growth lands in the 10 to 20 range.</span>`,
  );

  const range =
    settings.intensity === "custom"
      ? `<div class="field">Weekly target per muscle
    <div class="range"><input id="min" type="number" min="${MIN_TARGET}" max="${MAX_TARGET}" value="${settings.min}" aria-label="Minimum weekly sets"> to <input id="max" type="number" min="${MIN_TARGET}" max="${MAX_TARGET}" value="${settings.max}" aria-label="Maximum weekly sets"> sets</div>
  </div>`
      : "";

  return `<details class="setup"${setupOpen ? " open" : ""}>
<summary>${escapeHtml(setupSummary(settings, goals))}</summary>
<section class="controls" aria-label="Program settings">
  <div class="field">Days per week
    <div class="seg" role="group" aria-label="Days per week">${days}</div>
  </div>
  ${equipment}
  ${level}
  ${intensity}
  ${goal}
  ${range}
  <div class="actions">
    <button class="btn" data-action="template">Load starter program</button>
    <button class="btn" data-action="clear">Clear</button>
  </div>
</section>
</details>
${placementMarkup(settings, questions)}`;
}
