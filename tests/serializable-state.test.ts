import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { buildFromTemplate } from "../src/model/program.ts";
import { DEFAULT_SETTINGS, sanitizeState, STATE_VERSION } from "../src/state/store.ts";
import { catalog } from "./helpers.ts";
import type { AppState } from "../src/types.ts";

const state: AppState = {
  version: STATE_VERSION,
  ...DEFAULT_SETTINGS,
  program: buildFromTemplate(catalog, DEFAULT_SETTINGS),
};

/** MONETIZATION.md hook 6: one serializable object, so sync is a storage change. */
describe("the program state is one serializable object", () => {
  test("round-trips through JSON unchanged", () => {
    expect(sanitizeState(JSON.parse(JSON.stringify(state)), catalog)).toEqual(state);
  });

  test("carries every field a future account or sync would need, and nothing else", () => {
    expect(Object.keys(state).sort()).toEqual([
      "days", "equipment", "figure", "goal", "intensity", "level", "max", "min",
      "placement", "program", "version",
    ]);
  });

  test("is carried by a version, so a later shape can be migrated", () => {
    expect(typeof state.version).toBe("number");
  });

  test("holds no function, class instance, or undefined anywhere", () => {
    const walk = (value: unknown, path: string): void => {
      expect(typeof value, `at ${path}`).not.toBe("function");
      expect(value, `at ${path}`).not.toBeUndefined();
      if (Array.isArray(value)) {
        value.forEach((v, i) => walk(v, `${path}[${i}]`));
      } else if (value !== null && typeof value === "object") {
        expect(Object.getPrototypeOf(value), `at ${path}`).toBe(Object.prototype);
        for (const [k, v] of Object.entries(value)) walk(v, `${path}.${k}`);
      }
    };
    walk(state, "state");
  });

  test("survives a round-trip through localStorage, the storage a sync would replace", () => {
    localStorage.setItem("probe", JSON.stringify(state));
    expect(sanitizeState(JSON.parse(localStorage.getItem("probe") ?? "null"), catalog))
      .toEqual(state);
    localStorage.removeItem("probe");
  });
});

describe("the monetization doc", () => {
  const claude = readFileSync(".claude/CLAUDE.md", "utf8");

  test("lives in the repo", () => {
    expect(readFileSync("docs/MONETIZATION.md", "utf8")).toContain("Build these hooks in v1");
  });

  test("is one of the docs CLAUDE.md points at", () => {
    expect(claude).toContain("docs/MONETIZATION.md");
  });

  test("CLAUDE.md records that v1 ships no paywall and no ads in the builder", () => {
    expect(claude).toContain("No paywall");
    expect(claude).toContain("no ads in the builder");
  });
});
