import test from "node:test";
import assert from "node:assert/strict";
import { markdownToHtml } from "satteri";
import { mediaPlugin, renderMedia } from "../src/media/markdown.ts";
import { base } from "../address.mjs";

test("local figure paths, caption escaping and gallery", () => {
  const figure = renderMedia(
    "src: lesson.svg\nalt: '\"звук\" & свет'\ncaption: <script>\nwide: true",
  );
  assert.ok(figure.includes(base.replace(/\/$/, "") + "/lesson.svg"));
  assert.match(figure, /&quot;звук&quot; &amp; свет/);
  assert.match(figure, /class="media wide"/);
  assert.match(figure, /<figcaption>&lt;script&gt;<\/figcaption>/);
  const gallery = renderMedia(
    "gallery:\n  - {src: optimum.svg, alt: Эллипсы}\n  - {src: lesson.svg, alt: Волна}",
  );
  assert.equal(gallery.match(/<img /g)?.length, 2);
  assert.equal(gallery.match(/data-view-image/g)?.length, 2);
  assert.doesNotMatch(gallery, /target="_blank"/);
  assert.doesNotMatch(gallery, /figcaption/);
});
test("reject missing alt, unsafe paths and missing files", () => {
  for (const path of [
    "https://example.org/a.png",
    "../public/lesson.svg",
    "/absolute.png",
    "absent-file.jpg",
    "x.html",
  ]) {
    assert.throws(() => renderMedia("alt: X\nsrc: " + path));
  }
  assert.throws(() => renderMedia("src: lesson.svg"));
  assert.throws(() => renderMedia("gallery: [{src: lesson.svg, alt: X}]"));
});
test("only ids and local posters, no initial player or arbitrary source", () => {
  for (const id of [
    "short",
    "https://youtu.be/DEMO_ONLY_1",
    "DEMO_ONLY_1?x",
    "DEMO/ONLY_1",
  ]) {
    assert.throws(() => renderMedia("title: Test\nyoutube: " + id));
  }
  const video = "title: Заголовок\nyoutube: DEMO_ONLY_1";
  assert.throws(() =>
    renderMedia(video + "\nposter: https://example.net/poster.jpg"),
  );
  assert.throws(() => renderMedia(video + "\nurl: https://example.net"));
  const html = renderMedia(video);
  assert.match(html, /href="https:\/\/www.youtube.com\/watch\?v=DEMO_ONLY_1"/);
  assert.doesNotMatch(html, /<iframe|src=|autoplay/);
});
test("Markdown preserves block order and refuses raw iframes", async () => {
  const options = { mdastPlugins: [mediaPlugin] };
  const { html } = await markdownToHtml(
    "До\n\n```media\nsrc: optimum.svg\nalt: Обложка\n```\n\nПосле",
    options,
  );
  assert.match(html, /До[^]*<figure>[^]*После/);
  await assert.rejects(
    async () =>
      markdownToHtml('<IFRAME src="https://example.org"></IFRAME>', options),
    /iframe запрещён/,
  );
});
