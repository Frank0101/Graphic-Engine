// Run with node tools/chiuso.mjs MODEL.TXT [x0 x1 z0 z1]
// One-sided triangles must close up into solids: every edge walked once each
// way, by two triangles facing the same side. Double-sided triangles are
// billboards and are left out, and so are edges lying on the ground or in
// a closed solid, which close them. Reports, for the edges inside the box
// if given (metres, seen from above):
//  - open edges, walked once: cracks and holes;
//  - open edges of flat pieces laid on something, as windows on a wall:
//    never seen from behind, they are fine;
//  - edges walked twice the same way: a triangle turned the wrong way;
//  - edges shared by more than two triangles;
//  - faces inside another solid, closed all round or on the ground only:
//    hidden from outside and seen from inside it, they are wasted, unless
//    the two solids are meant to go into each other or only touch there.
// and, for the pieces of double-sided triangles joined by their edges:
//  - closed pieces: a volume, to be drawn as a one-sided solid;
//  - pieces inside a solid on both sides: wasted;
//  - flat pieces with a surface behind every point on one side, or sunk
//    into a solid on that side: they can be one-sided, facing the other
//    way;
//  - all the others: billboards and thin shells, each to be explained.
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
  twoSided = all.filter((f) => f[6] === 2),
  D = twoSided.map((f) => f.slice(0, 3).map((i) => P[i]));
const { root, hidden, laid, sunk, pieces: twoSidedPieces } = solids(P, F, D);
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
  "doppi chiusi": [],
  "doppi dentro": [],
  "doppi appoggiati": [],
  doppi: [],
};
const pieces = new Map();
for (const [key, { ways, face }] of edges) {
  const [a, b] = key.split(" ").map(Number);
  if (!inBox(a) || !inBox(b) || (ground(a) && ground(b))) continue;
  const where = [a, b].map((i) => P[i].map((v) => v.toFixed(2)).join(" "));
  const s = root(face);

  // An edge in another solid is closed by it, as one on the ground.
  if (ways.length === 1 && sunk(P[a], P[b], s)) continue;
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

// The double-sided triangles, in pieces joined by their edges.
for (const { list, closed, sunk, shut } of twoSidedPieces()) {
  if (!list.every((i) => twoSided[i].slice(0, 3).every(inBox))) continue;
  const kind = closed
    ? "doppi chiusi"
    : sunk
      ? "doppi dentro"
      : shut
        ? "doppi appoggiati"
        : "doppi";
  for (const i of list)
    found[kind].push(
      twoSided[i]
        .slice(0, 2)
        .map((k) => P[k].map((v) => v.toFixed(2)).join(" ")),
    );
}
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
