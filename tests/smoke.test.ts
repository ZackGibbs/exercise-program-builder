import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";

test("the page shell exposes a mount point", async () => {
  const html = await readFile("src/index.html", "utf8");
  expect(html).toContain('id="app"');
});

test("the page shell loads the module entry point", async () => {
  const html = await readFile("src/index.html", "utf8");
  expect(html).toContain('src="/main.ts"');
});
