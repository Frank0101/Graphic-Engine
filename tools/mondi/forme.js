// Shapes of the lost generator behind Vespro and Neravia, rebuilt from the
// models. Coordinates in metres, Y up.
export const deg = Math.PI / 180;

// Painted light. A material has four tones, from the front around to the
// left. Face k of a ring of n takes tone floor(4k / n); lids take the last.
export const toneOf = (material, k, n) =>
  Array.isArray(material) ? material[Math.floor((k * 4) / n)] : material;
export const lidOf = (material) =>
  Array.isArray(material) ? material[3] : material;

// Regular n-gon around (x, z). The first edge faces -Z.
export function ring(x, z, r, y, n) {
  return Array.from({ length: n }, (_, k) => {
    const a = (-90 - 180 / n + (k * 360) / n) * deg;
    return [x + r * Math.cos(a), y, z + r * Math.sin(a)];
  });
}
// Rectangle with the same ordering as ring(…, 4).
export const rect = (x0, x1, z0, z1, y) => [
  [x0, y, z0],
  [x1, y, z0],
  [x1, y, z1],
  [x0, y, z1],
];

export function createShapes({ poly }) {
  // Walls between two rings, then the top fanned from its second point.
  function solid(bottom, top, material, lid = true) {
    const n = bottom.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      poly(toneOf(material, i, n), bottom[i], bottom[j], top[j], top[i]);
    }
    if (lid) poly(lidOf(material), ...top.slice(1), top[0]);
  }
  const prism = (x, z, n, r0, r1, y0, y1, material, lid) =>
    solid(ring(x, z, r0, y0, n), ring(x, z, r1, y1, n), material, lid);
  const box = (x0, x1, z0, z1, y0, y1, material, lid) =>
    solid(rect(x0, x1, z0, z1, y0), rect(x0, x1, z0, z1, y1), material, lid);
  function pyramid(base, apex, material) {
    const n = base.length;
    base.forEach((p, i) =>
      poly(toneOf(material, i, n), p, base[(i + 1) % n], apex),
    );
  }
  // Horizontal rectangle facing up, and upright rectangle facing -Z.
  const flat = (col, x0, x1, z0, z1, y) =>
    poly(col, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]);
  const flatZ = (col, x0, x1, y0, y1, z) =>
    poly(col, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
  return { solid, prism, box, pyramid, flat, flatZ };
}
