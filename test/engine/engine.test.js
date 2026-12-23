import test from "node:test";
import assert from "node:assert/strict";
import { modelInput, wideStrip } from "../fixtures/geometry.js";
import { Engine, roundEven, Depth } from "../../docs/engine/engine.js";
import { RotateLight } from "../../docs/engine/light.js";
import { buildBSP } from "../../docs/engine/bsp.js";

test("QBasic rounds halfway values to the nearest even integer", () => {
  assert.deepEqual(
    [-2.5, -1.5, 0.5, 1.5, 2.5].map(roundEven),
    [-2, -2, 0, 2, 2],
  );
});

function scene(input, mode = "VSolid") {
  const triangles = [],
    lines = [],
    dots = [];
  const Future = {
    video() {},
    ChangePal() {},
    CLS() {
      triangles.length = lines.length = dots.length = 0;
    },
    PSET(...args) {
      dots.push(args);
    },
    LINE(...args) {
      lines.push(args);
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
  return { triangles, lines, dots, engine, walk, world };
}

test("Projection preserves fractional screen coordinates", () => {
  const { triangles } = scene(
    modelInput(
      [
        [-1, -1, 30],
        [0, 1, 30],
        [1, -1, 30],
      ],
      [[0, 1, 2, 255, 0, 0, 2]],
    ),
  );
  assert.equal(triangles.length, 1);
  const [x, y, u, v, a, b, color] = triangles[0];
  const delta = 520 / 30;
  assert.deepEqual(
    [x, y, u, v, a, b],
    [512 - delta, 384 - delta, 512, 384 + delta, 512 + delta, 384 - delta],
  );
  assert.ok(Number.isInteger(color));
});

test("Counts and rendered indices exceed signed 16 bits without wrapping", () => {
  const { engine, triangles } = scene(wideStrip());
  const { NPunti, NPoligoni, Poligoni } = engine.state();
  assert.equal(NPunti, 32770);
  assert.equal(NPoligoni, 32768);
  assert.equal(Poligoni[NPoligoni - 1].Punto2, 32769);
  assert.equal(triangles.length, NPoligoni);
  assert.ok(triangles.some((t) => t[2] === 564 && t[3] === 436));
});

test("The painter draws distant faces first regardless of input order", () => {
  const { triangles, engine } = scene(
    modelInput(
      [
        [-1, -1, 10],
        [0, 1, 10],
        [1, -1, 10],
        [-1, -1, 20],
        [0, 1, 20],
        [1, -1, 20],
      ],
      [
        [0, 1, 2, 255, 0, 0, 2],
        [3, 4, 5, 0, 0, 255, 2],
      ],
    ),
  );
  const [near, far] = engine.state().Poligoni;
  assert.notEqual(near.ColRGB, far.ColRGB);
  assert.deepEqual(
    triangles.map((t) => t[6]),
    [far.ColRGB, near.ColRGB],
  );
});

test("Every BSP fragment is drawn with the source face palette entry", () => {
  const input = modelInput(
    [
      [-2, -2, 10],
      [2, -2, 10],
      [0, 2, 10],
      [1, -1, 9],
      [1, 1, 9],
      [1, 0, 11],
    ],
    [
      [0, 1, 2, 255, 0, 0, 2],
      [3, 4, 5, 0, 255, 0, 2],
    ],
  );
  const { engine, triangles } = scene(input);
  const [red, green] = engine.state().Poligoni;
  assert.notEqual(red.ColRGB, green.ColRGB);
  assert.equal(triangles.filter((t) => t[6] === red.ColRGB).length, 1);
  assert.equal(triangles.filter((t) => t[6] === green.ColRGB).length, 3);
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
  assert.equal(draw(800), 2);
});

test("Clipping preserves the original normal and shades the new vertices", () => {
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
  test(
    mode + " frame cache survives camera motion and updates for light changes",
    () => {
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
    },
  );
}

test("VWrFrm draws the edges of every polygon in file order, even turned away", () => {
  const near = [
      [-1, -1, 30],
      [0, 1, 30],
      [1, -1, 30],
    ],
    far = near.map(([x, y]) => [x, y, 60]),
    aside = near.map(([x, y, z]) => [x + 100, y, z]),
    input = modelInput(
      [...near, ...far, ...aside],
      [
        [0, 1, 2, 255, 0, 0, 0],
        [3, 4, 5, 0, 255, 0, 0],
        [6, 7, 8, 0, 0, 255, 0],
      ],
    ),
    { lines, triangles, engine } = scene(input, "VWrFrm");

  // The nearest is drawn first, the one out of the screen not at all.
  const width = (edges) => {
    const x = edges.flatMap(([a, , b]) => [a, b]);
    return Math.max(...x) - Math.min(...x);
  };
  assert.equal(triangles.length, 0);
  assert.equal(lines.length, 6);
  assert.equal(engine.state().NPoliBuff, 2);
  assert.ok(width(lines.slice(0, 3)) > width(lines.slice(3)));
  assert.notEqual(lines[0][4], lines[3][4]);

  // Seen from behind, a one-sided polygon keeps its edges.
  const state = engine.state();
  for (const p of state.Punti.slice(0, state.NPunti)) p.X3D = -p.X3D;
  engine.frame();
  assert.equal(lines.length, 6);

  // A filled mode culls it again.
  engine.light.mode = "VSolid";
  engine.frame();
  assert.equal(lines.length, 0);
  assert.equal(triangles.length, 0);
});

test("VWrFrm cuts edges behind the camera without drawing the cut", () => {
  const { lines } = scene(
    modelInput(
      [
        [-1, 1, 30],
        [1, 1, 30],
        [0, 1, -30],
      ],
      [[0, 1, 2, 255, 0, 0, 2]],
    ),
    "VWrFrm",
  );
  assert.equal(lines.length, 3);
  assert.ok(lines.flat().every(Number.isFinite));
});

test("VPoint draws the vertices in sight of every polygon, in its colour", () => {
  const { dots, engine } = scene(
    modelInput(
      [
        [-1, 0, 30],
        [1, 0, 30],
        [0, 1, -30],
        [100, 0, 30],
      ],
      [
        [0, 1, 2, 255, 0, 0, 0],
        [1, 0, 3, 0, 255, 0, 0],
        [3, 3, 2, 0, 0, 255, 0],
      ],
    ),
    "VPoint",
  );

  // One vertex lies behind the camera and one beside the screen: the first
  // two polygons share the others, and the last one shows nothing.
  const delta = 520 / 30,
    ends = [512 - delta, 512 + delta];
  assert.equal(dots.length, 4);
  for (const pair of [dots.slice(0, 2), dots.slice(2)]) {
    assert.deepEqual(pair.map(([x]) => x).sort(), ends);
    assert.equal(pair[0][2], pair[1][2]);
  }
  assert.notEqual(dots[0][2], dots[2][2]);
  assert.equal(engine.state().NPoliBuff, 2);
});
