import { loadCatalog } from "../src/data/catalog.ts";
import type { Settings } from "../src/types.ts";

export const catalog = loadCatalog();

export const settings: Settings = {
  days: 3,
  equipment: "full",
  level: 2,
  min: 10,
  max: 20,
  figure: "male",
  goal: "general",
  intensity: "build",
  placement: {},
};

export function family(id: string) {
  const f = catalog.familyById.get(id);
  if (!f) throw new Error(`test fixture: no family "${id}"`);
  return f;
}

/** Parse a markup fragment and return its root element for querying. */
export function parse(markup: string): HTMLElement {
  const host = document.createElement("div");
  host.innerHTML = markup;
  return host;
}

/**
 * Pick a setting the way a person does: by choosing its chip. The four settings
 * that were dropdowns became radio groups on 9 November 2026, so a test that
 * sets `.value` on a select would now be poking an element that is not there.
 */
export function choose(root: ParentNode, key: string, value: string): void {
  const radio = root.querySelector<HTMLInputElement>(`input[type="radio"][name="${key}"][value="${value}"]`);
  if (!radio) throw new Error(`no ${key} chip for "${value}"`);
  radio.click();
}

/** The value of the chip that is currently chosen for a setting. */
export function chosen(root: ParentNode, key: string): string | null {
  return root.querySelector<HTMLInputElement>(`input[type="radio"][name="${key}"]:checked`)?.value ?? null;
}
