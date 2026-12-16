import { items } from "../scripts/check.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {
  schema,
  visible,
  graph,
  levels,
  mapPath,
  descendants,
  chronological,
  timeline,
} from "../src/model.ts";
const work = (id: string, fields = {}) => ({
  id,
  data: schema.parse({ title: id, type: "article", ...fields }),
});
const a = work("a", { related: [{ id: "b" }], position: [100, 200] });
const b = work("b");
test("metadata", () => {
  assert.throws(() => work("x", { status: "unknown" }));
  assert.throws(() => work("x", { categories: ["unknown"] }));
  assert.throws(() =>
    work("x", { links: [{ title: "x", url: "javascript:alert()" }] }),
  );
  assert.throws(() => visible([work("bad id")]));
});
test("article cover visibility", () => {
  assert.equal(work("x").data.showCoverInArticle, true);
  const data = work("x", {
    cover: "translate.svg",
    showCoverInArticle: false,
  }).data;
  assert.equal(data.showCoverInArticle, false);
  assert.equal(data.cover, "translate.svg");
  assert.throws(() => work("x", { showCoverInArticle: "false" }));
});
test("card cover modes, alignment and blur", () => {
  assert.equal(work("x").data.coverMode, "contain");
  const album = work("x", {
    coverMode: "album",
    coverBlur: 12,
    coverPosition: "bottom",
  });
  assert.equal(album.data.coverBlur, 12);
  assert.throws(() => work("x", { coverBlur: -1 }));
  assert.throws(() => work("x", { coverBlur: 41 }));
  assert.throws(() => work("x", { coverMode: "stretch" }));
  assert.throws(() => work("x", { coverPosition: "unknown" }));
});
test("separate background requires a local image and an album cover", () => {
  const fields = { cover: "art.webp", coverMode: "album", coverBackground: "media/back.webp" };
  assert.equal(work("x", fields).data.coverBackground, fields.coverBackground);
  assert.throws(() => work("x", { ...fields, cover: undefined }));
  assert.throws(() => work("x", { ...fields, coverMode: "cover" }));
  assert.throws(() => work("x", { ...fields, coverBackground: "../back.webp" }));
});
test("duplicate", () => assert.throws(() => visible([b, b])));
test("missing and self references", () => {
  assert.throws(() => visible([a]));
  assert.throws(() => visible([work("b", { related: [{ id: "b" }] })]));
});
test("draft and incoming references", () => {
  const data = [a, work("b", { draft: true, featured: true })];
  assert.deepEqual(
    visible(data).map((w) => [w.id, w.data.related]),
    [["a", []]],
  );
  assert.deepEqual(graph(data), {
    nodes: [{ id: "a", x: 100, y: 200 }],
    edges: [],
  });
});
test("stable graph and explicit edges", () => {
  const { nodes, edges } = graph([a, b]);
  assert.deepEqual(edges, [{ from: nodes[0], to: nodes[1] }]);
  assert.deepEqual(graph([b]).nodes[0], nodes[1]);
  assert.equal(graph([work("c"), b]).edges.length, 0);
});

test("parents exist, form a tree and cannot hide published children", () => {
  assert.throws(
    () => visible([work("x", { parent: "missing" })]),
    /missing parent/,
  );
  assert.throws(() => visible([work("x", { parent: "x" })]), /cycle/);
  assert.throws(
    () =>
      visible([
        work("x", { parent: "y", draft: true }),
        work("y", { parent: "x", draft: true }),
      ]),
    /cycle/,
  );
  assert.throws(
    () => visible([work("x", { parent: "y" }), work("y", { draft: true })]),
    /draft parent/,
  );
});
test("isolated maps keep cross-level links in articles, not edges", () => {
  const all = visible([
    work("home"),
    work("book", { parent: "home" }),
    work("intro", {
      parent: "book",
      related: [{ id: "book", type: "part-of" }, { id: "end" }],
    }),
    work("end", { parent: "book" }),
    work("outside", { related: [{ id: "home", type: "part-of" }] }),
    work("hidden", { parent: "end", draft: true }),
  ]);
  assert.deepEqual(
    graph(all).nodes.map((n) => n.id),
    ["home", "outside"],
  );
  assert.deepEqual(
    graph(all, "home").nodes.map((n) => n.id),
    ["book"],
  );
  assert.deepEqual(
    graph(all, "book").edges.map((e) => [e.from.id, e.to.id]),
    [["intro", "end"]],
  );
  assert.equal(all.find((w) => w.id === "intro")!.data.related.length, 2);
  assert.equal(descendants(all, "home").length, 3);
  assert.deepEqual(levels(all).sort(), ["book", "home"]);
  assert.equal(mapPath(), "constellation/");
  assert.equal(mapPath("book"), "constellation/book/");
});
test("chronology keeps tied dates and puts undated entries last", () => {
  const list = [
    work("b", { published: "2022-01-02", created: "2010-01-01" }),
    work("c", { updated: "2021-01-01" }),
    work("a", { published: "2022-01-02" }),
    work("d", { created: "2020-03-01" }),
  ];
  assert.deepEqual(
    chronological(list).map((w) => w.id),
    ["d", "a", "b", "c"],
  );
  assert.deepEqual(
    chronological(list, true).map((w) => w.id),
    ["a", "b", "d", "c"],
  );
  assert.deepEqual(
    [...timeline(list)].map(([k, v]) => [k, v.length]),
    [
      ["2020", 1],
      ["2022", 2],
      ["Без даты", 1],
    ],
  );
});

test("EP map follows the branches in track metadata", () => {
  const ids = [
    "music-path",
    "time-has-passed",
    "ghosts-of-the-past",
    "the-illusion-of-the-past",
    "time-to-forget",
    "backward-time",
  ];
  const { nodes, edges } = graph(items, "time-has-passed");
  assert.deepEqual(
    nodes.map((n) => n.id),
    ids.slice(2),
  );
  assert.deepEqual(
    edges.map((e) => [e.from.id, e.to.id]),
    [
      [ids[2], ids[3]],
      [ids[3], ids[4]],
      [ids[3], ids[5]],
    ],
  );
});
