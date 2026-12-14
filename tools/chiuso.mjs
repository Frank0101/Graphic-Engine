// Run with node tools/chiuso.mjs MODEL.TXT [x0 x1 z0 z1]
// One-sided triangles must close up into solids: every edge walked once each
// way, by two triangles facing the same side. Double-sided triangles are
// billboards and are left out, and so are edges lying on the ground, which
// closes them. Reports, for the edges inside the box if given (metres, seen
// from above):
//  - open edges, walked once: cracks and holes;
//  - edges walked twice the same way: a triangle turned the wrong way;
//  - edges shared by more than two triangles;
//  - faces inside another solid: hidden from outside and seen from inside
//    it, they are wasted, unless the two solids are meant to go into each
//    other or only touch there.
import { readFileSync } from "node:fs";

const [file, ...box] = process.argv.slice(2);
const lines = readFileSync(file, "utf8").trim().split("\n");
const nv = +lines[1].split(",")[0];
const P = lines.slice(2, 2 + nv).map((l) => {
  const [x, y, z] = l.split(",").map(Number);
  return [x, -y || 0, z];
});
const F = lines
  .slice(2 + nv)
  .map((l) => l.split(",").map(Number))
  .filter((f) => f[6] !== 2);
const [x0, x1, z0, z1] = box.length ? box.map(Number) : [-1e9, 1e9, -1e9, 1e9];
const inside = (i) =>
  P[i][0] >= x0 && P[i][0] <= x1 && P[i][2] >= z0 && P[i][2] <= z1;
// The ground of every world lies at y = -6; paths and stones just over it.
const ground = (i) => P[i][1] < -5.9;

// Every edge, as walked by each triangle.
const edges = new Map();
for (const f of F)
  for (let k = 0; k < 3; k++) {
    const a = f[k],
      b = f[(k + 1) % 3],
      key = a < b ? `${a} ${b}` : `${b} ${a}`;
    if (!edges.has(key)) edges.set(key, []);
    edges.get(key).push(a < b ? 1 : -1);
  }
const found = { aperti: [], invertiti: [], condivisi: [], dentro: [] };
for (const [key, ways] of edges) {
  const [a, b] = key.split(" ").map(Number);
  if (!inside(a) || !inside(b) || (ground(a) && ground(b))) continue;
  const where = [a, b].map((i) => P[i].map((v) => v.toFixed(2)).join(" "));
  if (ways.length === 1) found.aperti.push(where);
  else if (ways.length > 2) found.condivisi.push(where);
  else if (ways[0] === ways[1]) found.invertiti.push(where);
}

// Solids: one-sided triangles joined by their edges.
const parent = F.map((_, i) => i);
const root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])));
const owner = new Map();
F.forEach((f, i) => {
  for (let k = 0; k < 3; k++) {
    const a = f[k],
      b = f[(k + 1) % 3],
      key = a < b ? `${a} ${b}` : `${b} ${a}`;
    if (owner.has(key)) parent[root(i)] = root(owner.get(key));
    else owner.set(key, i);
  }
});
// With Y up, the right-hand normal of a one-sided face points into its
// solid, and the volume of a solid comes out negative. A solid seen from
// inside, as the sky, comes out positive: it holds the world, and is left
// out.
const volume = new Map();
F.forEach((f, i) => {
  const [a, b, c] = f.slice(0, 3).map((k) => P[k]),
    v =
      a[0] * (b[1] * c[2] - b[2] * c[1]) -
      a[1] * (b[0] * c[2] - b[2] * c[0]) +
      a[2] * (b[0] * c[1] - b[1] * c[0]);
  volume.set(root(i), (volume.get(root(i)) ?? 0) + v);
});
// A point is inside a solid when a ray going up from it crosses the solid
// an odd number of times; going up, a solid open at the ground counts too.
// Triangles are binned by cells of 2 m seen from above.
const cell = (x, z) => `${Math.floor(x / 2)} ${Math.floor(z / 2)}`;
const cells = new Map();
const corners = F.map((f) => f.slice(0, 3).map((i) => P[i]));
corners.forEach((t, i) => {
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
corners.forEach((t, i) => {
  const ids = F[i].slice(0, 3);
  if (!ids.every(inside) || ids.every(ground)) return;
  // The centre, half a centimetre out of the face.
  const [a, b, c] = t,
    u = b.map((v, k) => v - a[k]),
    w = c.map((v, k) => v - a[k]),
    n = [
      u[1] * w[2] - u[2] * w[1],
      u[2] * w[0] - u[0] * w[2],
      u[0] * w[1] - u[1] * w[0],
    ],
    l = Math.hypot(...n);
  if (l < 1e-9) return;
  const p = [0, 1, 2].map(
    (k) =>
      (a[k] + b[k] + c[k]) / 3 - (0.005 * n[k]) / l + [1.3e-5, 0, 2.9e-5][k],
  );
  const crossings = new Map();
  for (const j of cells.get(cell(p[0], p[2])) ?? []) {
    const s = root(j);
    if (s !== root(i) && volume.get(s) < 0 && above(p, corners[j]))
      crossings.set(s, (crossings.get(s) ?? 0) + 1);
  }
  if ([...crossings.values()].some((k) => k % 2))
    found.dentro.push([a, b].map((q) => q.map((v) => v.toFixed(2)).join(" ")));
});
for (const [name, list] of Object.entries(found)) {
  console.log(`${name}: ${list.length}`);
  // Grouped by cubes of 8 m round their middle, the biggest first.
  const cubes = new Map();
  for (const [p, q] of list) {
    const m = [p, q]
      .map((s) => s.split(" ").map(Number))
      .reduce((s, v) => s.map((c, k) => c + v[k] / 2), [0, 0, 0]);
    const key = m.map((v) => Math.floor(v / 8) * 8).join(",");
    if (!cubes.has(key)) cubes.set(key, []);
    cubes.get(key).push(`${p} → ${q}`);
  }
  for (const [key, edges] of [...cubes]
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 8))
    console.log(
      `  ${key.padEnd(14)} ${String(edges.length).padStart(5)}  es ${edges[0]}`,
    );
}
