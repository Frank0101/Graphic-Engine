import test from "node:test";
import assert from "node:assert/strict";
import { command } from "../fixtures/cli.js";

const points = [
  [-1, 0, 20],
  [1, 0, 20],
  [0, -1, 20],
];
const front = [0, 1, 2, 255, 0, 0, 0],
  both = [0, 1, 2, 0, 255, 0, 2];

test("Compare ignores numbering, face order and double-sided winding within a millimetre", (t) => {
  const { model, run } = command(t, "compare");
  const original = model(points, [front, both]);
  const other = model(
    [points[1], points[2], [-1.001, 0, 20]],
    [
      [1, 0, 2, 0, 255, 0, 2],
      [2, 0, 1, 255, 0, 0, 0],
    ],
    "new.txt",
  );
  assert.match(run(original, other), /uguali 2\/2 .*di cui 2 entro 1 mm/);
});

test("Compare detects colour, visible side, double-sided flag and duplicate counts", (t) => {
  const { model, run } = command(t, "compare");
  const original = model(points, [front, front, both]);
  const changed = model(
    points,
    [
      front,
      [0, 1, 2, 255, 0, 0, 1],
      [0, 1, 2, 0, 255, 0, 0],
      [0, 1, 2, 0, 0, 255, 2],
    ],
    "new.txt",
  );
  const summary = run(original, changed);
  assert.match(summary, /uguali 1\/3 /);
  assert.match(summary, /solo nell'originale 2 · solo nel nuovo 3/);

  // Y up, although the TXT has it down.
  assert.match(
    summary,
    /\n  -1\.000 0\.000 20\.000 \| .*0\.000 1\.000 20\.000/,
  );
});

test("Compare tells a face the light does not change", (t) => {
  const { model, run } = command(t, "compare");
  const original = model(points, [front]);
  const unlit = model(points, [[0, 1, 2, 255, 0, 0, 4]], "new.txt");
  assert.match(run(original, unlit), /uguali 0\/1 /);
});

test("Compare matches a flat surface split along the other diagonal", (t) => {
  const { model, run } = command(t, "compare");
  const square = [
    [-1, -1, 20],
    [1, -1, 20],
    [1, 1, 20],
    [-1, 1, 20],
  ];
  const original = model(square, [
    [0, 1, 2, 255, 0, 0, 0],
    [0, 2, 3, 255, 0, 0, 0],
  ]);
  const other = model(
    square,
    [
      [0, 1, 3, 255, 0, 0, 0],
      [1, 2, 3, 255, 0, 0, 0],
    ],
    "new.txt",
  );
  assert.match(run(original, other), /uguali 2\/2 .*e 2 con altre diagonali/);
  const shrunk = model(
    [...square.slice(0, 3), [-0.9, 1, 20]],
    [
      [0, 1, 3, 255, 0, 0, 0],
      [1, 2, 3, 255, 0, 0, 0],
    ],
    "shrunk.txt",
  );
  assert.match(run(original, shrunk), /uguali 0\/2 /);
});
