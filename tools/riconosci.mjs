// Run with node tools/riconosci.mjs MODEL.TXT [filtro]
// Recognises the parts of a model built with the primitives of the original
// generator of Vespro and Neravia: prisms and boxes on regular rings, pyramids
// and flat polygons, with tone k of n taken as floor(4k / n). Each part is
// rebuilt from its parameters and printed only if every triangle matches.
import { readFileSync } from "node:fs";

const [file, filter] = process.argv.slice(2);
const lines = readFileSync(file, "utf8").trim().split("\n");
const nv = +lines[1].split(",")[0];
const P = lines.slice(2, 2 + nv).map((l) => {
  const [x, y, z] = l.split(",").map(Number);
  return [x, -y || 0, z];
});
const F = lines.slice(2 + nv).map((l) => l.split(",").map(Number));
const colour = (f) => (f[3] << 16) | (f[4] << 8) | f[5];
const hex = (c) => "0x" + c.toString(16).padStart(6, "0");
const r3 = (n) => +n.toFixed(3) || 0;
const r4 = (n) => +n.toFixed(4) || 0;

// A triangle key in the spirit of confronta.mjs: cyclic order, millimetres.
const key = (pts, c) => {
  const s = pts.map((p) => p.map((n) => Math.round(n * 1000)).join(" "));
  const i = s.indexOf([...s].sort()[0]);
  return [...s.slice(i), ...s.slice(0, i), c].join("|");
};
const near = (a, b) => {
  if (a.length !== b.length) return false;
  const pool = b.map((t) => ({ t, used: false }));
  for (const t of a) {
    const m = pool.find(
      (u) =>
        !u.used &&
        u.t.c === t.c &&
        [0, 1, 2].some((s) =>
          t.p.every((q, i) =>
            q.every((n, k) => Math.abs(n - u.t.p[(i + s) % 3][k]) <= 0.0015),
          ),
        ),
    );
    if (!m) return false;
    m.used = true;
  }
  return true;
};

// Primitives, as in tools/mondi/vespro.js.
const deg = Math.PI / 180;
const ring = (x, z, r, y, n, start = -90 - 180 / n) =>
  Array.from({ length: n }, (_, k) => {
    const a = (start + (k * 360) / n) * deg;
    return [x + r * Math.cos(a), y, z + r * Math.sin(a)];
  });
const tone = (m, k, n) => (Array.isArray(m) ? m[Math.floor((k * 4) / n)] : m);
const lidTone = (m) => (Array.isArray(m) ? m[3] : m);
function fan(c, pts, out) {
  for (let i = 2; i < pts.length; i++)
    out.push({ p: [pts[0], pts[i - 1], pts[i]], c });
}
function solid(b, t, m, lid) {
  const out = [],
    n = b.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    fan(tone(m, i, n), [b[i], b[j], t[j], t[i]], out);
  }
  if (lid) fan(lidTone(m), [...t.slice(1), t[0]], out);
  return out;
}
function cone(b, apex, m) {
  const out = [],
    n = b.length;
  b.forEach((p, i) =>
    out.push({ p: [p, b[(i + 1) % n], apex], c: tone(m, i, n) }),
  );
  return out;
}

// Parts: faces connected through shared vertices.
const parent = Array.from({ length: nv }, (_, i) => i);
const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
for (const f of F) {
  parent[find(f[1])] = find(f[0]);
  parent[find(f[2])] = find(f[0]);
}
const parts = new Map();
F.forEach((f, i) => {
  const r = find(f[0]);
  if (!parts.has(r)) parts.set(r, []);
  parts.get(r).push(i);
});

// Four-tone materials found in the model.
const materials = new Map();
for (const list of parts.values()) {
  const cs = [...new Set(list.map((i) => colour(F[i])))];
  if (cs.length === 4 && list.length >= 10) materials.set(cs.join(), cs);
}
const materialOf = (tris) => {
  const cs = [...new Set(tris.map((t) => t.c))];
  if (cs.length === 1) return [cs[0]];
  for (const m of materials.values())
    if (cs.every((c) => m.includes(c))) return [m];
  return [];
};
const name = (m) =>
  Array.isArray(m) ? "[" + m.map(hex).join(", ") + "]" : hex(m);

function recognise(list) {
  const tris = list.map((i) => ({
    p: F[i].slice(0, 3).map((k) => P[k]),
    c: colour(F[i]),
  }));
  const two = F[list[0]][6] === 2;
  const pts = [...new Set(list.flatMap((i) => F[i].slice(0, 3)))].map(
    (k) => P[k],
  );
  const ys = [...new Set(pts.map((p) => p[1]))].sort((a, b) => a - b);
  const mats = materialOf(tris);
  // Flat polygon in one colour.
  if (mats.length && !Array.isArray(mats[0]) && list.length <= 2) {
    const order =
      list.length === 1
        ? tris[0].p
        : [
            tris[0].p[0],
            tris[0].p[1],
            tris[0].p[2],
            tris[1].p.find((q) => !tris[0].p.includes(q)),
          ];
    for (const o of [order]) {
      const out = [];
      fan(mats[0], o, out);
      if (near(out, tris))
        return `poly(${hex(mats[0])}, ${o.map((q) => "[" + q.map(r4) + "]").join(", ")})`;
    }
  }
  if (ys.length === 2) {
    const [y0, y1] = ys,
      bottom = pts.filter((p) => p[1] === y0),
      top = pts.filter((p) => p[1] === y1);
    if (bottom.length === top.length && bottom.length >= 3) {
      const n = bottom.length,
        c = (q) => [
          q.reduce((s, p) => s + p[0], 0) / n,
          q.reduce((s, p) => s + p[2], 0) / n,
        ],
        [x, z] = c(bottom),
        [xt, zt] = c(top);
      const xs = bottom.map((p) => p[0]),
        zs = bottom.map((p) => p[2]),
        xt0 = Math.min(...top.map((p) => p[0])),
        xt1 = Math.max(...top.map((p) => p[0])),
        zt0 = Math.min(...top.map((p) => p[2])),
        zt1 = Math.max(...top.map((p) => p[2]));
      const r0 = r4(Math.hypot(bottom[0][0] - x, bottom[0][2] - z)),
        r1 = r4(Math.hypot(top[0][0] - xt, top[0][2] - zt));
      for (const m of mats)
        for (const lid of [true, false]) {
          if (n === 4) {
            const x0 = Math.min(...xs),
              x1 = Math.max(...xs),
              z0 = Math.min(...zs),
              z1 = Math.max(...zs);
            const rect = (a0, a1, b0, b1, y) => [
              [a0, y, b0],
              [a1, y, b0],
              [a1, y, b1],
              [a0, y, b1],
            ];
            if (
              near(
                solid(
                  rect(x0, x1, z0, z1, y0),
                  rect(xt0, xt1, zt0, zt1, y1),
                  m,
                  lid,
                ),
                tris,
              )
            )
              return `box(${[x0, x1, z0, z1].map(r4)}, ${[xt0, xt1, zt0, zt1].map(r4)}, ${r4(y0)}, ${r4(y1)}, ${name(m)}, ${lid})${two ? " 2" : ""}`;
          }
          if (
            Math.abs(x - xt) < 0.002 &&
            Math.abs(z - zt) < 0.002 &&
            near(
              solid(ring(x, z, r0, y0, n), ring(x, z, r1, y1, n), m, lid),
              tris,
            )
          )
            return `prism(${r4(x)}, ${r4(z)}, ${n}, ${r0}, ${r1}, ${r4(y0)}, ${r4(y1)}, ${name(m)}, ${lid})${two ? " 2" : ""}`;
        }
    }
  }
  // Pyramid: a ring and an apex above its centre.
  if (ys.length === 2) {
    const [y0, y1] = ys,
      base = pts.filter((p) => p[1] === y0),
      apex = pts.filter((p) => p[1] === y1);
    if (apex.length === 1 && base.length === list.length) {
      const n = base.length,
        [ax, , az] = apex[0],
        r = r4(
          base.reduce((s, p) => s + Math.hypot(p[0] - ax, p[2] - az), 0) / n,
        );
      for (const m of mats)
        if (near(cone(ring(ax, az, r, y0, n), apex[0], m), tris))
          return `pyramid(${r4(ax)}, ${r4(az)}, ${n}, ${r}, ${r4(y0)}, ${r4(y1)}, ${name(m)})${two ? " 2" : ""}`;
    }
  }
  return null;
}

let done = 0,
  total = 0;
for (const list of parts.values()) {
  total += list.length;
  const r = recognise(list);
  if (r) done += list.length;
  const line = `#${list[0]} ${list.length}t ${r ?? "?"}`;
  if (!filter || line.includes(filter)) console.log(line);
}
console.error(`riconosciuti ${done}/${total} triangoli`);
