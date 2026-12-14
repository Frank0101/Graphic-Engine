// Run with node tools/mondi/nuraxi.js [output.TXT]. Coordinates in metres,
// Y up, the ground at y = -6. Rebuilt from NURAXI.TXT: the original script,
// written in Python, is lost. Its triangles are drawn one by one, as it did.
import { createModel } from "../modello.js";
import {
  montagne,
  stelle,
  suolo,
  sentiero,
  capanne,
  rovine,
  menhir as cromlech,
  braciereRotto,
  passaggio,
  pietreFitte,
  fiamme,
  scintille,
  erba,
} from "./dati/nuraxi.js";

const model = createModel({ decimals: 3 });
const { poly, disk, doubleSided, save } = model;

// ── Shapes ──────────────────────────────────────────────────────────
const deg = Math.PI / 180;
const tri = (col, a, b, c) => poly(col, a, b, c);
// Quad from the corners a, b at the bottom and c, d at the top, fanned from a.
const quad = (col, a, b, c, d) => poly(col, a, b, d, c);
// Painted light. A material has four tones, from the front around to the
// left. Face k of a ring of n takes tone floor(4k / n); lids take the last.
const toneOf = (material, k, n) =>
  Array.isArray(material) ? material[Math.floor((k * 4) / n)] : material;
const lidOf = (material) => (Array.isArray(material) ? material[3] : material);
// Regular n-gon around (x, z). The first edge faces -Z.
function regular(x, z, r, y, n) {
  return Array.from({ length: n }, (_, k) => {
    const a = (-90 - 180 / n + (k * 360) / n) * deg;
    return [x + r * Math.cos(a), y, z + r * Math.sin(a)];
  });
}
// Ring of n points starting at a0 degrees.
const around = (x, z, r, y, n, a0) =>
  Array.from({ length: n }, (_, k) => {
    const a = (a0 + (360 * k) / n) * deg;
    return [x + r * Math.cos(a), y, z + r * Math.sin(a)];
  });
// Rectangle with the same ordering as regular(…, 4).
const rect = (x0, x1, z0, z1, y) => [
  [x0, y, z0],
  [x1, y, z0],
  [x1, y, z1],
  [x0, y, z1],
];
// Walls between two rings, then the top fanned from its second point.
function solid(bottom, top, material, lid = true) {
  const n = bottom.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    poly(toneOf(material, i, n), bottom[i], bottom[j], top[j], top[i]);
  }
  if (lid) poly(lidOf(material), ...top.slice(1), top[0]);
}

// The points of a convex polygon in the order that shows it to an eye at
// T: the engine sees a face from the side its right-hand normal points away.
function toward(T, points) {
  const [a, b, c] = points,
    u = b.map((v, k) => v - a[k]),
    v = c.map((w, k) => w - a[k]),
    n = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ];
  return n.reduce((s, m, k) => s + m * (T[k] - a[k]), 0) < 0
    ? points
    : [...points].reverse();
}

// ── Colours ─────────────────────────────────────────────────────────
// Each cell, stone or block a little lighter than its base tone.
const shade = (base, d) => base + d * 0x010101;
// Lighter or darker on every channel, within 0 and 255.
const lit = (col, d) =>
  [16, 8, 0].reduce(
    (c, s) => c | (Math.max(0, Math.min(255, ((col >> s) & 255) + d)) << s),
    0,
  );
const rock = [0x766055, 0x443840, 0x302c39, 0x56434a];

// ── Chance ──────────────────────────────────────────────────────────
// The irregular details come from a seeded generator. Every element draws
// from a sequence of its own, named after it, so that changing one of them
// leaves the stones of the others as they were.
let seed = 0;
function chance(name) {
  seed = 2003;
  for (const c of name) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
}
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (a, b) => a + (b - a) * random();
// Shades spread evenly over their range, as in the original.
const roll = (base, range) => shade(base, Math.floor(random() * (range + 1)));

// ── Sky ─────────────────────────────────────────────────────────────
// A closed box in bands of 12 m. Each wall keeps the diagonal it was drawn with.
const sky = [
  0xeda85c, 0xffd986, 0xffdb87, 0xffc778, 0xf9a55f, 0xe47d47, 0xba5840,
  0x90403c, 0x713339, 0x552739, 0x3d2136, 0x281b32, 0x15162b, 0x10182b,
  0x10182b,
];
const [W, E, S, N] = [-142, 142, -64, 202];
sky.forEach((col, i) => {
  const a = -28 + 12 * i,
    b = a + 12;
  tri(col, [E, a, S], [W, a, S], [E, b, S]);
  tri(col, [W, b, S], [E, b, S], [W, a, S]);
  tri(col, [W, a, S], [W, a, N], [W, b, N]);
  tri(col, [W, b, N], [W, b, S], [W, a, S]);
  tri(col, [W, a, N], [E, a, N], [E, b, N]);
  tri(col, [E, b, N], [W, b, N], [W, a, N]);
  tri(col, [E, a, N], [E, a, S], [E, b, N]);
  tri(col, [E, b, S], [E, b, N], [E, a, S]);
});
tri(0x10182b, [W, 152, S], [W, 152, N], [E, 152, N]);
tri(0x10182b, [E, 152, N], [E, 152, S], [W, 152, S]);

// The sun, setting behind the hills, and the first stars.
for (const [r, z, col] of [
  [23.76, 200, 0xed8955],
  [22.44, 199, 0xffbd59],
  [21.12, 198, 0xffed9c],
  [19.14, 197, 0x612e43],
  [18.48, 196, 0x231c32],
])
  disk(-88, 88, z, r, col, 60);
for (const [x, y, w, h] of stelle)
  poly(
    0xffdb95,
    [x, y, 194],
    [x + w, y, 194],
    [x + w, y + h, 194],
    [x, y + h, 194],
  );

// ── Mountains ───────────────────────────────────────────────────────
// Three rows on each side, from the farthest. A ridge is 48 m wide.
const rows = [
  [0x813e4d, 0x914e5d],
  [0x472b3f, 0x573b4f],
  [0x232031, 0x333041],
];
montagne.forEach(([plane, offset, h], n) => {
  const side = Math.floor(n / 57),
    [a, b] = rows[Math.floor((n % 57) / 19)],
    u = (side % 2 ? -85 : -154) + 14 * (n % 19);
  const at = (v, y) => (side % 2 ? [plane, y, v] : [v, y, plane]);
  const [l, m, r] = [u, u + 24, u + 48].map((v) => at(v, -8)),
    peak = at(u + 24 + offset, h);
  // The far sides are drawn the other way round.
  if (side < 2) {
    tri(a, l, m, peak);
    tri(b, m, r, peak);
  } else {
    tri(a, m, l, peak);
    tri(b, r, m, peak);
  }
});

// ── Ground ──────────────────────────────────────────────────────────
tri(0x403338, [W, -6.1, S], [E, -6.1, S], [E, -6.1, N]);
tri(0x403338, [E, -6.1, N], [W, -6.1, N], [W, -6.1, S]);

// Fields in cells of 8 m and the path to the nuraghe.
for (let j = 0; j < 25; j++)
  for (let i = 0; i < 22; i++) {
    const x = -88 + 8 * i,
      z = -35 + 8 * j,
      col = shade(
        i === 10 || i === 11 ? 0x503d38 : 0x403534,
        +suolo[22 * j + i],
      );
    tri(col, [x, -6, z], [x + 8, -6, z], [x + 8, -6, z + 8]);
    tri(col, [x + 8, -6, z + 8], [x, -6, z + 8], [x, -6, z]);
  }
for (const [x, z, w, d, slant, s, t = s] of sentiero) {
  tri(
    shade(0x5d4640, s),
    [x, -5.96, z],
    [x + w, -5.96, z],
    [x + w - slant, -5.96, z + d],
  );
  tri(
    shade(0x5d4640, t),
    [x + w - slant, -5.96, z + d],
    [x - slant, -5.96, z + d],
    [x, -5.96, z],
  );
}

// ── Nuraghe ─────────────────────────────────────────────────────────
// Dry stone, as the real ones: courses of huge blocks at the bottom, lower
// and smaller towards the top. Every course is cut into stones of random
// width, their joints falling anywhere. A stone is a rough pillow standing
// out of the wall: its face set in from the edges by chance, now and then
// broken at a corner, and bevels running down to the wall around it.

// Courses from y0 to y1, h0 high at the bottom and h1 at the top, shrinking
// evenly. Each course is [bottom, top].
function coursesOf(y0, y1, h0, h1) {
  const n = Math.max(1, Math.round((2 * (y1 - y0)) / (h0 + h1))),
    q = (h1 / h0) ** (1 / Math.max(1, n - 1)),
    raw = Array.from({ length: n }, (_, c) => h0 * q ** c),
    k = (y1 - y0) / raw.reduce((s, h) => s + h, 0);
  let y = y0;
  return raw.map((h) => [y, (y += h * k)]);
}
// The same over several stretches, so that a course ends at every break.
function stack(breaks, h0, h1) {
  const [y0, y1] = [breaks[0], breaks.at(-1)],
    h = (y) => h0 + ((h1 - h0) * (y - y0)) / (y1 - y0);
  return breaks
    .slice(1)
    .flatMap((b, i) => coursesOf(breaks[i], b, h(breaks[i]), h(b)));
}
// Joints along a course from s to e, about w apart, give or take 25%, each
// leaning by chance: [u at the bottom, u at the top]. The ends stay upright.
function joints(s, e, w) {
  const n = Math.max(1, Math.round(Math.abs(e - s) / w)),
    step = (e - s) / n;
  return Array.from({ length: n + 1 }, (_, k) => {
    if (k === 0 || k === n) return [s + step * k, s + step * k];
    const u = s + step * (k + between(-0.25, 0.25)),
      lean = step * between(-0.15, 0.15);
    return [u - lean, u + lean];
  });
}
// Noise between -1 and 1 that depends only on a name, whatever was drawn
// before: a point shared by two stones gets the same value for both.
function noise(name) {
  let h = 2166136261;
  for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (((h ^ (h >>> 16)) >>> 0) / 4294967296) * 2 - 1;
}
// Corners of a stone from the bottom at s, along the bottom first (A) or
// up first, whichever faces outwards: [end, top] of each.
const order = (A) =>
  A
    ? [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ]
    : [
        [0, 0],
        [0, 1],
        [1, 1],
        [1, 0],
      ];
// A stone flush with the wall, its bottom low and its top high, each from
// the start of the stone to its end: stitched from one end to the other,
// whatever the waves of its edges. A tells which side faces outwards.
function flatStone(at, low, high, A, tone) {
  const place = (chain) => {
    const [a, b] = [chain[0][0], chain.at(-1)[0]];
    return chain.map(([u]) => (u - a) / (b - a || 1));
  };
  const [pl, ph] = [place(low), place(high)],
    [l, h] = [low, high].map((chain) => chain.map(([u, y]) => at(u, y))),
    face = (p, q, r) => (A ? tri(tone, p, q, r) : tri(tone, p, r, q));
  let i = 0,
    j = 0;
  while (i + 1 < l.length || j + 1 < h.length)
    if (j + 1 >= h.length || (i + 1 < l.length && pl[i + 1] <= ph[j + 1]))
      face(l[i], l[++i], h[j]);
    else face(l[i], h[j + 1], h[j++]);
}
// A rough stone. ring holds the points of its edge in (u, y), corners the
// places of its four corners there; the points between are corners of the
// stones around it. Its face, set in from the corners and now and then
// broken at one, rises to a boss on the bigger stones; bevels run down to
// the edge. Facets and bevels are shaded by their place around it, lighter
// on top.
function stone(at, ring, corners, A, tone, { depth, tilt = 0 }) {
  const base = ring.map(([u, y]) => at(u, y));
  const places = order(A),
    corner = (i, j) =>
      ring[corners[places.findIndex(([a, b]) => a === i && b === j)]],
    shades = [-19, -9, 20, 8];
  const face = places.map(([i, j]) => {
    const p = corner(i, j),
      across = corner(1 - i, j),
      over = corner(i, 1 - j),
      fu = between(0.04, 0.17),
      fy = between(0.05, 0.2);
    return [0, 1].map(
      (k) => p[k] + (across[k] - p[k]) * fu + (over[k] - p[k]) * fy,
    );
  });
  // Points of the face: [u, y, corner below, bevel shade].
  const points = [];
  face.forEach((p, i) => {
    const prev = face[(i + 3) % 4],
      next = face[(i + 1) % 4],
      cut = (q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    if (random() < 0.38) {
      const t = between(0.12, 0.35);
      points.push([
        ...cut(prev, t),
        i,
        Math.round((shades[(i + 3) % 4] + shades[i]) / 2),
      ]);
      points.push([...cut(next, t), i, shades[i]]);
    } else points.push([...p, i, shades[i]]);
  });
  const lift = (u, y, t) =>
    at(u, y + (t * tilt) / Math.hypot(1, tilt), t / Math.hypot(1, tilt));
  const out = points.map(([u, y]) => lift(u, y, between(...depth)));
  const m = points.length,
    h = Math.abs(corner(0, 1)[1] - corner(0, 0)[1]),
    rough = h > 1.3,
    boss = lift(
      points.reduce((s, p) => s + p[0], 0) / m,
      points.reduce((s, p) => s + p[1], 0) / m + h * between(-0.1, 0.1),
      depth[1] * between(1.05, 1.4),
    );
  if (!rough) poly(tone, ...out);
  points.forEach(([, , b, d], k) => {
    const n = (k + 1) % m,
      c = points[n][2];
    if (rough) tri(lit(tone, Math.round(d * 0.45)), boss, out[k], out[n]);
    if (b === c) return tri(lit(tone, d), base[corners[b]], out[n], out[k]);
    const edge = [];
    for (let i = corners[b]; ; i = (i + 1) % base.length) {
      edge.push(base[i]);
      if (i === corners[c]) break;
    }
    poly(lit(tone, d), out[k], ...edge, out[n]);
  });
}
// A face of dry stone: courses one over the other on the surface
// at(u, y, out), u running along the face, in degrees round a tower and in
// metres along a wall. course(c, y0, y1) lays out a course as spans
// {s, e, kind, A, w}: kind "stones" cut into stones about w wide, "one"
// for a single stone and "dark" for an opening. look(u, y) gives the tone
// of a stone and whether it stays flush; neighbours nobody sees share one
// flush face, up to merge in u. Every edge of a stone carries the corners
// of the stones around it, so that the face closes without cracks, and the
// lines between courses wave, but not at the heights in fixed.
function masonry({
  name,
  at,
  courses,
  period = 0,
  fixed = [],
  course,
  look,
  depth,
  tilt,
  merge = Infinity,
}) {
  const key = (u) => (period ? ((u % period) + period) % period : u).toFixed(4);
  const ys = [...courses.map(([y0]) => y0), courses.at(-1)[1]],
    lines = ys.map(() => new Map()),
    sides = new Map();
  const wave = (b) =>
    b === 0 ||
    b === courses.length ||
    fixed.some((y) => Math.abs(y - ys[b]) < 1e-6)
      ? 0
      : 0.16 *
        Math.min(
          courses[b - 1][1] - courses[b - 1][0],
          courses[b][1] - courses[b][0],
        );
  const onLine = (b, u) => [
    u,
    ys[b] + wave(b) * noise(`${name} ${b} ${key(u)}`),
  ];
  const mark = (b, u) => lines[b].set(key(u), u);
  // Copy of u strictly between a and b, if any.
  const inside = (u, a, b) => {
    const lo = Math.min(a, b),
      hi = Math.max(a, b),
      v = period ? lo + ((((u - lo) % period) + period) % period) : u;
    return v > lo + 1e-6 && v < hi - 1e-6 ? v : null;
  };
  const along = (b, a, c) =>
    [...lines[b].values()]
      .map((u) => inside(u, a, c))
      .filter((v) => v !== null)
      .sort((p, q) => (p - q) * Math.sign(c - a))
      .map((v) => onLine(b, v));
  const lerp = (p, q, t) => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t,
  ];
  // Lay out every course first: the stones need the corners of the courses
  // above and below them.
  const rows = courses.map(([y0, y1], c) => {
    chance(`${name} course ${c}`);
    return course(c, y0, y1).map(({ s, e, kind = "stones", A = true, w }) => {
      const cuts =
        kind === "stones"
          ? joints(s, e, w)
          : [
              [s, s],
              [e, e],
            ];
      for (const [b, t] of cuts) {
        mark(c, b);
        mark(c + 1, t);
      }
      const joint = (k) => {
          const [ub, ut] = cuts[k],
            id = `${c} ${key(ub)} ${key(ut)}`;
          if (!sides.has(id)) sides.set(id, []);
          return { id, ub, ut };
        },
        cells = [];
      for (let k = 0; k + 1 < cuts.length; k++) {
        const ym = (y0 + y1) / 2,
          seen =
            kind === "dark"
              ? { tone: 0x0d1214, flat: true }
              : look((cuts[k][0] + cuts[k + 1][1]) / 2, ym),
          { tone, flat } = seen;
        let k1 = k + 1;
        if (flat && kind === "stones")
          while (
            k1 + 1 < cuts.length &&
            Math.abs(cuts[k1 + 1][0] - cuts[k][0]) <= merge &&
            look((cuts[k1][0] + cuts[k1 + 1][1]) / 2, ym).flat
          )
            k1++;
        const cell = { L: joint(k), R: joint(k1), tone, flat };
        // Now and then a stone falls short of the course and two small
        // wedge stones fill the gap over it.
        if (!flat && kind === "stones" && y1 - y0 > 0.7 && random() < 0.12) {
          cell.wedge = {
            t: between(0.55, 0.78),
            f: between(0.3, 0.7),
            g: between(0.3, 0.7),
          };
          const top = cell.L.ut + (cell.R.ut - cell.L.ut) * cell.wedge.g;
          cell.wedge.top = top;
          mark(c + 1, top);
          sides.get(cell.L.id).push(cell.wedge.t);
          sides.get(cell.R.id).push(cell.wedge.t);
        }
        cells.push(cell);
        k = k1 - 1;
      }
      return { A, cells, kind };
    });
  });
  // Then draw them.
  rows.forEach((spans, c) => {
    const y = (courses[c][0] + courses[c][1]) / 2,
      opts = { depth, tilt: tilt(y) };
    const side = ({ id, ub, ut }) => {
      const b = onLine(c, ub),
        t = onLine(c + 1, ut);
      return { at: (s) => lerp(b, t, s), extras: sides.get(id) };
    };
    for (const { A, cells, kind } of spans)
      for (const { L, R, tone, flat, wedge } of cells) {
        const l = side(L),
          r = side(R);
        // A piece between two joints, each taken from t0 to t1, its bottom
        // and top on the lines between courses or given.
        const piece = (pl, pr, bottom, top, shade) => {
          const sb = pl.at(pl.t0),
            eb = pr.at(pr.t0),
            et = pr.at(pr.t1),
            st = pl.at(pl.t1),
            up = (j) =>
              j.extras
                .filter((t) => t > j.t0 + 1e-9 && t < j.t1 - 1e-9)
                .sort((p, q) => p - q)
                .map(j.at);
          const low = bottom ?? along(c, sb[0], eb[0]),
            high = top ?? along(c + 1, et[0], st[0]);
          if (flat)
            return flatStone(
              at,
              [sb, ...low, eb],
              [st, ...[...high].reverse(), et],
              A,
              shade,
            );
          const parts = [
            [sb],
            low,
            [eb],
            up(pr),
            [et],
            high,
            [st],
            up(pl).reverse(),
          ];
          let ring = parts.flat(),
            corners = [0, 2, 4, 6].map((p) => parts.slice(0, p).flat().length);
          if (!A) {
            const n = ring.length;
            ring = [ring[0], ...ring.slice(1).reverse()];
            corners = [0, n - corners[3], n - corners[2], n - corners[1]];
          }
          stone(at, ring, corners, A, shade, opts);
        };
        if (!wedge) {
          piece(
            { ...l, t0: 0, t1: 1 },
            { ...r, t0: 0, t1: 1 },
            null,
            null,
            tone,
          );
          continue;
        }
        const { t, f, top } = wedge,
          mb = lerp(l.at(t), r.at(t), f),
          mt = onLine(c + 1, top),
          w = { at: (s) => lerp(mb, mt, s), extras: [], t0: 0, t1: 1 };
        piece({ ...l, t0: 0, t1: t }, { ...r, t0: 0, t1: t }, null, [mb], tone);
        piece({ ...l, t0: t, t1: 1 }, w, [], null, lit(tone, 6));
        piece(w, { ...r, t0: t, t1: 1 }, [], null, lit(tone, -5));
      }
  });
}

// Round tower battered up to top, its radius shrinking to 59.5%, every
// tower lit from the same side. raised(y, a) tells where the stones stand
// out; where nobody sees them they stay flush. The main tower opens towards
// the gate under a lintel, with a small relieving window above it.
const towerCourses = (top) => coursesOf(-6, top, 2.6, 1.05);
// Radius of a tower at height y: nearly upright at the foot, leaning in
// more and more towards the top like the tholos inside, down to 59.5%.
const towerRadius = (r0, top) => (y) =>
  r0 * (1 - 0.405 * ((y + 6) / (top + 6)) ** 1.7);
function tower({ x, z, r0, top, n, raised, door }) {
  const light = (a) => Math.round(21 * Math.cos((a - 192) * deg));
  const R = towerRadius(r0, top),
    tilt = (y) => (0.405 * 1.7 * r0 * ((y + 6) / (top + 6)) ** 0.7) / (top + 6);
  const at = (a, y, out = 0) => [
    x + (R(y) + out) * Math.cos(a * deg),
    y,
    z + (R(y) + out) * Math.sin(a * deg),
  ];
  const half = (y, w) => Math.asin(w / R(y)) / deg;
  const courses = towerCourses(top),
    last = door && courses.findIndex(([, y1]) => y1 >= door.top);
  masonry({
    name: `tower ${x} ${z}`,
    at,
    courses,
    period: 360,
    // The lines over the door and over the lintel stay level.
    fixed: door ? [courses[last][1], courses[last + 1][1]] : [],
    course: (c, y0, y1) => {
      const ym = (y0 + y1) / 2,
        w = ((y1 - y0) * between(1.8, 2.4)) / (R(ym) * deg);
      if (door && c <= last) {
        const d = half(ym, door.half);
        return [{ s: door.a + d, e: door.a + 360 - d, w }];
      }
      if (door && c <= last + 2) {
        // The lintel, a single huge stone, and the window over it.
        const d = half(ym, c === last + 1 ? door.half + 1.8 : 0.55);
        return [
          { s: door.a + d, e: door.a + 360 - d, w },
          {
            s: door.a - d,
            e: door.a + d,
            kind: c === last + 1 ? "one" : "dark",
          },
        ];
      }
      const a0 = between(0, 360);
      return [{ s: a0, e: a0 + 360, w }];
    },
    look: (a, y) => ({
      tone: lit(roll(0x344548, 31), light(a)),
      flat: !raised(y, a),
    }),
    depth: [0.06, 0.38],
    tilt,
    merge: 15,
  });
  // Crown: corbels, a walkway 2 m wide and a parapet.
  chance(`tower ${x} ${z} crown`);
  const rt = R(top);
  const rim = (a, y, r) => [
    x + r * Math.cos(a * deg),
    y,
    z + r * Math.sin(a * deg),
  ];
  for (let k = 0; k < n; k++) {
    const a0 = (180 / n) * (2 * k + 1),
      a1 = a0 + 360 / n,
      am = (a0 + a1) / 2,
      w = (0.54 * 180) / n;
    quad(
      lit(roll(0x0f1e20, 21), light(am)),
      rim(a0, top, rt),
      rim(a1, top, rt),
      rim(a0, top, rt + 2),
      rim(a1, top, rt + 2),
    );
    quad(
      lit(roll(0x566567, 21), light(am)),
      rim(a0, top, rt + 2),
      rim(a1, top, rt + 2),
      rim(a0, top + 0.85, rt + 2),
      rim(a1, top + 0.85, rt + 2),
    );
    quad(
      lit(roll(0x303f41, 23), light(am)),
      rim(a0, top + 0.85, rt + 2),
      rim(a1, top + 0.85, rt + 2),
      rim(a0, top + 2, rt + 1.85),
      rim(a1, top + 2, rt + 1.85),
    );
    quad(
      lit(roll(0x6e7d7f, 21), light(am)),
      rim(a0, top + 2, rt + 1.85),
      rim(a1, top + 2, rt + 1.85),
      rim(a0, top + 2, rt + 1),
      rim(a1, top + 2, rt + 1),
    );
    const c0 = rim(am - w, top - 1.55, rt + 0.24),
      c1 = rim(am + w, top - 1.55, rt + 0.24),
      d0 = rim(am - w, top, rt + 1.94),
      d1 = rim(am + w, top, rt + 1.94);
    poly(0x354446, c0, c1, d1, d0);
    doubleSided(() => {
      tri(0x293639, c0, d0, rim(am - w, top, rt - 0.1));
      tri(0x293639, c1, d1, rim(am + w, top, rt - 0.1));
      tri(0x202427, rim(a0, top, rt), rim(a1, top, rt), [x, top, z]);
    });
  }
}

// The main tower, with walls 8 m thick around a chamber roofed by a tholos:
// a false dome of courses each standing out over the one below, closing at
// the top. The fire on the floor lights the lowest courses.
const keep = { x: 0, z: 110, r0: 16, top: 34, inner: 12, dome: 24 },
  entrance = { a: 270, half: 2.5 };
entrance.top = towerCourses(keep.top).find(([, y1]) => y1 >= 2.3)[1];
// Below the top of the door, safe from rounding.
const underDoor = (y) => y < entrance.top - 1e-6;
// Seen from the passage and above the curtain walls, the stones stand out.
tower({
  ...keep,
  n: 20,
  raised: (y) => y < 4.5 || y > 11,
  door: entrance,
});
for (const s of [-1, 1]) {
  // Hidden only inside the curtain walls and the courtyard, below their top.
  const seen = (x, z, top, wallTop) => (y, a) => {
    const R = towerRadius(14, top),
      u = x + R(y) * Math.cos(a * deg),
      v = z + R(y) * Math.sin(a * deg);
    return y > wallTop || Math.abs(u) > 28 || v < 85 || v > 136;
  };
  tower({
    x: s * 21,
    z: 89,
    r0: 14,
    top: 16,
    n: 16,
    raised: seen(s * 21, 89, 16, 11.4),
  });
  tower({
    x: s * 21,
    z: 125,
    r0: 14,
    top: 18,
    n: 16,
    raised: seen(s * 21, 125, 18, 10.8),
  });
}
{
  const { x, z, inner, dome } = keep,
    centre = [x, -2, z],
    courses = stack([-6, entrance.top, dome], 1.5, 0.45),
    r = (y) => inner * Math.max(0, 1 - ((y + 6) / (dome + 6)) ** 2.3) ** 0.5;
  const at = (rr) => (a, y) => [
    x + rr * Math.cos(a * deg),
    y,
    z + rr * Math.sin(a * deg),
  ];
  // Lay out every course first: each ledge runs from the joints of its
  // course to those of the course above, so that nothing cracks open.
  const rows = courses.map(([y0, y1], c) => {
    chance(`tholos course ${c}`);
    const r0 = r(y0),
      glow = Math.round(52 * (1 - (y0 + 6) / (dome + 6)) ** 1.6),
      w = ((y1 - y0) * between(1.4, 1.9)) / (Math.max(r0, 1) * deg),
      // Over the door a single lintel, round the opening below it.
      lintel = Math.abs(y0 - entrance.top) < 1e-6,
      // The door keeps its width as the courses close in.
      gap = Math.asin((entrance.half + (lintel ? 1.4 : 0)) / r0) / deg,
      a0 = underDoor(y0) || lintel ? entrance.a + gap : between(0, 360),
      e = (underDoor(y0) || lintel ? entrance.a - gap : a0) + 360,
      cuts = [
        ...joints(a0, e, w),
        ...(lintel ? [[e + 2 * gap, e + 2 * gap]] : []),
      ];
    return {
      y0,
      y1,
      r0,
      cuts,
      tones: cuts.slice(1).map(() => lit(roll(0x26302f, 22), glow)),
    };
  });
  rows.forEach(({ y0, y1, r0, cuts, tones }, c) => {
    for (let k = 0; k + 1 < cuts.length; k++) {
      const [[s0, s1], [e0, e1]] = [cuts[k], cuts[k + 1]];
      poly(
        tones[k],
        ...toward(centre, [
          at(r0)(s0, y0),
          at(r0)(e0, y0),
          at(r0)(e1, y1),
          at(r0)(s1, y1),
        ]),
      );
    }
    const next = rows[c + 1];
    if (!next) return;
    // The ledge: a strip from the top of this course, round its ring, to
    // the foot of the next one, inside it.
    const outer = cuts.map(([, t]) => t),
      [o0, o1] = [outer[0], outer.at(-1)],
      inner = next.cuts
        .map(([b]) => o0 + ((((b - o0) % 360) + 360) % 360))
        .filter((a) => a > o0 + 1e-6 && a < o1 - 1e-6)
        .sort((p, q) => p - q),
      // A closed ring wraps round onto the joints of the next course; round
      // the door the ledge ends on the jambs of the course above.
      ring =
        o1 - o0 > 359.999 && inner.length
          ? [inner.at(-1) - 360, ...inner, inner[0] + 360]
          : underDoor(next.y0)
            ? [
                next.cuts[0][0],
                ...inner.filter(
                  (a) => a > next.cuts[0][0] && a < next.cuts.at(-1)[0],
                ),
                next.cuts.at(-1)[0],
              ]
            : [o0, ...inner, o1];
    let i = 0,
      j = 0;
    const under = (a, b, q) =>
      poly(
        lit(tones[Math.min(i, tones.length - 1)], -12),
        ...toward([x, -6, z], [a, b, q]),
      );
    while (i + 1 < outer.length || j + 1 < ring.length) {
      const takeOuter =
        j + 1 >= ring.length ||
        (i + 1 < outer.length && outer[i + 1] <= ring[j + 1]);
      if (takeOuter) {
        under(
          at(r0)(outer[i], y1),
          at(r0)(outer[i + 1], y1),
          at(next.r0)(ring[j], y1),
        );
        i++;
      } else {
        under(
          at(r0)(outer[i], y1),
          at(next.r0)(ring[j + 1], y1),
          at(next.r0)(ring[j], y1),
        );
        j++;
      }
    }
  });
  // The capstone, and the corridor through the wall under huge slabs.
  poly(
    0x161c1c,
    ...toward(
      centre,
      around(x, z, Math.max(0.35, r(courses.at(-1)[1])), dome, 9, 0),
    ),
  );
  // The corridor: a box of slabs from just outside the tower to just
  // inside the chamber, under the inner lintel; where it runs into the
  // stones it covers the edges of the door.
  const R = towerRadius(keep.r0, keep.top),
    w = entrance.half,
    y1 = entrance.top,
    zo = z - R(-6) - 0.3,
    zl = z - r(y1) * Math.cos(Math.asin((w + 1.4) / r(y1))) + 0.3,
    steps = 5,
    slab = (zl - zo) / steps;
  chance("corridor");
  // Under the inner lintel, as wide as it, a slab covers where its straight
  // edge leaves the round of the ledges.
  poly(
    roll(0x222a2a, 14),
    ...toward(centre, [
      [-w - 1.5, y1 - 0.01, z - r(y1) - 0.2],
      [w + 1.5, y1 - 0.01, z - r(y1) - 0.2],
      [w + 1.5, y1 - 0.01, zl],
      [-w - 1.5, y1 - 0.01, zl],
    ]),
  );
  for (let k = 0; k < steps; k++) {
    const za = zo + slab * k,
      zb = za + slab,
      mid = [x, -2, (za + zb) / 2];
    for (const s of [-1, 1])
      poly(
        roll(0x2c3433, 18),
        ...toward(mid, [
          [s * w, -6, za],
          [s * w, -6, zb],
          [s * w, y1, zb],
          [s * w, y1, za],
        ]),
      );
    poly(
      roll(0x222a2a, 14),
      ...toward(mid, [
        [-w, y1, za],
        [w, y1, za],
        [w, y1, zb],
        [-w, y1, zb],
      ]),
    );
  }
}

// Curtain walls. A face lies along x or z with its outside towards outward;
// battered faces lean inwards by lean metres per metre. spans(y0, y1) gives
// the stretches of each course as [s, e], built from s, and the slits.
// Inner faces are flush and darker.
function wall({ along, fixed, outward, lean = 0, breaks, spans, inner }) {
  const [tone, range] = inner ? [0x243437, 20] : [0x2d3d40, 21];
  const at = (u, y, out = 0) => {
    const w = fixed + outward * (out - lean * (y + 6));
    return along === "x" ? [u, y, w] : [w, y, u];
  };
  const facing = (s, e) =>
    (along === "x" ? -1 : 1) * Math.sign(e - s) * outward > 0;
  masonry({
    name: `wall ${along} ${fixed}`,
    at,
    courses: stack(breaks, 2.5, 1.05),
    // The gate and the slits keep their lines level.
    fixed: breaks,
    course: (c, y0, y1) =>
      spans(y0, y1).map(([s, e, slit]) => ({
        s,
        e,
        kind: slit ? "dark" : "stones",
        A: facing(s, e),
        w: (y1 - y0) * between(1.8, 2.4),
      })),
    look: () => ({ tone: roll(tone, range), flat: inner }),
    depth: [0.08, 0.36],
    tilt: () => lean,
  });
}
// Front wall round the gate, with three arrow slits on each side between
// 6.7 and 8.7 m.
const front = (slitted) => (y0, y1) => {
  if (y1 <= 1.938)
    return [
      [-3, -21],
      [3, 21],
    ];
  if (!slitted || y0 < 6.7 || y1 > 8.7) return [[-21, 21]];
  const cuts = [
    -21,
    ...[-15, -11, -7, 7, 11, 15].flatMap((x) => [x - 0.34, x + 0.34]),
    21,
  ];
  return cuts.slice(1).map((u, k) => [cuts[k], u, k % 2 === 1]);
};
const frontBreaks = [-6, 1.938, 6.7, 8.7, 11.464];
wall({
  along: "x",
  fixed: 85,
  outward: -1,
  breaks: frontBreaks,
  spans: front(true),
});
wall({
  along: "x",
  fixed: 92.6,
  outward: 1,
  breaks: frontBreaks,
  spans: front(false),
  inner: true,
});
quad(
  0x47575a,
  [-21, 11.464, 85],
  [21, 11.464, 85],
  [-21, 11.464, 92.6],
  [21, 11.464, 92.6],
);
// The passage through the gate into the main tower, kept from the original.
for (const [a, b, c, col] of passaggio.facce)
  tri(col, passaggio.punti[a], passaggio.punti[b], passaggio.punti[c]);
poly(
  0x29393c,
  [-5, 1.938, 82.8],
  [-5, 1.938, 85.2],
  [5, 1.938, 85.2],
  [5, 1.938, 82.8],
);
// Jambs and lintel of the gate, the first half of every face roughly shaded,
// and a lamp above.
const rough = (col, a, b, c, d) => {
  tri(lit(col, Math.round(between(-10, 10))), a, b, c);
  tri(col, c, d, a);
};
for (const [x0, x1, y0, y1, z0, z1] of [
  [-4.36, -3, -6, 1.938, 83, 85],
  [3, 4.36, -6, 1.938, 83, 85],
  [-5, 5, 1.938, 3.282, 82.8, 85.2],
]) {
  chance(`gate ${x0} ${y0}`);
  const tones = [0x56686c, 0x2e4044, 0x1e3034, 0x3c4e52],
    b = rect(x0, x1, z0, z1, y0),
    t = rect(x0, x1, z0, z1, y1);
  for (let i = 0; i < 4; i++)
    rough(tones[i], b[i], b[(i + 1) % 4], t[(i + 1) % 4], t[i]);
  rough(tones[3], t[1], t[2], t[3], t[0]);
}
poly(
  0xc4d6da,
  [-0.16, 2.274, 82.76],
  [0.16, 2.274, 82.76],
  [0.16, 2.946, 82.76],
  [-0.16, 2.946, 82.76],
);
// Side and back walls, their outer faces battered.
for (const s of [-1, 1]) {
  const spans = () => [[89, 125]];
  wall({
    along: "z",
    fixed: s * 28,
    outward: s,
    lean: 0.26,
    breaks: [-6, 10.8],
    spans,
  });
  wall({
    along: "z",
    fixed: s * 18,
    outward: -s,
    breaks: [-6, 10.8],
    spans,
    inner: true,
  });
  const o = s * (28 - 0.26 * 16.8),
    top = [
      [o, 10.8, 89],
      [s * 18, 10.8, 89],
      [s * 18, 10.8, 125],
      [o, 10.8, 125],
    ];
  poly(0x4f5f62, top[0], ...(s < 0 ? top.slice(1) : top.slice(1).reverse()));
}
{
  const spans = () => [[-21, 21]];
  wall({
    along: "x",
    fixed: 136,
    outward: 1,
    lean: 0.26,
    breaks: [-6, 10.8],
    spans,
  });
  wall({
    along: "x",
    fixed: 126,
    outward: -1,
    breaks: [-6, 10.8],
    spans,
    inner: true,
  });
}
poly(
  0x4f5f62,
  [-21, 10.8, 136 - 0.26 * 16.8],
  [-21, 10.8, 126],
  [21, 10.8, 126],
  [21, 10.8, 136 - 0.26 * 16.8],
);

// ── Braziers along the path and at the gate ─────────────────────────
const flames = [0xf45823, 0xff9a28, 0xffdc69];
const brazier = (x, z, y, bend = (p) => p) =>
  solid(
    regular(x, z, 0.9, y, 7).map(bend),
    regular(x, z, 1.215, y + 1, 7).map(bend),
    0x352a33,
  );
brazier(5.8, 83, -6);
brazier(0, 111, -6);
// The one left of the gate came out of the original bent and broken.
for (const [a, b, c, col] of braciereRotto.facce)
  tri(
    col,
    braciereRotto.punti[a],
    braciereRotto.punti[b],
    braciereRotto.punti[c],
  );
// Flames on the braziers, and sparks above them.
for (const [x, z, base, tip, colour, lean, shift = 0] of fiamme) {
  const square = around(x + shift, z, 0.5105, base, 4, 225).map(([u, y, v]) => [
    u + (v < z ? lean / 2 : -lean / 2),
    y,
    v,
  ]);
  square.forEach((p, i) =>
    tri(flames[colour], p, square[(i + 1) % 4], [x, tip, z]),
  );
}
doubleSided(() => {
  for (const [x, y, z] of scintille)
    poly(
      0xffaf3d,
      [x, y, z],
      [x + 0.08, y, z],
      [x + 0.08, y + 0.17, z],
      [x, y + 0.17, z],
    );
});
// Pedestals in pairs beside the path, 12 m apart, bent with it: x moves by
// slope and bend over the distance from the middle of each pedestal.
for (const [z, x0, slope, bend] of [
  [27, -10.9499, -0.22856, 0.0054],
  [53, -12.4037, 0.13063, 0.00698],
  [73, -7.603, 0.31477, 0.00208],
])
  for (const x of [x0, x0 + 12]) {
    const bent = ([u, y, v]) => [
      u + slope * (v - z) + bend * (v - z) ** 2,
      y,
      v,
    ];
    solid(
      around(x, z, 1, -6, 6, -120).map(bent),
      around(x, z, 0.75, -4, 6, -120).map(bent),
      rock,
    );
    brazier(x, z, -4, bent);
  }

// ── Standing stones ─────────────────────────────────────────────────
// Two circles of sixteen stones, 9 m across, and four tall stones.
cromlech.forEach((top, k) => {
  const a = (90 - 22.5 * (k % 16)) * deg,
    x = (k < 16 ? -36 : 36) + 9 * Math.cos(a),
    z = -13 + 9 * Math.sin(a);
  solid(regular(x, z, 1.7, -6, 5), regular(x, z, 1.105, top, 5), rock);
});
for (const [x, z, top] of pietreFitte)
  solid(regular(x, z, 2, -6, 5), regular(x, z, 0.7, top, 5), rock);

// ── Huts ────────────────────────────────────────────────────────────
// Round stone hut of ten sides in five courses, the door in the middle of
// one side, a conical thatch roof lighter towards the top, a chimney and a
// hearth. Roof, chimney and hearth turn with the door, at d degrees, and
// each hut is lit from a quarter turn before it.
function hut(x, z, r, top, a0, door) {
  chance(`hut ${x} ${z}`);
  const side = Math.round((door - a0 - 18) / 36),
    d = a0 + 18 + 36 * side,
    h = (top + 6) / 5;
  const light = (a, k) => Math.round(k * Math.cos((a - d + 90) * deg));
  const at = (k, y) => around(x, z, r, y, 10, a0)[k % 10];
  doubleSided(() => {
    for (let c = 0; c < 5; c++)
      for (let k = 0; k < 10; k++)
        if (c === 4 || (k - side) % 10)
          poly(
            lit(roll(0x61473e, 20), light(a0 + 36 * k + 18, 20)),
            at(k, -6 + c * h),
            at(k + 1, -6 + c * h),
            at(k + 1, -6 + (c + 1) * h),
            at(k, -6 + (c + 1) * h),
          );
    // Roof: four rings, the first side above the door.
    const roof = [1.18, 0.84, 0.5, 0.08].map((f, b) =>
      around(x, z, f * r, top + 0.24 * r * b, 14, d - 180 / 14),
    );
    for (let k = 0; k < 14; k++) {
      const j = (k + 1) % 14,
        l = light(d + (360 / 14) * k, 30);
      for (let b = 0; b < 3; b++)
        poly(
          lit(roll(0x874522, 30), l + [0, 7, 12][b]),
          roof[b][k],
          roof[b][j],
          roof[b + 1][j],
          roof[b + 1][k],
        );
    }
  });
  const peak = top + 0.72 * r;
  solid(
    around(x, z, 0.65, peak - 0.04 * r, 7, d - 180 / 7),
    around(x, z, 0.65, peak + 0.1 * r, 7, d - 180 / 7),
    0x402d30,
  );
  // Door: two jambs at the edges of its side, 0.31 r from the middle, and a
  // lintel, a glimmer of fire on the lintel.
  const u = [Math.cos(d * deg), Math.sin(d * deg)],
    t = [-Math.sin(d * deg), Math.cos(d * deg)];
  const local = (rad, tan, y) => [
    x + u[0] * rad + t[0] * tan,
    y,
    z + u[1] * rad + t[1] * tan,
  ];
  const slab = (r0, r1, t0, t1, y0, y1) =>
    solid(
      [
        local(r1, t0, y0),
        local(r1, t1, y0),
        local(r0, t1, y0),
        local(r0, t0, y0),
      ],
      [
        local(r1, t0, y1),
        local(r1, t1, y1),
        local(r0, t1, y1),
        local(r0, t0, y1),
      ],
      rock,
    );
  const w = 0.31 * r;
  slab(r - 1, r + 1, -w - 1.36, -w, -6, top - h);
  slab(r - 1, r + 1, w, w + 1.36, -6, top - h);
  slab(r - 1.2, r + 1.2, -w - 2, w + 2, top - h, top - h + 1.6);
  doubleSided(() =>
    poly(
      0xffc467,
      local(r + 1.24, -0.16, top - h + 0.4),
      local(r + 1.24, 0.16, top - h + 0.4),
      local(r + 1.24, 0.16, top - h + 1.2),
      local(r + 1.24, -0.16, top - h + 1.2),
    ),
  );
  solid(
    around(x, z, 0.38, -5.9, 9, d - 20),
    around(x, z, 0.38, -4.4, 9, d - 20),
    0x39252a,
  );
}
for (const [x, z, r, top, a0, door] of capanne) hut(x, z, r, top, a0, door);

// ── Ruined huts ─────────────────────────────────────────────────────
// A closed ring of wall broken down to a ragged top, its blocks meeting at
// a seam with two ends.
for (const [x, z, outer, inner, a0, tops, shades] of rovine) {
  const n = shades.length;
  const p = (k, r, y) => {
    const a = (a0 + (360 * k) / n) * deg;
    return [x + r * Math.cos(a), y, z + r * Math.sin(a)];
  };
  shades.forEach((d, k) => {
    const tone = shade(0x3c2825, d),
      [o0, o1, i0, i1] = [
        p(k, outer, -6),
        p(k + 1, outer, -6),
        p(k, inner, -6),
        p(k + 1, inner, -6),
      ],
      [O0, O1, I0, I1] = [
        p(k, outer, tops[k]),
        p(k + 1, outer, tops[k + 1]),
        p(k, inner, tops[k]),
        p(k + 1, inner, tops[k + 1]),
      ];
    tri(tone, o0, o1, O1);
    tri(tone, O1, O0, o0);
    tri(shade(tone, -17), i1, i0, I0);
    tri(shade(tone, -17), I0, I1, i1);
    tri(shade(tone, 24), O0, O1, I1);
    tri(shade(tone, 24), I1, I0, O0);
    if (k === 0) {
      tri(shade(tone, -9), o0, O0, I0);
      tri(shade(tone, -9), I0, i0, o0);
    }
    if (k === n - 1) {
      tri(shade(tone, -9), o1, i1, I1);
      tri(shade(tone, -9), I1, O1, o1);
    }
  });
}

// ── Dry grass ───────────────────────────────────────────────────────
// Tufts of two blades on a shared base.
const straw = [0xdf9e43, 0xbc7837, 0x926031, 0x775337];
doubleSided(() => {
  for (const [x, z, w, slant, ax, ay, az, bx, by, bz, a, b] of erba) {
    const base = [
      [x, -6, z],
      [x + w, -6, z + slant],
    ];
    tri(straw[a], ...base, [ax, ay, az]);
    tri(straw[b], ...base, [bx, by, bz]);
  }
});

console.log(
  save(
    process.argv[2] ?? new URL("../../docs/models/NURAXI.TXT", import.meta.url),
    550,
  ),
);
