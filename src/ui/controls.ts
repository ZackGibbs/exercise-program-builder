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

export function controlsMarkup(
  settings: Settings,
  goals: Goal[] = loadCatalog().goals,
  questions: PlacementQuestion[] = loadCatalog().placementQuestions,
  setupOpen = true,
): string {
  const days = DAY_COUNTS.map(
    (n) =>
      `<button data-action="days" data-n="${n}" aria-pressed="${settings.days === n}">${n}</button>`,
  ).join("");

  const equipment = EQUIPMENT_OPTIONS.map(([value, label]) =>
    option(value, label, settings.equipment === value),
  ).join("");

  const level = LEVEL_OPTIONS.map(([value, label]) =>
    option(String(value), label, settings.level === value),
  ).join("");

  const chosen = goals.find((goal) => goal.id === settings.goal) ?? goals[0];
  const goalOptions = goals
    .map((goal) => option(goal.id, goal.name, goal.id === chosen?.id))
    .join("");

  const intensity = INTENSITY_OPTIONS.map(([value, label]) =>
    option(value, label, settings.intensity === value),
  ).join("");

  const range =
    settings.intensity === "custom"
      ? `<div class="field">Weekly target per muscle
    <div class="range"><input id="min" type="number" min="${MIN_TARGET}" max="${MAX_TARGET}" value="${settings.min}" aria-label="Minimum weekly sets"> to <input id="max" type="number" min="${MIN_TARGET}" max="${MAX_TARGET}" value="${settings.max}" aria-label="Maximum weekly sets"> sets</div>
  </div>`
      : "";

  const figure = FIGURE_OPTIONS.map(
    ([value, label]) =>
      `<button data-action="figure" data-figure="${value}" aria-pressed="${settings.figure === value}">${label}</button>`,
  ).join("");

  return `<details class="setup"${setupOpen ? " open" : ""}>
<summary>${escapeHtml(setupSummary(settings, goals))}</summary>
<section class="controls" aria-label="Program settings">
  <div class="field">Days per week
    <div class="seg" role="group" aria-label="Days per week">${days}</div>
  </div>
  <label class="field">Goal
    <select id="goal">${goalOptions}</select>
    <span class="hint">${escapeHtml(chosen?.blurb ?? "")}</span>
  </label>
  <label class="field">Equipment
    <select id="equip">${equipment}</select>
  </label>
  <label class="field">Starting level
    <select id="level">${level}</select>
  </label>
  <div class="field">Figure
    <div class="seg" role="group" aria-label="Figure">${figure}</div>
  </div>
  <label class="field">Training intensity
    <select id="intensity">${intensity}</select>
    <span class="hint">Shading each muscle against ${settings.min} to ${settings.max} sets a week.<br>Most research on muscle growth lands in the 10 to 20 range.</span>
  </label>
  ${range}
  <div class="actions">
    <button class="btn" data-action="template">Load starter program</button>
    <button class="btn" data-action="clear">Clear</button>
  </div>
</section>
</details>
${placementMarkup(settings, questions)}`;
}
