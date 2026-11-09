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
const NO_FORM_PAGE = [
  "hipabduct", "wristext", "tibraise",
  // Found on 9 Nov 2026 by refetching every link: each of these redirects to a
  // strength standards page, which lists numbers and teaches nothing. They had
  // been recorded as verified, so the first check confirmed that the url
  // resolved rather than that the page demonstrates the movement.
  "lunge", "backext", "reardelt", "adductor", "antiext", "antirot", "carry",
];

/**
 * The exact page each remaining guide points at, refetched on 9 Nov 2026 and
 * confirmed to be a "How To" page rather than a standards page. A new guide has
 * to be added here deliberately, which is the check that was missing: a url
 * that merely resolves can still be the wrong kind of page.
 */
const VERIFIED_GUIDES: Record<string, string> = {
  squat: "/exercises/squat",
  hinge: "/exercises/deadlift",
  hipthrust: "/exercises/hip-thrust",
  hpush: "/exercises/bench-press",
  incline: "/exercises/incline-bench-press",
  dip: "/exercises/dips",
  fly: "/exercises/dumbbell-fly",
  vpush: "/exercises/shoulder-press",
  vpull: "/exercises/pull-ups",
  hpull: "/exercises/bent-over-row",
  shrug: "/exercises/dumbbell-shrug",
  triext: "/exercises/tricep-extension",
  legext: "/exercises/leg-extension",
  trunkflex: "/exercises/crunches",
  // Repointed on 9 Nov 2026: each of these redirected to a more specific how-to
  // page, so the data now names the page that actually serves.
  latraise: "/exercises/dumbbell-lateral-raise",
  curl: "/exercises/barbell-curl",
  legcurl: "/exercises/seated-leg-curl",
  calf: "/exercises/machine-calf-raise",
};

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

  test("never point at a strength standards page, which teaches nothing", () => {
    for (const family of catalog.families) {
      for (const link of articles(family.id)) {
        expect(link.url, family.id).not.toContain("/strength-standards");
      }
    }
  });

  test("point at the exact page that was refetched and read", () => {
    for (const family of catalog.families) {
      const [link] = articles(family.id);
      if (!link) continue;
      expect(new URL(link.url).pathname, family.id).toBe(VERIFIED_GUIDES[family.id]);
    }
  });

  test("cover every family that has one, and no family that does not", () => {
    const withGuide = catalog.families.filter((f) => articles(f.id).length > 0).map((f) => f.id);
    expect(withGuide.sort()).toEqual(Object.keys(VERIFIED_GUIDES).sort());
  });

  test("were rechecked on the day the dead ones were found", () => {
    const repointed = ["latraise", "curl", "legcurl", "calf"];
    for (const id of repointed) {
      expect(articles(id)[0]?.verified_on, id).toBe("2026-11-09");
    }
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

  /**
   * Per variation links were deferred until 9 November 2026, when 11 rungs that
   * have a Strength Level page of their own were approved. The other 107 still
   * carry none, because no page exists to link to. tests/rung-guides.test.ts
   * pins which 11; this one pins that nothing else sprouts a link quietly.
   */
  test("stays on the family for every rung but the eleven approved ones", () => {
    const carrying = catalog.families.flatMap((family) =>
      family.variations.filter((v) => v.links.length > 0).map((v) => `${family.id}/${v.id}`),
    );
    expect(carrying).toHaveLength(11);
  });

  test("gives a rung a written guide only, never a video of its own", () => {
    for (const family of catalog.families) {
      for (const variation of family.variations) {
        for (const link of variation.links) {
          expect(link.type, `${family.id}/${variation.id}`).toBe("article");
        }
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
