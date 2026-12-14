import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Engine, roundEven, Depth } from "../docs/src/engine.js";
import { RotateLight } from "../docs/src/light.js";
import { buildBSP } from "../docs/src/bsp.js";

test("QBasic rounds halfway values to the nearest even integer", () => {
  assert.deepEqual(
    [-2.5, -1.5, 0.5, 1.5, 2.5].map(roundEven),
    [-2, -2, 0, 2, 2],
  );
});

function scene(input, mode = "VSolid") {
  const triangles = [];
  const Future = {
    video() {},
    ChangePal() {},
    CLS() {
      triangles.length = 0;
    },
    TRIGOUR(...args) {
      triangles.push(args);
    },
    TRIFILL(...args) {
      triangles.push(args);
    },
    EMSPut() {},
  };
  const walk = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  const engine = Engine(input, Future, walk);
  engine.light.mode = mode;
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
  return { tree: walk.tree, triangles, engine, walk, world };
}
test("Neravia preserves subpixel coordinates through BSP projection", () => {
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
  assert.equal(tree.total, 43740);
  assert.ok(triangles.length > 0);
  assert.ok(
    triangles.every(
      (t) =>
        t.length === 7 && t.every(Number.isFinite) && Number.isInteger(t[6]),
    ),
  );
  assert.ok(
    triangles.some((t) => t.slice(0, 6).some((v) => !Number.isInteger(v))),
  );
});
test("Notre-Dame loads and renders with counts and indices beyond signed 16 bits", () => {
  const input = readFileSync(
    new URL("../docs/models/NOTREDAME.TXT", import.meta.url),
    "utf8",
  )
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  assert.ok(input.every(Number.isFinite), "Non-finite model data");
  const { engine, tree, triangles } = scene(input);
  const { NPunti, NPoligoni, Poligoni } = engine.state();
  assert.ok(NPunti > 32767 && NPoligoni > 32767);
  assert.ok(
    Poligoni.some((p) => Math.max(p.Punto1, p.Punto2, p.Punto3) > 32767),
  );
  assert.ok(tree.total >= NPoligoni);
  assert.ok(triangles.length > 0);
});

test("Reject invalid geometry before allocation or projection", () => {
  const header = [3, 1024, 768, 520, 2];
  assert.throws(() => scene([...header, 1000000000, 1]), /incompleto/);
  assert.throws(
    () => scene([...header, 1, 1, 0, 0, 5, 0, 0, 1, 255, 255, 255, 0]),
    /Indice/,
  );
});

test("A triangle crossing a depth plane is trimmed and triangulated", () => {
  function draw(z) {
    const header = [3, 1024, 768, 520, 2, 3, 1];
    const points = [-4, 0, 2, 4, 0, 2, 0, 1, z];
    const face = [0, 1, 2, 255, 0, 0, 2];
    return scene([...header, ...points, ...face]).triangles.length;
  }
  assert.equal(draw(2), 1);
  assert.equal(draw(0), 2);
  assert.equal(draw(400), 2);
});

test("VLight keeps the source normal on both halves of a clipped face", () => {
  const header = [3, 1024, 768, 520, 2, 3, 1];
  const points = [-12, 0, 2, 12, 0, 2, 0, 1, 0];
  const face = [0, 1, 2, 150, 0, 0, 2];
  const input = [...header, ...points, ...face];
  const { triangles } = scene(input, "VLight");
  assert.equal(triangles.length, 2);
  const delta = Math.floor(50 / Math.sqrt(5)) + 50;
  for (const t of triangles)
    assert.deepEqual(t.slice(6), Array(3).fill((150 - delta) << 16));
  const shaded = scene(input, "VShade").triangles;
  assert.equal(shaded.length, 2);
  assert.ok(new Set(shaded.flatMap((t) => t.slice(6))).size > 1);
});

for (const mode of ["VLight", "VShade"]) {
  test(mode + " stays fixed in the world until the light changes", () => {
    const header = [3, 1024, 768, 520, 2, 3, 1];
    const points = [-5, -5, 50, 0, 5, 50, 5, -5, 50];
    const face = [0, 1, 2, 160, 120, 80, 2];
    const { engine, triangles, walk, world } = scene(
      [...header, ...points, ...face],
      mode,
    );
    const { Punti, TrsZ } = engine.state();
    function render() {
      const c = Math.cos(walk.yaw),
        s = Math.sin(walk.yaw);
      world.forEach(([x, y, z], i) => {
        x -= walk.x;
        z -= walk.z;
        Punti[i].X3D = x * c - z * s;
        Punti[i].Y3D = y;
        Punti[i].Z3D = x * s + z * c - Depth - TrsZ;
      });
      engine.frame();
      assert.equal(triangles.length, 1);
      return triangles[0].slice(6);
    }
    const base = render();
    walk.z = 5;
    walk.x = 2;
    walk.yaw = 0.35;
    assert.deepEqual(render(), base);
    RotateLight(engine.light, 0, 45, 0);
    const rotated = render();
    assert.notDeepEqual(rotated, base);
    engine.light.LPow = 150;
    assert.notDeepEqual(render(), rotated);
    walk.z = 0;
    walk.x = 0;
    walk.yaw = 0;
    engine.light.LPow = 50;
    assert.deepEqual(render(), rotated);
  });
}
