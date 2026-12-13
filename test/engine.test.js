import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Engine, roundEven, Depth } from "../docs/src/engine.js";
import { buildBSP } from "../docs/src/bsp.js";

test("QBasic rounds halfway values to the nearest even integer", () => {
  assert.deepEqual(
    [-2.5, -1.5, 0.5, 1.5, 2.5].map(roundEven),
    [-2, -2, 0, 2, 2],
  );
});

function scene(input) {
  const triangles = [];
  const Future = {
    video() {},
    ChangePal() {},
    CLS() {
      triangles.length = 0;
    },
    TRIFILL(...args) {
      triangles.push(args);
    },
    EMSPut() {},
  };
  const walk = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  const engine = Engine(input, Future, walk);
  const state = engine.state();
  const world = state.Punti.slice(0, state.NPunti).map((p) => [
    p.X3D,
    p.Y3D,
    p.Z3D,
  ]);
  walk.tree = buildBSP(world, state);
  for (const point of state.Punti.slice(0, state.NPunti))
    point.Z3D = Math.fround(point.Z3D - Depth - state.TrsZ);
  engine.frame();
  return { tree: walk.tree, triangles };
}
test("Neravia builds its BSP and projects integer screen coordinates", () => {
  const model = readFileSync(
    new URL("../docs/models/NERAVIA.TXT", import.meta.url),
    "utf8",
  );
  const { tree, triangles } = scene(
    model
      .trim()
      .split(/[\s,]+/)
      .map(Number),
  );
  assert.equal(tree.total, 45486);
  assert.ok(triangles.length > 0);
  assert.ok(
    triangles.every((t) => t.length === 7 && t.every(Number.isInteger)),
  );
});
test("A triangle crossing a depth plane is trimmed and triangulated", () => {
  function draw(z) {
    const header = [3, 1024, 768, 520, 2, 3, 1];
    // A wide base keeps the two far intersections distinct after rounding.
    const points = [-4, 0, 2, 4, 0, 2, 0, 1, z];
    const face = [0, 1, 2, 255, 0, 0, 2];
    return scene([...header, ...points, ...face]).triangles.length;
  }
  assert.equal(draw(2), 1);
  assert.equal(draw(0), 2);
  assert.equal(draw(400), 2);
});
