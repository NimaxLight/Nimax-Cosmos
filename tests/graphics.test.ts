import { test } from "node:test";
import assert from "node:assert/strict";
import { frameMonitor } from "../src/frameMonitor.ts";

test("auto graphics tolerates smooth scrolling and isolated stalls", () => {
  const sample = frameMonitor();
  for (let i = 0; i < 240; i++) {
    assert.notEqual(sample(i % 40 === 0 ? 300 : 16, true), "lite");
  }
});

test("repeated dropped frames count even below 40ms and across a smooth window", () => {
  const sample = frameMonitor();
  for (let i = 0; i < 20; i++) assert.notEqual(sample(30), "lite");
  for (let i = 0; i < 40; i++) assert.notEqual(sample(15), "lite");
  for (let i = 0; i < 19; i++) sample(30);
  assert.equal(sample(30), "lite");
});

test("software hint lowers the threshold only with repeated stutter", () => {
  for (const software of [true, false]) {
    const sample = frameMonitor();
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 34; j++) sample(15, software);
      sample(30, software);
      sample(30, software);
      assert.equal(sample(30, software), i && software ? "lite" : "check");
    }
  }
});
