import { readFileSync, existsSync, globSync } from "node:fs";
import assert from "node:assert/strict";
import { items } from "./check.ts";
import { base, site } from "../address.mjs";
const read = (file: string) => readFileSync("dist/" + file, "utf8");
const prefix = base.replace(/\/$/, "") + "/";
const sitemap = read("sitemap-0.xml");
assert.ok(!existsSync("dist/demo/media/index.html"));
assert.ok(!sitemap.includes(prefix + "demo/media/"));
const map = read("constellation/index.html");
const catalog = read("works/index.html");
for (const path of [
  "",
  "works/",
  "about/",
  "resume/",
  "constellation/",
  ...items.map((w) => "works/" + w.id + "/"),
]) {
  assert.ok(read(path + "index.html").includes("<title>"));
  assert.ok(sitemap.includes(site + prefix + path + "<"), path);
}
assert.equal(globSync("dist/works/*/index.html").length, items.length);
assert.equal((map.match(/class="star"/g) || []).length, items.length);
for (const { id } of items) {
  assert.ok(map.includes('data-id="' + id + '"'));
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
