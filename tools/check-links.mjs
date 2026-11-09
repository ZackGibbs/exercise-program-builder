// Refetches every link in data/exercises.json and says which ones no longer do
// what the data claims. Run it with `npm run check:links` before shipping and
// whenever a link's verified_on date is getting old.
//
// Why this exists. On 9 November 2026 the how-to panel showed a guide titled
// "Hip adduction how to" for the Copenhagen plank. The url resolved, so the
// original check passed, but it resolved by redirecting to a strength standards
// page: a table of numbers that teaches nothing. Eleven of the twenty-five
// guides turned out to be redirecting, seven of them onto standards pages.
//
// So a link check has to answer two questions, not one:
//   1. Does the url still serve? A redirect is not a pass: it means the stored
//      url is no longer the page, and the destination may be a different kind
//      of page entirely.
//   2. Is the destination still the KIND of page we claimed? Strength Level
//      titles a real guide "<Exercise> How To" and a standards page
//      "<Exercise> Standards for Men and Women". That distinction is the whole
//      point of the link, and only reading the page shows it.
//
// Videos are checked through YouTube's oEmbed endpoint, which returns the
// current title and channel without the page or the player. As CLAUDE.md says,
// that confirms the video is live and whose it is; it does not watch it.
//
// Exits non-zero if anything needs a human, so CI can run it.
import { readFileSync } from "node:fs";

const UA = "Mozilla/5.0 (compatible; program-builder link check)";
const catalog = JSON.parse(readFileSync("data/exercises.json", "utf8"));

/** The title of a Strength Level guide, as opposed to a standards page. */
const GUIDE_TITLE = /How To\b/i;
const STANDARDS_TITLE = /Standards for Men and Women/i;

async function checkArticle(url) {
  // `redirect: "manual"` is the point: fetch would otherwise follow quietly and
  // report 200 for a page that is not the one in the data.
  const head = await fetch(url, { redirect: "manual", headers: { "User-Agent": UA } });
  if (head.status >= 300 && head.status < 400) {
    const to = head.headers.get("location") ?? "unknown";
    return { ok: false, note: `redirects to ${to}` };
  }
  if (!head.ok) return { ok: false, note: `http ${head.status}` };

  const html = await (await fetch(url, { headers: { "User-Agent": UA } })).text();
  const title = (/<title[^>]*>(.*?)<\/title>/is.exec(html)?.[1] ?? "").trim();
  if (STANDARDS_TITLE.test(title)) return { ok: false, note: `is a standards page: "${title}"` };
  if (!GUIDE_TITLE.test(title)) return { ok: false, note: `title is not a how to: "${title}"` };
  return { ok: true, note: title };
}

async function checkVideo(url) {
  const probe = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`;
  const res = await fetch(probe, { headers: { "User-Agent": UA } });
  if (!res.ok) return { ok: false, note: `oembed says http ${res.status}, so it is gone or private` };
  const data = await res.json();
  return { ok: true, note: `${data.author_name}: ${data.title}` };
}

/**
 * Every link in the data, family level and rung level alike. The rung ones
 * arrived on 9 November 2026 and this loop originally walked only families, so
 * for one commit the checker reported "all 30 links" while quietly ignoring 11
 * of them. A checker that does not check everything is worse than none.
 */
function everyLink(cat) {
  const all = [];
  for (const family of cat.families) {
    for (const link of family.links) all.push({ where: family.id, link });
    for (const variation of family.variations) {
      for (const link of variation.links) {
        all.push({ where: `${family.id}/${variation.id}`, link });
      }
    }
  }
  return all;
}

const problems = [];
{
  for (const { where: family, link } of everyLink(catalog)) {
    const result = link.type === "article"
      ? await checkArticle(link.url)
      : await checkVideo(link.url);
    const mark = result.ok ? "ok  " : "BAD ";
    console.log(`${mark} ${family.padEnd(28)} ${link.type.padEnd(7)} ${result.note}`);
    if (!result.ok) problems.push({ family, url: link.url, note: result.note });
    // Courtesy to someone else's server; this runs over about 25 links.
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
}

console.log("");
if (problems.length === 0) {
  console.log(`All ${everyLink(catalog).length} links still do what the data says.`);
} else {
  console.log(`${problems.length} link(s) need a human:`);
  for (const p of problems) console.log(`  ${p.family}: ${p.url}\n    ${p.note}`);
  console.log("");
  console.log("A link that no longer serves its own page is removed, not repointed by guess.");
  console.log("Where it redirects to a real how to, repoint it and set verified_on to today.");
  process.exitCode = 1;
}
