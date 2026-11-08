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
