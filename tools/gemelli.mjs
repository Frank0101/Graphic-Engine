// Run with node tools/gemelli.mjs ORIGINAL.TXT REBUILT.TXT [rows]
// Checks a world rebuilt with other random values against the original, when
// confronta.mjs cannot match them triangle by triangle. Points closer than
// 1.5 mm count as the same.
//  1. Topology: triangles of the original whose three corners all exist in
//     the rebuilt model must exist there too, with the same winding.
//  2. Fixed colours: a colour used as often in both models is taken as fixed;
//     its triangles must have a twin of the same colour. Random shades that
//     happen to be used as often show up here too: look at the examples.
//  3. What is left: triangles without a twin, by how many of their corners
//     the rebuilt model shares. Random corners (raised stones, jitter) show
//     up here and nowhere else.
import { readFileSync } from "node:fs";

const [fileA, fileB, rows = 12] = process.argv.slice(2);
const load = (file) => {
  const lines = readFileSync(file, "utf8").trim().split("\n");
  const nv = +lines[1].split(",")[0];
  const P = lines.slice(2, 2 + nv).map((l) => {
    const [x, y, z] = l.split(",").map(Number);
    return [x, -y || 0, z];
  });
  const F = lines.slice(2 + nv).map((l) => l.split(",").map(Number));
  return { P, F };
};
const A = load(fileA),
  B = load(fileB);
const hex = (f) =>
  f
    .slice(3, 6)
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("");
const show = (M, f) =>
  f
    .slice(0, 3)
    .map((i) => M.P[i].map((v) => v.toFixed(2)).join(" "))
    .join(" | ") +
  " #" +
  hex(f);
// Cube of 16 m around the middle of a triangle, to group the findings.
const where = (M, f) =>
  [0, 1, 2]
    .map(
      (k) =>
        Math.floor(f.slice(0, 3).reduce((s, i) => s + M.P[i][k], 0) / 3 / 16) *
        16,
    )
    .join(",");

// Points of B within 1.5 mm of a point.
const grid = new Map();
B.P.forEach((p, i) => {
  const k = p.map((v) => Math.round(v / 0.003)).join();
  if (!grid.has(k)) grid.set(k, []);
  grid.get(k).push(i);
});
function twins(p) {
  const [x, y, z] = p.map((v) => Math.round(v / 0.003)),
    out = [];
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++)
      for (let c = -1; c <= 1; c++)
        for (const i of grid.get([x + a, y + b, z + c].join()) ?? [])
          if (B.P[i].every((v, k) => Math.abs(v - p[k]) <= 0.0015)) out.push(i);
  return out;
}
const same = A.P.map(twins);
const winding = new Map(),
  sets = new Set();
for (const f of B.F) {
  const [a, b, c] = f;
  sets.add([a, b, c].sort((x, y) => x - y).join());
  for (const k of [
    [a, b, c],
    [b, c, a],
    [c, a, b],
  ]) {
    const key = k.join();
    if (!winding.has(key)) winding.set(key, []);
    winding.get(key).push(hex(f));
  }
}

const count = (F) => {
  const c = {};
  for (const f of F) c[hex(f)] = (c[hex(f)] ?? 0) + 1;
  return c;
};
const countA = count(A.F),
  countB = count(B.F);
const diagonal = [],
  flipped = [],
  fixed = {},
  shared = [0, 0, 0, 0],
  loose = [{}, {}, {}];
for (const f of A.F) {
  const m = f.slice(0, 3).map((i) => same[i]),
    n = m.filter((v) => v.length).length;
  shared[n]++;
  let found = false,
    colour = false,
    flip = false;
  if (n === 3)
    for (const a of m[0])
      for (const b of m[1])
        for (const c of m[2]) {
          const cs = winding.get([a, b, c].join());
          if (cs) {
            found = true;
            if (cs.includes(hex(f))) colour = true;
          } else if (sets.has([a, b, c].sort((x, y) => x - y).join()))
            flip = true;
        }
  if (n === 3 && !found) (flip ? flipped : diagonal).push(f);
  if (countA[hex(f)] === countB[hex(f)] && !colour)
    (fixed[hex(f)] ??= []).push(f);
  if (n < 3) loose[n][where(A, f)] = (loose[n][where(A, f)] ?? 0) + 1;
}

console.log(
  `${fileA}: ${A.F.length} triangoli · ${fileB}: ${B.F.length} triangoli`,
);
console.log(
  `\n1. stessi punti, altra diagonale: ${diagonal.length} · verso opposto: ${flipped.length}`,
);
for (const f of [...diagonal, ...flipped].slice(0, rows))
  console.log("   " + show(A, f));
const colours = Object.entries(fixed).sort((a, b) => b[1].length - a[1].length);
console.log(
  `\n2. colori usati ugualmente spesso ma con triangoli senza gemello: ${colours.length}`,
);
for (const [c, list] of colours.slice(0, rows))
  console.log(
    `   ${c}: ${list.length} di ${countA[c]}, es ${show(A, list[0])}`,
  );
console.log(
  `\n3. triangoli per vertici condivisi [0, 1, 2, 3]: ${shared.join(", ")}`,
);
for (const n of [2, 1, 0]) {
  const top = Object.entries(loose[n])
    .sort((a, b) => b[1] - a[1])
    .slice(0, rows);
  if (top.length)
    console.log(
      `   ${n} condivisi, per cubo di 16 m: ` +
        top.map(([k, v]) => `${k}: ${v}`).join("  "),
    );
}
