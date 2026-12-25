import test from "node:test";
import assert from "node:assert/strict";
import { command } from "../fixtures/cli.js";
import { twoParts } from "../fixtures/geometry.js";

test("Analyze counts shared vertices, coordinate precision, colours and culling flags", (t) => {
  const { model, run } = command(t, "analyze");
  const summary = run(twoParts(model));
  assert.match(summary, /vertici: 7\b/);
  assert.match(summary, /triangoli: 3\b/);
  assert.match(summary, /vertici duplicati.: 0/);
  assert.match(summary, /decimali 1.: 1/);
  assert.match(summary, /colori: 3\b/);
  assert.match(summary, /flag:\s*\[\s*2, 0, 1\s*\]/);
  assert.match(summary, /senza luce.: 0/);
});

test("Analyze groups shared vertices and filters components using Y-up bounds", (t) => {
  const { model, run } = command(t, "analyze");
  const file = twoParts(model);
  const lines = run(file, "--parti").trim().split("\n");
  assert.deepEqual(lines, [
    "#0 2t 4v 0xff0000/0x00ff00 f0 [-1,0,20]..[1,2,20]",
    "#2 1t 3v 0x000007 f2 [4,1,10]..[6,2,10]",
  ]);
  assert.equal(run(file, "--parti", "0x000007").trim(), lines[1]);
});
