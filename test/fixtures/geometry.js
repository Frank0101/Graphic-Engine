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
  const surface = [
    [-count, base, -count],
    [count, base, -count],
    [count, base, count],
    [-count, base, count],
  ];
  return {
    P,
    F,
    world: [
      [surface[0], surface[1], surface[2]],
      [surface[0], surface[2], surface[3]],
    ],
  };
}
