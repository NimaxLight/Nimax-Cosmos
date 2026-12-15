import test from "node:test";
import assert from "node:assert/strict";
import { schema, visible, graph } from "../src/model.ts";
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
  const data = work("x", { cover: "translate.svg", showCoverInArticle: false }).data;
  assert.equal(data.showCoverInArticle, false);
  assert.equal(data.cover, "translate.svg");
  assert.throws(() => work("x", { showCoverInArticle: "false" }));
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
