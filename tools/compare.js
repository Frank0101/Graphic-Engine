// Compares two models triangle by triangle, ignoring file order and vertex
// numbering. A triangle matches when its three points (to the millimetre),
// its colour, its visible side and its double-sided flag are the same.
import { showHelp } from "./cli.js";
import { readFileSync } from "node:fs";
import { Engine } from "../docs/engine/engine.js";

showHelp(`node tools/compare.js ORIGINALE.TXT NUOVO.TXT [esempi]
Confronta geometria, colori e visibilità ignorando ordine e numerazione.
Indica anche le corrispondenze entro 1 mm. Mostra fino a 10 esempi
per modello, oppure il numero richiesto.
Esempio: node tools/compare.js docs/worlds/ARYAN.TXT /tmp/aryan.TXT 5`);

function triangles(file) {
  const text = readFileSync(file, "utf8").trim();
  const lines = text.split("\n");
  const nv = +lines[1].split(",")[0];
  const points = lines
    .slice(2, 2 + nv)
    .map((l) =>
      l.split(",").map((n) => (+n).toFixed(3).replace("-0.000", "0.000")),
    );

  // The engine settles the visible side from the culling flags.
  const { Poligoni, NPoligoni } = Engine(
    text.split(/[\s,]+/).map(Number),
    { video() {}, ChangePal() {} },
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
      f.Culled === 2 ? "2" : "",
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
        if (!pool.has(c)) pool.set(c, []);
        pool.get(c).push(t);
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
const leftB = onlyB.length;
const total = [...A.values()].reduce((s, n) => s + n, 0);
console.log(
  `uguali ${total - onlyA.length}/${total} (${((100 * (total - onlyA.length)) / total).toFixed(2)}%), di cui ${close} entro 1 mm · solo nell'originale ${onlyA.length} · solo nel nuovo ${leftB}`,
);
for (const [title, list] of [
  ["solo nell'originale", onlyA],
  ["solo nel nuovo", onlyB],
])
  if (list.length) {
    console.log("\n" + title + ":");
    for (const k of list.slice(0, +examples)) console.log("  " + k);
  }
