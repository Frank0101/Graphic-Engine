// Run with node tools/somiglia.mjs A.TXT B.TXT [cell] [rows]
// Compares two models that should look alike without being identical, such
// as a world rebuilt with other random stones. Space is cut in cubes of cell
// metres (default 4); each triangle falls in the cube of its centroid. For
// every cube it compares the number of triangles and the spread of the red
// channel (lowest, median, highest), and lists the cubes that differ most, the
// bigger ones first.
import { readFileSync } from "node:fs";

const [fileA, fileB, cell = 4, rows = 30] = process.argv.slice(2);

function load(file) {
  const lines = readFileSync(file, "utf8").trim().split("\n");
  const nv = +lines[1].split(",")[0];
  const P = lines.slice(2, 2 + nv).map((l) => l.split(",").map(Number));
  const cubes = new Map();
  for (const l of lines.slice(2 + nv)) {
    const f = l.split(",").map(Number);
    const c = [0, 1, 2].map((k) =>
      Math.floor(f.slice(0, 3).reduce((s, i) => s + P[i][k], 0) / 3 / cell),
    );
    // Y is down in the TXT: report it up, as in the generators.
    const key = `${c[0] * cell},${-(c[1] + 1) * cell},${c[2] * cell}`;
    if (!cubes.has(key)) cubes.set(key, []);
    cubes.get(key).push(f[3]);
  }
  return cubes;
}

const A = load(fileA),
  B = load(fileB);
const spread = (r = []) => {
  const s = [...r].sort((a, b) => a - b);
  return s.length ? [s[0], s[s.length >> 1], s.at(-1)] : [];
};
const out = [];
for (const key of new Set([...A.keys(), ...B.keys()])) {
  const a = A.get(key) ?? [],
    b = B.get(key) ?? [];
  const sa = spread(a),
    sb = spread(b);
  // Weighed by size, so that a few stray blades of grass do not hide a wall.
  const n = Math.max(a.length, b.length);
  const dr =
    sa.length && sb.length
      ? Math.max(...sa.map((v, i) => Math.abs(v - sb[i])))
      : 64;
  out.push({
    key,
    a: a.length,
    b: b.length,
    sa,
    sb,
    score: Math.abs(a.length - b.length) + dr * Math.sqrt(n),
  });
}
out.sort((x, y) => y.score - x.score);
const ta = [...A.values()].reduce((s, r) => s + r.length, 0),
  tb = [...B.values()].reduce((s, r) => s + r.length, 0);
console.log(`triangoli ${ta} / ${tb}, cubi di ${cell} m`);
console.log("cubo (x,y,z)          triangoli   rosso min/med/max");
for (const o of out.slice(0, rows))
  console.log(
    o.key.padEnd(20),
    `${o.a}/${o.b}`.padStart(11),
    `  ${o.sa.join("/")}  ↔  ${o.sb.join("/")}`,
  );
