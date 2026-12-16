import { readFileSync, existsSync, globSync } from "node:fs";
import assert from "node:assert/strict";
import { levels, mapPath } from "../src/model.ts";
import { items } from "./check.ts";
import { base, site } from "../address.mjs";
const read = (file: string) => readFileSync("dist/" + file, "utf8");
const prefix = base.replace(/\/$/, "") + "/";
const sitemap = read("sitemap-0.xml");
assert.ok(!existsSync("dist/demo/media/index.html"));
assert.ok(!sitemap.includes(prefix + "demo/media/"));
const maps = [undefined, ...levels(items)];
const catalog = read("works/index.html");
for (const path of [
  "",
  "works/",
  "about/",
  "resume/",
  ...maps.map(mapPath),
  ...items.map((w) => "works/" + w.id + "/"),
]) {
  assert.ok(read(path + "index.html").includes("<title>"));
  assert.ok(sitemap.includes(site + prefix + path + "<"), path);
}
assert.equal(globSync("dist/works/*/index.html").length, items.length);
assert.equal(globSync("dist/constellation/**/index.html").length, maps.length);
for (const level of maps) {
  const map = read(mapPath(level) + "index.html");
  const expected = items
    .filter((w) => w.data.parent === level)
    .map((w) => w.id);
  assert.deepEqual(
    [...map.matchAll(/data-id="([^"]+)"/g)].map((m) => m[1]).sort(),
    expected.sort(),
  );
  for (const [, id] of map.matchAll(/data-(?:from|to)="([^"]+)"/g))
    assert.ok(expected.includes(id));
}
for (const { id } of items) {
  assert.ok(catalog.includes(prefix + "works/" + id + "/"));
}
assert.ok(read("404.html").includes("noindex"));
for (const file of globSync("**/*.html", { cwd: "dist" })) {
  assert.doesNotMatch(read(file), /<iframe\b/i, file);
  for (const [, link] of read(file).matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
    assert.ok(link.startsWith(prefix), file + " → " + link);
    const path = link.slice(prefix.length).split(/[?#]/)[0];
    assert.ok(
      existsSync(
        "dist/" +
          decodeURIComponent(path) +
          (path === "" || path.endsWith("/") ? "index.html" : ""),
      ),
      link,
    );
  }
}
console.log("Static routes and assets OK");
