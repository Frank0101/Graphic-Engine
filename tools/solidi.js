// The solids of a model: one-sided triangles joined by their edges.
// P holds the points with Y up, F the one-sided faces [a, b, c, ...].
// hidden(i) tells whether face i lies inside another solid, closed all
// round or on the ground only: there it is never seen from outside.

// The ground of every world lies at y = -6; paths and stones just over it.
export const ground = (p) => p[1] < -5.9;

export function solids(P, F) {
  const parent = F.map((_, i) => i);
  const root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  const walks = new Map();
  F.forEach((f, i) => {
    for (let k = 0; k < 3; k++) {
      const a = f[k],
        b = f[(k + 1) % 3],
        key = a < b ? `${a} ${b}` : `${b} ${a}`;
      if (walks.has(key)) parent[root(i)] = root(walks.get(key)[0]);
      else walks.set(key, []);
      walks.get(key).push(i);
    }
  });
  // An edge walked once is open, unless it lies on the ground.
  const open = new Set();
  for (const [key, list] of walks) {
    const [a, b] = key.split(" ").map(Number);
    if (list.length === 1 && !(ground(P[a]) && ground(P[b])))
      open.add(root(list[0]));
  }
  // With Y up, the right-hand normal of a one-sided face points into its
  // solid, and the volume of a solid comes out negative. A solid seen from
  // inside, as the sky, comes out positive: it holds the world, and is no
  // host.
  const corners = F.map((f) => f.slice(0, 3).map((i) => P[i]));
  const volume = new Map();
  corners.forEach(([a, b, c], i) => {
    const v =
      a[0] * (b[1] * c[2] - b[2] * c[1]) -
      a[1] * (b[0] * c[2] - b[2] * c[0]) +
      a[2] * (b[0] * c[1] - b[1] * c[0]);
    volume.set(root(i), (volume.get(root(i)) ?? 0) + v);
  });
  const host = (s) => volume.get(s) < 0 && !open.has(s);
  // A point is inside a solid when a ray going up from it crosses the solid
  // an odd number of times; going up, a solid open at the ground counts too.
  // Triangles are binned by cells of 2 m seen from above.
  const cell = (x, z) => `${Math.floor(x / 2)} ${Math.floor(z / 2)}`;
  const cells = new Map();
  corners.forEach((t, i) => {
    if (!host(root(i))) return;
    const xs = t.map((p) => p[0]),
      zs = t.map((p) => p[2]);
    for (let x = Math.floor(Math.min(...xs) / 2); x <= Math.max(...xs) / 2; x++)
      for (
        let z = Math.floor(Math.min(...zs) / 2);
        z <= Math.max(...zs) / 2;
        z++
      ) {
        const key = `${x} ${z}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(i);
      }
  });
  function above([x, y, z], [a, b, c]) {
    const d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
    if (Math.abs(d) < 1e-12) return false;
    const u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / d,
      v = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / d;
    if (u < 0 || v < 0 || u + v > 1) return false;
    return a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]) > y;
  }
  function inside(p, own) {
    const crossings = new Map();
    for (const j of cells.get(cell(p[0], p[2])) ?? []) {
      const s = root(j);
      if (s !== own && above(p, corners[j]))
        crossings.set(s, (crossings.get(s) ?? 0) + 1);
    }
    return [...crossings.values()].some((k) => k % 2);
  }
  // A face is hidden when every point of a grid of 50 cm over it, half a
  // centimetre out of the face, lies inside another solid.
  function hidden(i) {
    const [a, b, c] = corners[i];
    if ([a, b, c].every(ground)) return false;
    const u = b.map((v, k) => v - a[k]),
      w = c.map((v, k) => v - a[k]),
      n = [
        u[1] * w[2] - u[2] * w[1],
        u[2] * w[0] - u[0] * w[2],
        u[0] * w[1] - u[1] * w[0],
      ],
      l = Math.hypot(...n);
    if (l < 1e-9) return false;
    const side = Math.max(
        Math.hypot(...u),
        Math.hypot(...w),
        Math.hypot(...b.map((v, k) => v - c[k])),
      ),
      steps = Math.ceil(side / 0.5);
    for (let s = 0; s <= steps; s++)
      for (let t = 0; s + t <= steps; t++) {
        // The grid shrinks by 2% towards the centre, keeping the corners a
        // little inside.
        const f = 0.98 / steps,
          [x, y] = [(s - steps / 3) * f + 1 / 3, (t - steps / 3) * f + 1 / 3];
        const p = [0, 1, 2].map(
          (k) =>
            a[k] +
            x * u[k] +
            y * w[k] -
            (0.005 * n[k]) / l +
            [1.3e-5, 0, 2.9e-5][k],
        );
        if (!inside(p, root(i))) return false;
      }
    return true;
  }
  return { root, hidden };
}
