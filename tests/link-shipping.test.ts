import { describe, expect, test } from "vitest";
import { howToMarkup } from "../src/ui/howto.ts";
import { catalog, parse } from "./helpers.ts";
import type { Link } from "../src/types.ts";

/**
 * Where a link may point. CLAUDE.md forbids inventing urls, so a host that is
 * not on this list means a link reached the data without being fetched and
 * approved. SPEC.md carries the same list in prose.
 */
const ALLOWED_HOSTS = ["strengthlevel.com", "www.youtube.com"];

/**
 * Families Strength Level has no how to page for. /exercises/hip-abduction,
 * /exercises/reverse-wrist-curl and /exercises/wrist-curl all redirect to a
 * strength standards page, which teaches nothing, and there is no tibialis
 * raise or dorsiflexion page at all. Hip abduction checked 8 Nov 2026, the
 * other two 9 Nov 2026. A row with no link shows that plainly rather than a
 * guess.
 */
const NO_FORM_PAGE = ["hipabduct", "wristext", "tibraise"];

const links = (familyId: string): Link[] => catalog.familyById.get(familyId)?.links ?? [];
const articles = (familyId: string) => links(familyId).filter((l) => l.type === "article");
const videos = (familyId: string) => links(familyId).filter((l) => l.type === "video");

const VIDEO_FAMILIES = [
  "squat", "hinge", "hpush", "dip", "vpush", "vpull",
  "hpull", "latraise", "reardelt", "curl", "triext",
];

describe("the form guides that shipped", () => {
  test("every family Strength Level teaches carries exactly one", () => {
    for (const family of catalog.families) {
      if (NO_FORM_PAGE.includes(family.id)) continue;
      expect(articles(family.id), `${family.id} has no form guide`).toHaveLength(1);
    }
  });

  test("the one family with no page says so by carrying nothing", () => {
    for (const id of NO_FORM_PAGE) expect(articles(id)).toHaveLength(0);
  });

  test("all point at Strength Level, the source Zack chose", () => {
    for (const family of catalog.families) {
      for (const link of articles(family.id)) {
        expect(link.source).toBe("Strength Level");
        expect(new URL(link.url).host).toBe("strengthlevel.com");
      }
    }
  });
});

describe("the videos that shipped", () => {
  test("land on the families they demonstrate", () => {
    for (const family of catalog.families) {
      const expected = VIDEO_FAMILIES.includes(family.id);
      expect(videos(family.id).length > 0, `${family.id} videos`).toBe(expected);
    }
  });

  test("the overhead press keeps both of its approved videos", () => {
    expect(videos("vpush")).toHaveLength(2);
  });

  test("come only from the two channels on the allowlist", () => {
    for (const family of catalog.families) {
      for (const link of videos(family.id)) {
        expect(["Alan Thrall", "Jeff Nippard"]).toContain(link.source);
      }
    }
  });
});

describe("every link in the data", () => {
  test("points at a host we fetched and approved", () => {
    for (const family of catalog.families) {
      for (const link of family.links) {
        expect(ALLOWED_HOSTS, `${family.id}: ${link.url}`).toContain(new URL(link.url).host);
      }
    }
  });

  test("records a readable date it was checked on", () => {
    for (const family of catalog.families) {
      for (const link of family.links) {
        expect(link.verified_on, `${family.id}: ${link.title}`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });

  test("stays on the family, since per variation links are deferred", () => {
    for (const family of catalog.families) {
      for (const variation of family.variations) {
        expect(variation.links, `${family.id}/${variation.id}`).toHaveLength(0);
      }
    }
  });
});

describe("the how-to panel keeps reading and watching apart", () => {
  test("heads the written guide and the video separately", () => {
    const markup = parse(howToMarkup("squat", catalog));
    const headings = [...markup.querySelectorAll("h4")].map((h) => h.textContent);
    expect(headings).toEqual(["Form guide", "Watch it"]);
  });

  test("files each link under the right heading", () => {
    const markup = parse(howToMarkup("squat", catalog));
    const form = markup.querySelector(".links.form");
    const watch = markup.querySelector(".links.watch");
    expect(form?.querySelectorAll("a")).toHaveLength(1);
    expect(watch?.querySelectorAll("a")).toHaveLength(1);
    expect(form?.querySelector("a")?.getAttribute("href")).toContain("strengthlevel.com");
    expect(watch?.querySelector("a")?.getAttribute("href")).toContain("youtube.com");
  });

  test("draws no empty video section when a family has only a guide", () => {
    const markup = parse(howToMarkup("legext", catalog));
    expect([...markup.querySelectorAll("h4")].map((h) => h.textContent)).toEqual(["Form guide"]);
    expect(markup.querySelector(".links.watch")).toBeNull();
  });

  test("says plainly when a family has nothing checked yet", () => {
    const markup = parse(howToMarkup("hipabduct", catalog));
    expect(markup.querySelectorAll("h4")).toHaveLength(0);
    expect(markup.textContent).toContain("No form link has been checked");
    expect(markup.textContent).toContain("Trains glutes");
  });
});
