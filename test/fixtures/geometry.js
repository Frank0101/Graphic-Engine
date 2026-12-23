// Engine-space geometry, before any generator optimizations.
export function modelInput(points, faces) {
  return [
    3,
    1024,
    768,
    520,
    2,
    points.length,
    faces.length,
    ...points.flat(),
    ...faces.flat(),
  ];
}

// One coplanar strip crosses the signed 16-bit limit for both counts and indices.
export function wideStrip() {
  const points = [],
    faces = [];
  const segments = 16384;
  for (let i = 0; i <= segments; i++) {
    const x = (2 * i) / segments - 1;
    points.push([x, -1, 10], [x, 1, 10]);
    if (i === 0) continue;
    const a = 2 * i - 2;
    faces.push(
      [a, a + 1, a + 2, 255, 0, 0, 2],
      [a + 1, a + 3, a + 2, 255, 0, 0, 2],
    );
  }
  return modelInput(points, faces);
}

// A split square and a detached double-sided triangle. TXT uses Y down.
export function twoParts(model) {
  return model(
    [
      [-1, 0, 20],
      [1, 0, 20],
      [1, -2, 20],
      [-1, -2, 20],
      [4, -1.5, 10],
      [5, -2, 10],
      [6, -1, 10],
    ],
    [
      [0, 1, 2, 255, 0, 0, 0],
      [0, 2, 3, 0, 255, 0, 0],
      [4, 5, 6, 0, 0, 7, 2],
    ],
  );
}

// Each tier is open underneath. Its smaller footprint lies on the tier below.
export function tiers(count, base, reverse = false) {
  const P = [],
    F = [];
  for (let level = 0; level < count; level++) {
    const r = count - level,
      lo = P.length;
    for (const y of [base + level, base + level + 1])
      for (const [x, z] of [
        [-r, -r],
        [r, -r],
        [r, r],
        [-r, r],
      ])
        P.push([x, y, z]);
    for (let i = 0; i < 4; i++) {
      const a = lo + i,
        b = lo + ((i + 1) % 4);
      F.push([a, b, b + 4], [a, b + 4, a + 4]);
    }
    F.push([lo + 4, lo + 5, lo + 6], [lo + 4, lo + 6, lo + 7]);
  }
  if (reverse) F.reverse();
  return { P, F, world: closedRoom(count + 1, base, base + count + 1) };
}

// The shell of a square world, its normals pointing out: the floor first.
export function closedRoom(r, bottom, top) {
  const ring = (y) => [
    [-r, y, -r],
    [r, y, -r],
    [r, y, r],
    [-r, y, r],
  ];
  const a = ring(bottom),
    b = ring(top),
    quads = [a, b.toReversed()];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    quads.push([a[j], a[i], b[i], b[j]]);
  }
  return quads.flatMap(([a, b, c, d]) => [
    [a, b, c],
    [a, c, d],
  ]);
}

// A pilaster, open at the back or not, at a given gap from a wall turned by
// an angle in degrees, with every corner rounded as in the TXT.
export function turnedPilaster(degrees, gap = 0, open = true) {
  const P = [],
    F = [],
    [c, s] = [Math.cos, Math.sin].map((f) => f((degrees * Math.PI) / 180));

  function block([x0, x1], [y0, y1], [z0, z1], open) {
    const first = P.length;
    for (const z of [z0, z1])
      for (const [x, y] of [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ])
        P.push(
          [x * c - z * s + 7.123, y, x * s + z * c].map((v) => +v.toFixed(4)),
        );
    const sides = [
      [0, 1, 2, 3],
      [4, 0, 3, 7],
      [1, 5, 6, 2],
      [3, 2, 6, 7],
      [4, 5, 1, 0],
    ];
    if (!open) sides.push([5, 4, 7, 6]);
    for (const side of sides) {
      const [i, j, k, l] = side.map((v) => v + first);
      F.push([i, j, k], [i, k, l]);
    }
  }
  block([-5, 5], [0, 4], [-1, 1]);
  block([-1, -0.5], [0.5, 3], [-1.2 - gap, -1 - gap], open);
  return [P, F];
}

// A slab closed on every side, or open where it meets the wall, against a
// wall of two storeys turned by an angle in degrees. Its top runs along the
// seam of the storeys, on the same corners, all rounded as in the TXT.
export function slabOnSeam(degrees, open = false) {
  const P = [],
    ids = new Map(),
    F = [],
    [c, s] = [Math.cos, Math.sin].map((f) => f((degrees * Math.PI) / 180));

  function index([x, y, z]) {
    const p = [x * c - z * s + 57.123, y, x * s + z * c].map(
        (v) => +v.toFixed(4),
      ),
      key = p.join();
    if (!ids.has(key)) ids.set(key, P.push(p) - 1);
    return ids.get(key);
  }
  const quad = (...points) => {
    const [i, j, k, l] = points.map(index);
    F.push([i, j, k], [i, k, l]);
  };

  // The sides of a block from z0 to z1, and its ends where asked.
  function block(z0, z1, y0, y1, { front, back, foot, head }) {
    const [a, b, d, e, f, g, h, i] = [z0, z1].flatMap((z) => [
      [0, y0, z],
      [6, y0, z],
      [6, y1, z],
      [0, y1, z],
    ]);
    if (front) quad(a, b, d, e);
    if (back) quad(g, f, i, h);
    quad(f, a, e, i);
    quad(b, g, h, d);
    if (head) quad(e, d, h, i);
    if (foot) quad(f, g, b, a);
  }
  block(0, 1, 0, 3, { front: true, back: true, foot: true });
  block(0, 1, 3, 6, { front: true, back: true, head: true });
  block(-2, 0, 2, 3, { front: true, back: !open, foot: true, head: true });
  return [P, F];
}
