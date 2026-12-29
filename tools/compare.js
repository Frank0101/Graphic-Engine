// Compares two models triangle by triangle, ignoring file order and vertex
// numbering. A triangle matches when its three points (to the millimetre),
// its colour, its visible side, its double-sided flag and whether the light
// changes it are the same. A flat surface split along other diagonals also
// matches.
import { readModel, showHelp } from "./cli.js";
import { cross, put } from "./shell.js";
import { Engine } from "../docs/engine/engine.js";

showHelp(`node tools/compare.js ORIGINALE.TXT NUOVO.TXT [esempi]
Confronta geometria, colori e visibilità ignorando ordine e numerazione.
Indica anche le corrispondenze entro 1 mm e le superfici piane divise
con altre diagonali. Mostra fino a 10 esempi per modello, oppure il
numero richiesto, con Y verso l’alto.
Esempio: node tools/compare.js docs/worlds/ARYAN.TXT /tmp/aryan.TXT 5`);

function triangles(file) {
  const { text, vertices } = readModel(file);
  const points = vertices.map((l) =>
    l.split(",").map((n) => (+n).toFixed(3).replace("-0.000", "0.000")),
  );

  // The engine settles the visible side from the culling flags.
  const { Poligoni, NPoligoni } = Engine(
    text.split(/[\s,]+/).map(Number),
    { video() {} },
    {},
  ).state();
  const list = new Map();
  for (let i = 0; i < NPoligoni; i++) {
    const f = Poligoni[i];
    const ids = [f.Punto1, f.Punto2, f.Punto3].map((k) => points[k].join(" "));

    // Same cyclic order, starting from the smallest point. Double-sided
    // faces have no visible side, so either order matches.
    const cycle = (p) => {
      const start = p.indexOf([...p].sort()[0]);
      return [...p.slice(start), ...p.slice(0, start)];
    };
    let points3 = cycle(ids);
    if (f.Culled === 2) {
      const back = cycle([...ids].reverse());
      if (back.join() < points3.join()) points3 = back;
    }
    const key = [
      ...points3,
      ((f.ColorR << 16) | (f.ColorG << 8) | f.ColorB).toString(16),
      (f.Culled === 2 ? "2" : "") + (f.Unlit ? "4" : ""),
    ].join(" | ");
    list.set(key, (list.get(key) ?? 0) + 1);
  }
  return list;
}

const [a, b, examples = 10] = process.argv.slice(2);
const A = triangles(a),
  B = triangles(b);

function missing(from, to) {
  const out = [];
  for (const [k, n] of from) {
    const m = n - (to.get(k) ?? 0);
    for (let i = 0; i < m; i++) out.push(k);
  }
  return out;
}
let onlyA = missing(A, B),
  onlyB = missing(B, A);

// Second pass: the same triangle with points within one millimetre, as
// when two scripts round the same coordinate differently.
const parse = (k) => {
  const parts = k.split(" | ");
  return {
    key: k,
    p: parts.slice(0, 3).map((q) => q.split(" ").map(Number)),
    rest: parts.slice(3).join(" | "),
  };
};
const near = (a, b) =>
  a.rest === b.rest &&
  a.p.every((q, i) => q.every((n, k) => Math.abs(n - b.p[i][k]) <= 0.0011));
const cell = (t) => t.p[0].map((n) => Math.round(n * 10)).join() + t.rest;
const pool = new Map();
for (const k of onlyB) {
  const t = parse(k);
  for (const dx of [-1, 0, 1])
    for (const dy of [-1, 0, 1])
      for (const dz of [-1, 0, 1]) {
        const c =
          [
            Math.round(t.p[0][0] * 10) + dx,
            Math.round(t.p[0][1] * 10) + dy,
            Math.round(t.p[0][2] * 10) + dz,
          ].join() + t.rest;
        put(pool, c, t);
      }
}
const used = new Set();
let close = 0;
onlyA = onlyA.filter((k) => {
  const t = parse(k);

  // A rotated cycle may start from a different point within tolerance.
  for (const shift of [0, 1, 2]) {
    const r = { ...t, p: [...t.p.slice(shift), ...t.p.slice(0, shift)] };
    const m = (pool.get(cell(r)) ?? []).find((u) => !used.has(u) && near(r, u));
    if (m) {
      used.add(m);
      close++;
      return false;
    }
  }
  return true;
});
const usedKeys = new Map();
for (const u of used) usedKeys.set(u.key, (usedKeys.get(u.key) ?? 0) + 1);
onlyB = onlyB.filter((k) => {
  const n = usedKeys.get(k);
  if (!n) return true;
  usedKeys.set(k, n - 1);
  return false;
});

// Third pass: the same flat surface split along other diagonals. Triangles
// left over on each side are grouped by plane, colour and flags; a group
// matches when it covers the same area through the same points.
function surfaces(list) {
  const groups = new Map();
  for (const k of list) {
    const { p, rest } = parse(k);
    const n = cross(p),
      l = Math.hypot(...n);
    if (!l) continue;
    let m = n.map((v) => v / l);

    // A double-sided face has no side: fix the sign of its normal.
    if (rest.endsWith("| 2") && (m.find((v) => Math.abs(v) > 1e-6) ?? 0) < 0)
      m = m.map((v) => -v);
    const d = m.reduce((sum, v, i) => sum + v * p[0][i], 0);
    const key = [...m, d].map((v) => v.toFixed(3)).join(" ") + " " + rest;
    const g = groups.get(key) ?? { keys: [], area: 0, points: new Set() };
    g.keys.push(k);
    g.area += l / 2;
    p.forEach((q) => g.points.add(q.join(" ")));
    groups.set(key, g);
  }
  return groups;
}
const [GA, GB] = [onlyA, onlyB].map(surfaces),
  redrawn = new Set();
let diagonals = 0;
for (const [key, g] of GA) {
  const h = GB.get(key);
  if (
    !h ||
    Math.abs(g.area - h.area) > 1e-6 * Math.max(1, g.area) ||
    g.points.size !== h.points.size ||
    [...g.points].some((q) => !h.points.has(q))
  )
    continue;
  g.keys.forEach((k) => redrawn.add(k));
  h.keys.forEach((k) => redrawn.add(k));
  diagonals += g.keys.length;
}
onlyA = onlyA.filter((k) => !redrawn.has(k));
onlyB = onlyB.filter((k) => !redrawn.has(k));
const total = [...A.values()].reduce((s, n) => s + n, 0);
console.log(
  `uguali ${total - onlyA.length}/${total} (${((100 * (total - onlyA.length)) / total).toFixed(2)}%), di cui ${close} entro 1 mm e ${diagonals} con altre diagonali · solo nell'originale ${onlyA.length} · solo nel nuovo ${onlyB.length}`,
);

// Y up, as the generators and the other tools write it.
const upright = (k) =>
  k
    .split(" | ")
    .map((part, i) => {
      if (i > 2) return part;
      const [x, y, z] = part.split(" ");
      return [x, (-y || 0).toFixed(3), z].join(" ");
    })
    .join(" | ");
for (const [title, list] of [
  ["solo nell'originale", onlyA],
  ["solo nel nuovo", onlyB],
])
  if (list.length) {
    console.log("\n" + title + ":");
    for (const k of list.slice(0, +examples)) console.log("  " + upright(k));
  }
