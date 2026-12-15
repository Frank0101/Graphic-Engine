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
  pietreFitte,
  fiamme,
  scintille,
  erba,
} from "./dati/nuraxi.js";

const model = createModel({ decimals: 3 });
const { poly, disk, doubleSided, background, save } = model;

// ── Shapes ──────────────────────────────────────────────────────────
const deg = Math.PI / 180;
const tri = (col, a, b, c) => poly(col, a, b, c);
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
// Walls between two rings, then the top fanned from its second point; the
// bottom too, unless it stands on the ground, which closes it.
function solid(bottom, top, material, lid = true) {
  const n = bottom.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    poly(toneOf(material, i, n), bottom[i], bottom[j], top[j], top[i]);
  }
  if (lid) poly(lidOf(material), ...top.slice(1), top[0]);
  if (bottom[0][1] > -6) poly(toneOf(material, 0, n), ...bottom.toReversed());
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
// A convex polygon, with points along its straight edges if need be, turned
// to show to an eye at T and fanned from its middle.
function cap(tone, T, points) {
  const n = [0, 0, 0];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    n[0] += (p[1] - q[1]) * (p[2] + q[2]);
    n[1] += (p[2] - q[2]) * (p[0] + q[0]);
    n[2] += (p[0] - q[0]) * (p[1] + q[1]);
  });
  const ring =
      n.reduce((s, m, k) => s + m * (T[k] - points[0][k]), 0) < 0
        ? points
        : [...points].reverse(),
    m = [0, 1, 2].map((k) => ring.reduce((s, p) => s + p[k], 0) / ring.length);
  ring.forEach((p, i) => tri(tone, m, p, ring[(i + 1) % ring.length]));
}
// A strip round an axis between two closed rings of points [angle, point],
// each sorted from its lowest angle, stitched round by angle and turned to
// show to an eye at T.
function band(tone, T, low, high) {
  const close = (ring) => [...ring, [ring[0][0] + 360, ring[0][1]]],
    [l, h] = [close(low), close(high)];
  let i = 0,
    j = 0;
  while (i + 1 < l.length || j + 1 < h.length)
    if (j + 1 >= h.length || (i + 1 < l.length && l[i + 1][0] <= h[j + 1][0]))
      poly(tone(l[i][0]), ...toward(T, [l[i][1], l[++i][1], h[j][1]]));
    else poly(tone(h[j][0]), ...toward(T, [l[i][1], h[j + 1][1], h[j++][1]]));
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

// The sun and the stars face the village.
background(() => {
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
});

// ── Mountains ───────────────────────────────────────────────────────
// Three rows on each side, from the farthest. A ridge is 48 m wide.
const rows = [
  [0x813e4d, 0x914e5d],
  [0x472b3f, 0x573b4f],
  [0x232031, 0x333041],
];
background(() =>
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
  }),
);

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
// Dry stone, as the real ones: huge blocks at the foot, smaller and smaller
// towards the top. Points are spread over every face, sparse below and
// thick above; round each grows a stone, the part of the face nearer to its
// point than to any other, so that the stones fit with no gap; then each
// stone is raised out of the wall, with bevels all round.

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
// A convex polygon cut by the half plane (p - m) · n <= 0.
function clip(polygon, m, n) {
  const side = (p) => (p[0] - m[0]) * n[0] + (p[1] - m[1]) * n[1],
    out = [];
  polygon.forEach((p, k) => {
    const q = polygon[(k + 1) % polygon.length],
      a = side(p),
      b = side(q);
    if (a <= 0) out.push(p);
    if ((a < 0 && b > 0) || (a > 0 && b < 0)) {
      const t = a / (a - b);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  });
  return out;
}
// A face of dry stone on the surface at(u, y, out), from u0 to u1 and from
// y0 to y1: u in degrees round a tower, then period is 360, or in metres
// along a wall; metre is the length of a unit of u. size(y) is the width
// of a stone at height y; heights count twice as much, so stones lie
// wide. holes are cut out as [u0, u1, y0, y1, fill]: fill null for an
// opening, a tone for a dark one, "stone" for a single stone. look(u, y)
// gives the tone of a stone and whether it stays flush with the wall. A
// tells whether the face, drawn with u to the right, looks outwards.
function rubble({
  name,
  at,
  u0,
  u1,
  y0,
  y1,
  period = 0,
  metre = 1,
  size,
  holes = [],
  look,
  depth,
  tilt = () => 0,
  A = true,
}) {
  chance(name);
  const k = 2,
    [ua, ub] = [Math.min(u0, u1), Math.max(u0, u1)],
    [xa, xb, ya, yb] = [ua * metre, ub * metre, y0 * k, y1 * k],
    P = period * metre,
    spacing = (Y) => size(Y / k),
    big = Math.max(spacing(ya), spacing(yb));
  // 1. Points: thrown at random and kept when far enough from the others.
  const sites = [],
    cells = new Map(),
    across = P ? Math.max(1, Math.floor(P / big)) : 0,
    side = P ? P / across : big,
    slot = (p) => [
      Math.floor((p[0] - xa) / side),
      Math.floor((p[1] - ya) / big),
    ],
    gap = (p, q) => {
      let dx = p[0] - q[0];
      if (P) dx -= P * Math.round(dx / P);
      return Math.hypot(dx, p[1] - q[1]);
    },
    around2 = (p) => {
      const [gx, gy] = slot(p),
        found = [];
      for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 2; j++) {
          const x = P ? (((gx + i) % across) + across) % across : gx + i;
          found.push(...(cells.get(`${x} ${gy + j}`) ?? []));
        }
      return found;
    };
  const tries = Math.ceil(((xb - xa) * (yb - ya) * 8) / spacing(yb) ** 2);
  for (let t = 0; t < tries; t++) {
    const p = [between(xa, xb), between(ya, yb)];
    if (
      around2(p).some(
        (q) => gap(p, q) < 0.82 * ((spacing(p[1]) + spacing(q[1])) / 2),
      )
    )
      continue;
    sites.push(p);
    const [gx, gy] = slot(p),
      key = `${gx} ${gy}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(p);
  }
  // 2. Stones: each point keeps what is nearer to it than to the others.
  let pieces = sites.map((s) => {
    let polygon = P
      ? [
          [s[0] - 3 * big, ya],
          [s[0] + 3 * big, ya],
          [s[0] + 3 * big, yb],
          [s[0] - 3 * big, yb],
        ]
      : [
          [xa, ya],
          [xb, ya],
          [xb, yb],
          [xa, yb],
        ];
    const others = around2(s)
      .filter((q) => q !== s)
      .flatMap((q) => (P ? [-P, 0, P].map((d) => [q[0] + d, q[1]]) : [q]))
      .sort(
        (p, q) =>
          Math.hypot(p[0] - s[0], p[1] - s[1]) -
          Math.hypot(q[0] - s[0], q[1] - s[1]),
      );
    for (const q of others) {
      const d = Math.hypot(q[0] - s[0], q[1] - s[1]),
        reach = Math.max(
          ...polygon.map((p) => Math.hypot(p[0] - s[0], p[1] - s[1])),
        );
      if (d > 2 * reach) break;
      polygon = clip(
        polygon,
        [(s[0] + q[0]) / 2, (s[1] + q[1]) / 2],
        [q[0] - s[0], q[1] - s[1]],
      );
    }
    return polygon;
  });
  // 3. Holes: what overlaps them is cut round them, in up to four pieces.
  const rects = holes.map(([a, b, c, d, fill]) => ({
    x0: Math.min(a, b) * metre,
    x1: Math.max(a, b) * metre,
    y0: Math.min(c, d) * k,
    y1: Math.max(c, d) * k,
    fill,
  }));
  // The pieces cut round a hole are often narrow, and a face bent as much
  // as on a whole stone shows its triangles in the light: a piece less
  // than about half a metre across keeps its face flat.
  const cut = new Set(),
    narrow = (p) => {
      let area = 0,
        rim = 0;
      p.forEach((q, i) => {
        const r = p[(i + 1) % p.length];
        area += q[0] * r[1] - r[0] * q[1];
        rim += Math.hypot((r[0] - q[0]) / metre, (r[1] - q[1]) / k);
      });
      return Math.abs(area) / (metre * k) / rim < 0.25;
    };
  for (const { x0, x1, y0: h0, y1: h1 } of rects)
    pieces = pieces.flatMap((p) => {
      const xs = p.map((q) => q[0]),
        ys = p.map((q) => q[1]);
      if (
        Math.max(...xs) <= x0 ||
        Math.min(...xs) >= x1 ||
        Math.max(...ys) <= h0 ||
        Math.min(...ys) >= h1
      )
        return [p];
      const inside = clip(clip(p, [x0, 0], [-1, 0]), [x1, 0], [1, 0]),
        parts = [
          clip(p, [x0, 0], [1, 0]),
          clip(p, [x1, 0], [-1, 0]),
          clip(inside, [0, h0], [0, 1]),
          clip(inside, [0, h1], [0, -1]),
        ];
      for (const part of parts) if (narrow(part)) cut.add(part);
      return parts;
    });
  pieces = pieces.filter((p) => {
    if (p.length < 3) return false;
    let area = 0;
    p.forEach((q, i) => {
      const r = p[(i + 1) % p.length];
      area += q[0] * r[1] - r[0] * q[1];
    });
    return area > 1e-4;
  });
  // The filled holes, closed round the corners of the stones on their edges.
  const fills = rects
    .filter(({ fill }) => fill !== null)
    .map((r) => ({
      fill: r.fill,
      polygon: [
        [r.x0, r.y0],
        [r.x1, r.y0],
        [r.x1, r.y1],
        [r.x0, r.y1],
      ],
    }));
  // 4. Every edge takes in the corners of other stones lying on it.
  const all = [...pieces, ...fills.map((f) => f.polygon)],
    points = new Map();
  for (const p of all)
    for (const q of p) {
      const key = `${Math.floor(q[0])} ${Math.floor(q[1])}`;
      if (!points.has(key)) points.set(key, []);
      points.get(key).push(q);
    }
  const sealed = (p) =>
    p.flatMap((a, i) => {
      const b = p[(i + 1) % p.length],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        len = Math.hypot(dx, dy),
        on = [];
      for (
        let gx = Math.floor(Math.min(a[0], b[0]));
        gx <= Math.floor(Math.max(a[0], b[0]));
        gx++
      )
        for (
          let gy = Math.floor(Math.min(a[1], b[1]));
          gy <= Math.floor(Math.max(a[1], b[1]));
          gy++
        )
          for (const q of points.get(`${gx} ${gy}`) ?? []) {
            const t = ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (len * len),
              off = Math.abs((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) / len;
            if (off < 1e-6 && t * len > 1e-3 && (1 - t) * len > 1e-3)
              on.push([t, q]);
          }
      on.sort((m, n) => m[0] - n[0]);
      return [
        a,
        ...on
          .map(([, q]) => q)
          .filter(
            (q, j, list) =>
              j === 0 ||
              Math.hypot(q[0] - list[j - 1][0], q[1] - list[j - 1][1]) > 1e-3,
          ),
      ];
    });
  // 5. Raise them.
  const lift = (u, y, t) => {
    const s = tilt(y);
    return at(u, y + (t * s) / Math.hypot(1, s), t / Math.hypot(1, s));
  };
  const draw = (polygon, tone, flat, even = false) => {
    const ring = sealed(polygon),
      uy = ring.map(([x, y]) => [x / metre, y / k]),
      c = [0, 1].map((i) => ring.reduce((s, q) => s + q[i], 0) / ring.length);
    // Bevels shade by the way they face: lighter on top, darker below.
    const shades = ring.map((a, i) => {
      const b = ring[(i + 1) % ring.length],
        len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        [nx, ny] = [(b[1] - a[1]) / len, (a[0] - b[0]) / len];
      return Math.round(20 * ny - 8.5 * nx);
    });
    const order = (list) => (A ? list : [list[0], ...list.slice(1).reverse()]);
    const base = order(uy.map(([u, y]) => at(u, y)));
    if (flat) {
      const m = [0, 1, 2].map(
        (i) => base.reduce((s, p) => s + p[i], 0) / base.length,
      );
      base.forEach((p, i) => tri(tone, m, p, base[(i + 1) % base.length]));
      return;
    }
    // The face: every corner drawn in towards the middle, a corner on a
    // straight edge staying on the line between its neighbours.
    const bent = ring.map((q, i) => {
      const a = ring[(i + ring.length - 1) % ring.length],
        b = ring[(i + 1) % ring.length];
      return (
        Math.abs(
          (q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0]),
        ) > 1e-6
      );
    });
    const inset = ring.map(() => between(0.14, 0.28)),
      faceAt = (i) => [
        c[0] + (ring[i][0] - c[0]) * (1 - inset[i]),
        c[1] + (ring[i][1] - c[1]) * (1 - inset[i]),
      ];
    const corners = ring.map((q, i) => (bent[i] ? faceAt(i) : null));
    ring.forEach((q, i) => {
      if (corners[i]) return;
      let a = i,
        b = i;
      while (!corners[a]) a = (a + ring.length - 1) % ring.length;
      while (!corners[b]) b = (b + 1) % ring.length;
      const da = Math.hypot(q[0] - ring[a][0], q[1] - ring[a][1]),
        db = Math.hypot(q[0] - ring[b][0], q[1] - ring[b][1]),
        t = da / (da + db);
      corners[i] = [
        corners[a][0] + (corners[b][0] - corners[a][0]) * t,
        corners[a][1] + (corners[b][1] - corners[a][1]) * t,
      ];
    });
    const heights = corners.map(() => between(...depth)),
      out = corners.map(([x, y], i) =>
        lift(x / metre, y / k, heights[even ? 0 : i]),
      ),
      face = order(out),
      bends = order(bent),
      n = base.length;
    for (let i = 0; i < n; i++) {
      // Edge i of the face drawn the other way round is edge n - 1 - i.
      const j = (i + 1) % n,
        d = shades[A ? i : (2 * n - 1 - i) % n];
      poly(lit(tone, d), base[i], base[j], face[j], face[i]);
    }
    // The face is fanned from a corner with corners on both sides, so that
    // no triangle lies flat along an edge; failing that, from its middle.
    const s = bends.findIndex(
      (b, i) => b && bends[(i + 1) % n] && bends[(i + n - 1) % n],
    );
    if (s >= 0) poly(tone, ...face.slice(s), ...face.slice(0, s));
    else {
      const middle = lift(c[0] / metre, c[1] / k, depth[1]);
      face.forEach((p, i) => tri(tone, middle, p, face[(i + 1) % n]));
    }
  };
  for (const p of pieces) {
    const c = [0, 1].map((i) => p.reduce((s, q) => s + q[i], 0) / p.length),
      { tone, flat } = look(c[0] / metre, c[1] / k);
    draw(p, tone, flat, cut.has(p));
  }
  for (const { fill, polygon } of fills) {
    const c = [0, 1].map((i) => polygon.reduce((s, q) => s + q[i], 0) / 4);
    if (fill === "stone")
      draw(polygon, look(c[0] / metre, c[1] / k).tone, false);
    else draw(polygon, fill, true);
  }
  // The points along the edges of the face, as [u, y], for whatever closes
  // the face there: bottom and top from the lowest u, start and end from
  // the bottom.
  const rings = all.map(sealed),
    chain = (on, along) => {
      const found = new Map();
      for (const ring of rings)
        for (const [X, Y] of ring)
          if (on(X, Y)) {
            const x = P ? ((((X - xa) % P) + P) % P) + xa : X;
            found.set(`${x.toFixed(5)} ${Y.toFixed(5)}`, [x / metre, Y / k]);
          }
      return [...found.values()].sort((p, q) => p[along] - q[along]);
    };
  const within = (v, a, b) => v > a - 1e-6 && v < b + 1e-6;
  return {
    // The edges of the openings: their sides from the bottom, their top
    // from the lowest u.
    openings: rects
      .filter(({ fill }) => fill === null)
      .map(({ x0, x1, y0: h0, y1: h1 }) => ({
        start: chain((X, Y) => Math.abs(X - x0) < 1e-6 && within(Y, h0, h1), 1),
        end: chain((X, Y) => Math.abs(X - x1) < 1e-6 && within(Y, h0, h1), 1),
        top: chain((X, Y) => Math.abs(Y - h1) < 1e-6 && within(X, x0, x1), 0),
      })),
    bottom: chain((X, Y) => Math.abs(Y - ya) < 1e-6, 0),
    top: chain((X, Y) => Math.abs(Y - yb) < 1e-6, 0),
    start: P ? [] : chain((X) => Math.abs(X - xa) < 1e-6, 1),
    end: P ? [] : chain((X) => Math.abs(X - xb) < 1e-6, 1),
  };
}

// The bastion round a courtyard: corner towers at x = ±24, z = 89 and 131,
// the curtain walls between them as slabs seen from above:
// [x0, x1, z0, z1, top].
const corners = [89, 131].flatMap((z) => [-24, 24].map((x) => [x, z]));
const rear = { inner: 133, outer: 139 };
const curtains = [
  [-24, 24, 85, 89, 11.464],
  [-24, 24, rear.inner, rear.outer, 10.8],
  [-31, -25, 89, 131, 10.8],
  [25, 31, 89, 131, 10.8],
];
const inCurtain = (x, y, z) =>
  curtains.some(
    ([x0, x1, z0, z1, top]) =>
      x > x0 + 0.2 &&
      x < x1 - 0.2 &&
      z > z0 + 0.2 &&
      z < z1 - 0.2 &&
      y < top - 0.2,
  );

// Round tower battered up to top: nearly upright at the foot, leaning in
// more and more towards the top like the tholos inside, down to 65%. Every
// tower is lit from the same side. Stones inside the curtain walls stay
// flush. The main tower opens towards the gate under a lintel, with a
// small relieving window over it.
const towerRadius = (r0, top) => (y) =>
  r0 * (1 - 0.35 * ((y + 6) / (top + 6)) ** 1.7);
function tower({ x, z, r0, top, n, door }) {
  const light = (a) => Math.round(21 * Math.cos((a - 192) * deg));
  const R = towerRadius(r0, top),
    at = (a, y, out = 0) => [
      x + (R(y) + out) * Math.cos(a * deg),
      y,
      z + (R(y) + out) * Math.sin(a * deg),
    ],
    half = (w) => Math.asin(w / R(door.top)) / deg,
    holes = door
      ? [
          [
            door.a - half(door.half),
            door.a + half(door.half),
            -6.1,
            door.top,
            null,
          ],
          [
            door.a - half(door.half + 1.8),
            door.a + half(door.half + 1.8),
            door.top,
            door.top + 1.8,
            "stone",
          ],
          [
            door.a - half(0.55),
            door.a + half(0.55),
            door.top + 1.8,
            door.top + 3,
            0x0d1214,
          ],
        ]
      : [];
  const edges = rubble({
    name: `tower ${x} ${z}`,
    at,
    u0: 0,
    u1: 360,
    y0: -6,
    y1: top,
    period: 360,
    metre: deg * R((top - 6) / 2),
    size: (y) => 4.6 - (2.4 * (y + 6)) / (top + 6),
    holes,
    look: (a, y) => ({
      tone: lit(roll(0x344548, 31), light(a)),
      flat: inCurtain(...at(a, y)),
    }),
    depth: [0.08, 0.4],
    tilt: (y) => (0.35 * 1.7 * r0 * ((y + 6) / (top + 6)) ** 0.7) / (top + 6),
  });
  // Crown: a slab standing out 2 m on corbels, a parapet round it and the
  // terrace inside, one closed solid with the stones under it.
  chance(`tower ${x} ${z} crown`);
  const rt = R(top),
    rim = (a, y, r) => [
      x + r * Math.cos(a * deg),
      y,
      z + r * Math.sin(a * deg),
    ],
    angles = Array.from({ length: n }, (_, k) => (180 / n) * (2 * k + 1)),
    ring = (y, r) => angles.map((a) => [a, rim(a, y, r)]),
    // The profile from the foot of the slab round to the terrace.
    profile = [
      [top, rt + 2],
      [top + 0.85, rt + 2],
      [top + 2, rt + 1.85],
      [top + 2, rt + 1],
      [top + 0.3, rt + 1],
    ],
    tones = [0x566567, 0x303f41, 0x6e7d7f, 0x3a4948],
    shade = (base, range) => (a) => lit(roll(base, range), light(a));
  band(
    shade(0x1a2526, 14),
    [x, top - 10, z],
    edges.top.map(([a]) => [a, at(a, top)]),
    ring(...profile[0]),
  );
  // Walking the profile the solid lies on the left: each face looks to
  // the right of the way, seen from half a metre out.
  profile.slice(1).forEach(([y, r], k) => {
    const [y0, r0] = profile[k],
      len = Math.hypot(y - y0, r - r0),
      [ey, er] = [
        (y + y0) / 2 - (0.5 * (r - r0)) / len,
        (r + r0) / 2 + (0.5 * (y - y0)) / len,
      ];
    angles.forEach((a0) => {
      const a1 = a0 + 360 / n,
        am = a0 + 180 / n;
      poly(
        shade(tones[k], 21)(am),
        ...toward(rim(am, ey, er), [
          rim(a0, y0, r0),
          rim(a1, y0, r0),
          rim(a1, y, r),
          rim(a0, y, r),
        ]),
      );
    });
  });
  cap(
    lit(0x1f2d2f, 0),
    [x, top + 30, z],
    angles.map((a) => rim(a, top + 0.3, rt + 1)),
  );
  // Corbels under the slab, thin enough to be drawn both ways.
  doubleSided(() =>
    angles.forEach((a0) => {
      const am = a0 + 180 / n,
        w = (0.54 * 180) / n,
        c0 = rim(am - w, top - 1.55, rt + 0.24),
        c1 = rim(am + w, top - 1.55, rt + 0.24),
        d0 = rim(am - w, top, rt + 1.94),
        d1 = rim(am + w, top, rt + 1.94);
      poly(0x354446, c0, c1, d1, d0);
      tri(0x293639, c0, d0, rim(am - w, top, rt - 0.1));
      tri(0x293639, c1, d1, rim(am + w, top, rt - 0.1));
    }),
  );
}

// The main tower, its walls 3.6 m thick round a chamber roofed by a
// tholos: a false dome of courses each standing out over the one below,
// closing at the top. The fire on the floor lights the lowest courses.
// The corner towers stand well apart from it and from each other, and a
// courtyard runs between them and the curtain walls.
const keep = { x: 0, z: 110, r0: 13, top: 34, inner: 9.4, dome: 24 },
  entrance = { a: 270, half: 3, top: 1.938 };
// Below the top of the door, safe from rounding.
const underDoor = (y) => y < entrance.top - 1e-6;
tower({ ...keep, n: 20, door: entrance });
for (const [x, z] of corners)
  tower({ x, z, r0: 9.5, top: z < 100 ? 22 : 24, n: 16 });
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
  // Every ring stands out over the one below by at least 8 cm, and more
  // than the chords of the stones below sink into their round: so the
  // ledge between them never folds over.
  let below = Infinity,
    sink = Infinity;
  const rows = courses.map(([y0, y1], c) => {
    chance(`tholos course ${c}`);
    const r0 = (below = Math.min(r(y0), below - 0.08, sink - 0.03)),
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
    const widest = Math.max(...cuts.slice(1).map(([, t], k) => t - cuts[k][1]));
    sink = r0 * Math.cos((widest * deg) / 2);
    return {
      y0,
      y1,
      r0,
      cuts,
      tones: cuts.slice(1).map(() => lit(roll(0x26302f, 22), glow)),
    };
  });
  // The tunnel into the chamber runs under the lintel, as far as its ring.
  keep.lintel = rows.find(({ y0 }) => Math.abs(y0 - entrance.top) < 1e-6).r0;
  rows.forEach(({ y0, y1, r0, cuts, tones }, c) => {
    const next = rows[c + 1],
      [o0, o1] = [cuts[0][1], cuts.at(-1)[1]];
    // The joints at the foot of the next course, round this one.
    let ring = [];
    if (next) {
      const inner = next.cuts
        .map(([b]) => o0 + ((((b - o0) % 360) + 360) % 360))
        .filter((a) => a > o0 + 1e-6 && a < o1 - 1e-6)
        .sort((p, q) => p - q)
        // The first and last joints of a ring are the same.
        .filter((a, k, list) => k === 0 || a - list[k - 1] > 1e-6);
      // A closed ring comes back to the first joint of the next course;
      // round the door the ledge ends on the jambs of the course above.
      ring =
        o1 - o0 > 359.999 && inner.length
          ? [...inner, inner[0] + 360]
          : underDoor(next.y0)
            ? [
                next.cuts[0][0],
                ...inner.filter(
                  (a) => a > next.cuts[0][0] && a < next.cuts.at(-1)[0],
                ),
                next.cuts.at(-1)[0],
              ]
            : [o0, ...inner, o1];
    }
    // The top of each stone, a straight edge, takes a point under every
    // joint above it, so that the ledge never folds over a long stone.
    const top = [];
    for (let k = 0; k + 1 < cuts.length; k++) {
      const [[s0, s1], [e0, e1]] = [cuts[k], cuts[k + 1]],
        [p, q] = [at(r0)(s1, y1), at(r0)(e1, y1)],
        under = ring
          // Not within 2 mm of a corner.
          .filter((a) => Math.min(a - s1, e1 - a) * r0 * deg > 0.002)
          .map((a) => {
            const t = (a - s1) / (e1 - s1);
            return { a, p: p.map((v, i) => v + (q[i] - v) * t) };
          });
      top.push({ a: s1, p }, ...under);
      // Seen from the axis at its own height: the faces high up lean a
      // little, and an eye far below would take them for floors.
      poly(
        tones[k],
        ...toward(
          [x, (y0 + y1) / 2, z],
          [
            at(r0)(s0, y0),
            at(r0)(e0, y0),
            q,
            ...under.map(({ p }) => p).reverse(),
            p,
          ],
        ),
      );
    }
    top.push({ a: o1, p: at(r0)(o1, y1) });
    // The capstone closes the last ring.
    if (!next)
      return poly(
        0x161c1c,
        ...toward(
          centre,
          top.slice(0, -1).map(({ p }) => p),
        ),
      );
    // The ledge: a strip from the top of this course to the foot of the
    // next one, inside it.
    let i = 0,
      j = 0;
    const shade = (k) => lit(tones[Math.min(k, tones.length - 1)], -12);
    const under = (a, b, q) => poly(shade(i), ...toward([x, -6, z], [a, b, q]));
    while (i + 1 < top.length || j + 1 < ring.length)
      if (
        j + 1 >= ring.length ||
        (i + 1 < top.length && top[i + 1].a <= ring[j + 1])
      ) {
        under(top[i].p, top[i + 1].p, at(next.r0)(ring[j], y1));
        i++;
      } else {
        under(top[i].p, at(next.r0)(ring[j + 1], y1), at(next.r0)(ring[j], y1));
        j++;
      }
  });
}
// A tunnel of slabs as wide and high as the gate, through the wall of the
// main tower into the chamber: closed itself, it runs a little into the
// stones round the door, outside and in, and where they meet they hide
// each other.
function tunnel(z0, z1) {
  const w = entrance.half,
    W = w + 0.5,
    y1 = entrance.top,
    Y = y1 + 0.5,
    steps = Math.ceil((z1 - z0) / 1.6),
    slab = (z1 - z0) / steps;
  // Slabs 50 cm thick, closed at both ends: walls, ceiling and roof.
  const face = (tone, eye, points) =>
    poly(roll(tone, 16), ...toward(eye, points));
  for (let k = 0; k < steps; k++) {
    const za = z0 + slab * k,
      zb = za + slab,
      zm = (za + zb) / 2,
      along = (x0, y0, x1, y) => [
        [x0, y0, za],
        [x1, y, za],
        [x1, y, zb],
        [x0, y0, zb],
      ];
    for (const s of [-1, 1]) {
      face(0x2c3433, [0, -2, zm], along(s * w, -6, s * w, y1));
      face(0x34403f, [s * 30, -2, zm], along(s * W, -6, s * W, Y));
      face(0x3a4645, [0, 30, zm], along(s * W, Y, s * w, Y));
    }
    face(0x222a2a, [0, -2, zm], along(-w, y1, w, y1));
    face(0x3a4645, [0, 30, zm], along(-w, Y, w, Y));
  }
  for (const [z, out] of [
    [z0, z0 - 30],
    [z1, z1 + 30],
  ]) {
    const eye = [0, -2, out];
    for (const s of [-1, 1])
      face(0x34403f, eye, [
        [s * W, -6, z],
        [s * w, -6, z],
        [s * w, y1, z],
        [s * w, Y, z],
        [s * W, Y, z],
      ]);
    face(0x34403f, eye, [
      [-w, y1, z],
      [w, y1, z],
      [w, Y, z],
      [-w, Y, z],
    ]);
  }
}
chance("tunnels");
{
  const { z, lintel } = keep,
    w = entrance.half,
    y1 = entrance.top,
    // Under the inner lintel, whose straight edge leaves the round ledges.
    z1 = z - lintel * Math.cos(Math.asin((w + 1.4) / lintel)) + 0.3;
  tunnel(z - towerRadius(keep.r0, keep.top)(-6) - 0.3, z1);
  poly(
    roll(0x222a2a, 14),
    ...toward(
      [0, -2, z1],
      [
        [-w - 1.5, y1 - 0.01, z - lintel - 0.2],
        [w + 1.5, y1 - 0.01, z - lintel - 0.2],
        [w + 1.5, y1 - 0.01, z1],
        [-w - 1.5, y1 - 0.01, z1],
      ],
    ),
  );
}

// Curtain walls. A face lies along x or z from u0 to u1, its outside
// towards outward; battered faces lean inwards by lean metres per metre.
// Stones inside the towers stay flush.
function wall({
  along,
  fixed,
  outward,
  lean = 0,
  u0,
  u1,
  top,
  holes = [],
  tone = 0x2d3d40,
}) {
  const at = (u, y, out = 0) => {
    const w = fixed + outward * (out - lean * (y + 6));
    return along === "x" ? [u, y, w] : [w, y, u];
  };
  const inTower = ([px, py, pz]) =>
    [
      [keep.x, keep.z, keep.r0, keep.top],
      ...corners.map(([x, z]) => [x, z, 9.5, z < 100 ? 22 : 24]),
    ].some(
      ([tx, tz, r0, ttop]) =>
        py < ttop &&
        Math.hypot(px - tx, pz - tz) < towerRadius(r0, ttop)(py) - 0.3,
    );
  const edges = rubble({
    name: `wall ${along} ${fixed}`,
    at,
    u0,
    u1,
    y0: -6,
    y1: top,
    size: (y) => 4.4 - (2.1 * (y + 6)) / (top + 6),
    holes,
    look: (u, y) => ({ tone: roll(tone, 21), flat: inTower(at(u, y)) }),
    depth: [0.1, 0.38],
    tilt: () => lean,
    // The stones are laid with u growing to the right, whatever the order
    // of u0 and u1.
    A: (along === "x" ? -1 : 1) * outward > 0,
  });
  return { edges, at };
}
// A curtain wall between its two faces, closed by its top and by its ends
// inside the towers, all through the corners of the stones on their edges.
function curtain(tone, outer, inner) {
  const place = (at, sides) =>
      Object.fromEntries(
        Object.entries(sides).map(([side, list]) => [
          side,
          list.map(([u, y]) => at(u, y)),
        ]),
      ),
    [o, i] = [outer, inner].map(({ edges: { openings, ...sides }, at }) => ({
      ...place(at, sides),
      openings: openings.map((hole) => place(at, hole)),
    })),
    [first, last] = [outer.edges.top[0], outer.edges.top.at(-1)],
    y = (first[1] - 6) / 2,
    across = (a, b) => [...a, ...[...b].reverse()];
  cap(tone, outer.at((first[0] + last[0]) / 2, 40, -5), across(o.top, i.top));
  cap(0x283838, outer.at(first[0] - 20, y), across(o.start, i.start));
  cap(0x283838, outer.at(last[0] + 20, y), across(o.end, i.end));
  // The sides and the top of every opening, through the wall, seen from
  // its middle.
  o.openings.forEach((hole, k) => {
    const other = i.openings[k],
      middle = [0, 2].map(
        (c) =>
          (hole.top[0][c] +
            hole.top.at(-1)[c] +
            other.top[0][c] +
            other.top.at(-1)[c]) /
          4,
      );
    for (const side of ["start", "end"])
      cap(
        0x2c3433,
        [middle[0], -2, middle[1]],
        across(hole[side], other[side]),
      );
    cap(0x222a2a, [middle[0], -10, middle[1]], across(hole.top, other.top));
  });
}
// Front wall round the gate, with three arrow slits on each side.
const gate = [-3, 3, -6.1, 1.938, null];
const frontOut = wall({
  along: "x",
  fixed: 85,
  outward: -1,
  u0: -24,
  u1: 24,
  top: 11.464,
  holes: [
    gate,
    ...[-13, -9.5, -6, 6, 9.5, 13].map((x) => [
      x - 0.34,
      x + 0.34,
      6.7,
      8.7,
      0x0d1214,
    ]),
  ],
});
const frontIn = wall({
  along: "x",
  fixed: 89,
  outward: 1,
  u0: 24,
  u1: -24,
  top: 11.464,
  holes: [gate],
  tone: 0x283838,
});
curtain(0x47575a, frontOut, frontIn);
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
// The lamp, a flat plate.
poly(
  0xc4d6da,
  [-0.16, 2.274, 82.76],
  [0.16, 2.274, 82.76],
  [0.16, 2.946, 82.76],
  [-0.16, 2.946, 82.76],
);
// Side and back walls, their outer faces battered.
for (const s of [-1, 1])
  curtain(
    0x4f5f62,
    wall({
      along: "z",
      fixed: s * 31,
      outward: s,
      lean: 0.26,
      u0: 89,
      u1: 131,
      top: 10.8,
    }),
    wall({
      along: "z",
      fixed: s * 25,
      outward: -s,
      u0: 89,
      u1: 131,
      top: 10.8,
      tone: 0x283838,
    }),
  );
curtain(
  0x4f5f62,
  wall({
    along: "x",
    fixed: rear.outer,
    outward: 1,
    lean: 0.26,
    u0: -24,
    u1: 24,
    top: 10.8,
  }),
  wall({
    along: "x",
    fixed: rear.inner,
    outward: -1,
    u0: -24,
    u1: 24,
    top: 10.8,
    tone: 0x283838,
  }),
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
brazier(0, keep.z, -6);
// The one left of the gate came out of the original bent and broken.
for (const [a, b, c, col] of braciereRotto.facce)
  tri(
    col,
    braciereRotto.punti[a],
    braciereRotto.punti[b],
    braciereRotto.punti[c],
  );
// Flames on the braziers, and sparks above them; those of the brazier in
// the main tower follow it.
const moved = (x, z) => (Math.abs(x) < 3 && z > 105 ? z - 111 + keep.z : z);
for (const [x, z0, base, tip, colour, lean, shift = 0] of fiamme) {
  const z = moved(x, z0);
  const square = around(x + shift, z, 0.5105, base, 4, 225).map(([u, y, v]) => [
    u + (v < z ? lean / 2 : -lean / 2),
    y,
    v,
  ]);
  square.forEach((p, i) =>
    tri(flames[colour], p, square[(i + 1) % 4], [x, tip, z]),
  );
  // Its foot, inside the brazier, closes it.
  cap(flames[colour], [x, base - 10, z], square);
}
// Sparks, flat: save() leaves out those inside a solid.
for (const [x, y, z0] of scintille) {
  const z = moved(x, z0);
  poly(
    0xffaf3d,
    [x, y, z],
    [x + 0.08, y, z],
    [x + 0.08, y + 0.17, z],
    [x, y + 0.17, z],
  );
}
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
  poly(
    0xffc467,
    local(r + 1.24, -0.16, top - h + 0.4),
    local(r + 1.24, 0.16, top - h + 0.4),
    local(r + 1.24, 0.16, top - h + 1.2),
    local(r + 1.24, -0.16, top - h + 1.2),
  );
  solid(
    around(x, z, 0.38, -6, 9, d - 20),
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
