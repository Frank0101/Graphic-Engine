// Run with node tools/chiuso.mjs MODEL.TXT [x0 x1 z0 z1]
// One-sided triangles must close up into solids: every edge walked once each
// way, by two triangles facing the same side. Double-sided triangles are
// billboards and are left out, and so are edges lying on the ground, which
// closes them. Reports, for the edges inside the box if given (metres, seen
// from above):
//  - open edges, walked once: cracks and holes;
//  - open edges of flat pieces laid on something, as windows on a wall:
//    never seen from behind, they are fine;
//  - edges walked twice the same way: a triangle turned the wrong way;
//  - edges shared by more than two triangles;
//  - faces inside another solid, closed all round or on the ground only:
//    hidden from outside and seen from inside it, they are wasted, unless
//    the two solids are meant to go into each other or only touch there.
import { readFileSync } from "node:fs";
import { solids, ground as low } from "./solidi.js";

const [file, ...box] = process.argv.slice(2);
const lines = readFileSync(file, "utf8").trim().split("\n");
const nv = +lines[1].split(",")[0];
const P = lines.slice(2, 2 + nv).map((l) => {
  const [x, y, z] = l.split(",").map(Number);
  return [x, -y || 0, z];
});
const all = lines.slice(2 + nv).map((l) => l.split(",").map(Number)),
  F = all.filter((f) => f[6] !== 2),
  D = all.filter((f) => f[6] === 2).map((f) => f.slice(0, 3).map((i) => P[i]));
const { root, hidden, laid } = solids(P, F, D);
const [x0, x1, z0, z1] = box.length ? box.map(Number) : [-1e9, 1e9, -1e9, 1e9];
const inBox = (i) =>
  P[i][0] >= x0 && P[i][0] <= x1 && P[i][2] >= z0 && P[i][2] <= z1;
const ground = (i) => low(P[i]);

// Every edge, as walked by each triangle.
const edges = new Map();
F.forEach((f, i) => {
  for (let k = 0; k < 3; k++) {
    const a = f[k],
      b = f[(k + 1) % 3],
      key = a < b ? `${a} ${b}` : `${b} ${a}`;
    if (!edges.has(key)) edges.set(key, { ways: [], face: i });
    edges.get(key).ways.push(a < b ? 1 : -1);
  }
});
const found = {
  aperti: [],
  appoggiati: [],
  invertiti: [],
  condivisi: [],
  dentro: [],
};
const pieces = new Map();
for (const [key, { ways, face }] of edges) {
  const [a, b] = key.split(" ").map(Number);
  if (!inBox(a) || !inBox(b) || (ground(a) && ground(b))) continue;
  const where = [a, b].map((i) => P[i].map((v) => v.toFixed(2)).join(" "));
  const s = root(face);
  if (!pieces.has(s)) pieces.set(s, laid(s));
  if (ways.length === 1)
    found[pieces.get(s) ? "appoggiati" : "aperti"].push(where);
  else if (ways.length > 2) found.condivisi.push(where);
  else if (ways[0] === ways[1]) found.invertiti.push(where);
}

F.forEach((f, i) => {
  if (!f.slice(0, 3).every(inBox) || !hidden(i)) return;
  found.dentro.push(
    f.slice(0, 2).map((k) => P[k].map((v) => v.toFixed(2)).join(" ")),
  );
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
