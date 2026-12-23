import test from "node:test";
import assert from "node:assert/strict";
import {
  validateShell,
  topology,
  cap,
  decimals,
  openings,
} from "../../tools/shell.js";
import { slabOnSeam, tiers } from "../fixtures/geometry.js";

test("Only the inward shell surrounding the camera encloses the world", () => {
  const { P, F } = tiers(1, 0);
  const inward = F.concat([
    [2, 1, 0],
    [3, 2, 0],
  ]).map((f) => f.toReversed());
  const eye = [0, 0.5, 0];
  validateShell(P, inward, eye);
  assert.throws(() => validateShell(P, inward, [0, 2, 0]), /esterna/);
  assert.throws(
    () =>
      validateShell(
        P,
        inward.map((f) => f.toReversed()),
        eye,
      ),
    /invertito/,
  );
  assert.throws(
    () => validateShell(P, [inward[0].toReversed(), ...inward.slice(1)], eye),
    /invertiti/,
  );
  assert.throws(
    () => validateShell(P, inward.concat([inward[0]]), eye),
    /condivisi/,
  );
});

test("Only opposite walks cancel along a subdivided edge", () => {
  const P = [
    [0, 0, 0],
    [2, 0, 0],
    [1, 0, 0],
    [1, 1, 0],
    [1, -1, 0],
  ];
  const F = [
    [0, 1, 3],
    [1, 2, 4],
    [2, 0, 4],
  ];
  const { root, rims, broken } = topology(P, F);
  assert.equal(broken.size, 0);
  assert.equal(root(0), root(2));
  assert.equal(rims.get(root(0)).length, 4);
  assert.ok(topology(P, [F[0].toReversed(), ...F.slice(1)]).broken.size);
});

test("Solids touching along an edge stay apart, each closed by its own faces", () => {
  // A slab against a turned wall, its top level with a seam of the wall.
  const [P, F] = slabOnSeam(37);
  const { root, rims, broken } = topology(P, F);
  assert.equal(broken.size, 0);
  assert.equal(rims.size, 0);
  assert.equal(new Set(F.map((_, i) => root(i))).size, 2);
});

test("A concave cap follows the notch on tilted planes in either direction", () => {
  const ring = [
    [0, 0],
    [3, 0],
    [3, 3],
    [2, 3],
    [2, 1],
    [1, 1],
    [1, 3],
    [0, 3],
  ];
  for (const loop of [ring, ring.toReversed()]) {
    const P = loop.map(([x, z]) => [x, x + 2 * z, z]);
    const triangles = cap(
      P,
      P.map((_, i) => [i, (i + 1) % P.length]),
    );
    assert.equal(triangles.length, 6);
    const areas = triangles.map(
      ([a, b, c]) =>
        ((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) / 2,
    );
    assert.ok(areas.every((v) => Math.sign(v) === Math.sign(areas[0])));
    assert.equal(
      areas.reduce((a, b) => a + b),
      loop === ring ? -7 : 7,
    );
  }
});

test("Crossed, folded and non-planar rims cannot certify a solid", () => {
  const edges = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
  ];
  for (const p of [
    [-1, 0, 2],
    [1, 0, 0],
    [2, 1, 2],
  ]) {
    assert.equal(cap([[0, 0, 0], [2, 0, 0], p, [0, 0, 2]], edges), null);
  }
});

test("An opening is capped within the written precision of its plane", () => {
  const square = (y) => [
    [0, 0, 0],
    [1, 0, 0],
    [1, y, 1],
    [0, 0, 1],
  ];
  const rim = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
  ];
  assert.equal(openings(square(0.00005), rim).length, 1);
  assert.match(
    openings(square(0.5), rim),
    /apertura non piana.*si scosta di 0\.\d+ m dal piano/,
  );
});

test("A ring is told from two facing openings, even off its plane by rounding", () => {
  // A square and a smaller one turned the other way, lift above its plane,
  // both rotated and tilted, then rounded as in the TXT.
  const outline = (lift) =>
    [
      [-2, 0, -2],
      [2, 0, -2],
      [2, 0, 2],
      [-2, 0, 2],
      [-1, lift, -1],
      [-1, lift, 1],
      [1, lift, 1],
      [1, lift, -1],
    ].map(([u, w, v]) => {
      const x = u * Math.cos(0.7) - w * Math.sin(0.7),
        y = u * Math.sin(0.7) + w * Math.cos(0.7);
      return [
        x * Math.cos(0.3) - v * Math.sin(0.3),
        y,
        x * Math.sin(0.3) + v * Math.cos(0.3),
      ].map((c) => +c.toFixed(decimals));
    });
  const rims = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
    [4, 5],
    [5, 6],
    [6, 7],
    [7, 4],
  ];
  assert.equal(openings(outline(0), rims), "apertura con un foro");
  assert.equal(openings(outline(1), rims).length, 2);
});

test("A thin bent opening keeps its plane after rounding", () => {
  // The back of the moulding around an arch: half a metre wide and 7 m long,
  // turned round Y by many angles and rounded as in the TXT.
  const n = 10,
    half = (r, k) => [
      r * Math.cos((Math.PI * k) / n),
      r * Math.sin((Math.PI * k) / n),
    ],
    outline = [
      ...Array.from({ length: n + 1 }, (_, k) => half(2.58, k)),
      ...Array.from({ length: n + 1 }, (_, k) => half(2.1, n - k)),
    ],
    rim = outline.map((_, i) => [i, (i + 1) % outline.length]);
  for (let k = 0; k < 400; k++) {
    const a = k * 0.0157,
      points = outline.map(([u, y]) =>
        [u * Math.cos(a) + 50, y + 5, u * Math.sin(a) + 70].map(
          (c) => +c.toFixed(decimals),
        ),
      );
    assert.equal(openings(points, rim).length, 1, "angle " + a);
  }
});
