// Run with node tools/worlds/brumalia.js [output.TXT]. A Christmas market
// at dusk: a lane of wooden huts leads from the gate to a square with an ice
// rink and the great tree, among snowy hills, firs and far mountains.
// Coordinates in metres, Y up, the snow of the market at y = 0.
import { createWorld, tau } from "../model.js";

const { boundary, unlit, background, local, poly, save } =
  createWorld("brumalia");

// ── Vectors and chance ──────────────────────────────────────────────
const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const scale = (a, k) => a.map((v) => v * k);
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (v) => scale(v, 1 / (Math.hypot(...v) || 1));
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

let seed = 0;

// Each element draws its details from a sequence of its own, so changing
// one leaves the chance of the others as it was.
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
const pick = (list) => list[Math.floor(random() * list.length)];

// ── Painted light ───────────────────────────────────────────────────
// The colours are baked: a cold light from the sky above and behind the
// gate, and a blue dusk in the shadows.
const sky = unit([0.3, 0.85, -0.45]);
let turn = 0;

// Draw in a frame moved to (x, z) and turned by a, keeping track of the
// turn so that the faces are lit in world space.
function place(x, z, a, draw) {
  const prev = turn;
  turn += a;
  local(x, z, a, draw);
  turn = prev;
}

// The side a polygon shows, from the order of its points.
function normalOf(points) {
  let n = [0, 0, 0];
  for (let i = 2; i < points.length; i++)
    n = add(n, cross(sub(points[i], points[0]), sub(points[i - 1], points[0])));
  return unit(n);
}

function rgb(color) {
  return [color >> 16, (color >> 8) & 255, color & 255].map((v) => v / 255);
}

function hex([r, g, b]) {
  const c = (v) => Math.round(255 * clamp(v));
  return (c(r) << 16) | (c(g) << 8) | c(b);
}

function shade(color, n) {
  const c = Math.cos(turn),
    s = Math.sin(turn),
    world = [c * n[0] - s * n[2], n[1], s * n[0] + c * n[2]];
  const k = 0.5 + 0.42 * Math.max(0, dot(world, sky)) + 0.08 * world[1];
  const [r, g, b] = rgb(color);
  return hex([r * k * 0.96, g * k, b * k + 0.035 * (1 - k)]);
}

// A lit polygon, drawn in the order given.
const lit = (color, ...points) =>
  poly(shade(color, normalOf(points)), ...points);

// A polygon turned to show the side that faces along hint; glow keeps its
// colour, like the lights and the lit windows. The fan keeps its first
// point when the polygon is turned.
function face(color, points, hint, glow = false) {
  const shown =
    dot(normalOf(points), hint) < 0
      ? [points[0], ...points.slice(1).reverse()]
      : points;
  if (glow) unlit(() => poly(color, ...shown));
  else lit(color, ...shown);
}

// ── Solids ──────────────────────────────────────────────────────────
// A ring around (x, z) with the angle growing, the order of box().
const ring = (x, y, z, r, n, phase = 0) =>
  Array.from({ length: n }, (_, k) => {
    const a = phase + (k * tau) / n;
    return [x + r * Math.cos(a), y, z + r * Math.sin(a)];
  });

// Walls between rings of the same length, then the lids. A ring of one
// point repeated closes in an apex. color is a colour or (ring, side) → colour.
function loft(rings, color, bottom = true, top = true) {
  const tone = typeof color === "function" ? color : () => color,
    n = Math.max(...rings.map((r) => r.length));
  rings = rings.map((r) => (r.length === 1 ? Array(n).fill(r[0]) : r));
  for (let j = 0; j + 1 < rings.length; j++) {
    const a = rings[j],
      b = rings[j + 1];
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      if (b[i] === b[k]) lit(tone(j, i), a[i], a[k], b[i]);
      else if (a[i] === a[k]) lit(tone(j, i), a[i], b[k], b[i]);
      else lit(tone(j, i), a[i], a[k], b[k], b[i]);
    }
  }
  if (top && rings.at(-1)[0] !== rings.at(-1)[1])
    lit(tone(rings.length - 1, 0), ...rings.at(-1));
  if (bottom && rings[0][0] !== rings[0][1])
    lit(tone(0, 0), ...rings[0].toReversed());
}

const box = (x0, x1, y0, y1, z0, z1, color, bottom = true, top = true) => {
  const rect = (y) => [
    [x0, y, z0],
    [x1, y, z0],
    [x1, y, z1],
    [x0, y, z1],
  ];
  loft([rect(y0), rect(y1)], color, bottom, top);
};

// An ellipsoid in rows from the bottom to the top.
function oval([x, y, z], [rx, ry, rz], color, sides = 8, rows = 5) {
  const rings = [];
  for (let j = 0; j <= rows; j++) {
    const h = (j / rows - 0.5) * Math.PI;
    if (j === 0 || j === rows) {
      rings.push([[x, y + ry * Math.sign(h), z]]);
      continue;
    }
    rings.push(
      Array.from({ length: sides }, (_, i) => {
        const a = (i * tau) / sides;
        return [
          x + rx * Math.cos(a) * Math.cos(h),
          y + ry * Math.sin(h),
          z + rz * Math.sin(a) * Math.cos(h),
        ];
      }),
    );
  }
  loft(rings, color, false, false);
}

// A light bulb: an octahedron that keeps its own colour.
function bulb(p, r, color) {
  const axes = [
    [r, 0, 0],
    [0, r, 0],
    [0, 0, r],
  ];
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) {
        const a = add(p, scale(axes[0], sx)),
          b = add(p, scale(axes[1], sy)),
          c = add(p, scale(axes[2], sz));
        face(color, [a, b, c], [sx, sy, sz], true);
      }
}

const garland = [0xfff0b8, 0xff5a4a, 0x7dff8a, 0xffd24a, 0x7ab8ff];
const warm = [0xfff0b8, 0xffe08a, 0xffc860];

// A string of lights hanging between two points, with a thin wire. A wire
// that ends in a lamp is closed by its light.
function festoon(p, q, sag, colors = garland, step = 0.45) {
  const n = Math.max(2, Math.round(Math.hypot(...sub(q, p)) / step)),
    points = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      return add(lerp(p, q, t), [0, -4 * sag * t * (1 - t), 0]);
    });
  const across = unit(cross(sub(q, p), [0, 1, 0])),
    r = 0.012;
  loft(
    points.map((c) => [
      add(c, [0, r, 0]),
      add(c, add(scale(across, -r), [0, -r, 0])),
      add(c, add(scale(across, r), [0, -r, 0])),
    ]),
    0x1d2a22,
    !hung.has(p),
    !hung.has(q),
  );
  points.forEach((c, i) => {
    if (i > 0 && i < n)
      bulb(add(c, [0, -0.07, 0]), 0.07, colors[i % colors.length]);
  });
}

// ── Sky ─────────────────────────────────────────────────────────────
// A box seen from inside, in bands from the glow on the horizon to the
// blue of the night.
const dusk = [
  0xf1b493, 0xe5a08f, 0xcf8e98, 0xb07f9f, 0x8f74a2, 0x7068a0, 0x585d98,
  0x46528d, 0x3a4881, 0x313f74, 0x2a3768, 0x24305d, 0x1f2a53, 0x1b254a,
  0x182143, 0x161e3d,
];
const [W, E, S, N, T] = [-230, 230, -228, 232, 232];
boundary(() =>
  unlit(() => {
    for (let i = 0; i < 21; i++) {
      const col = dusk[i] ?? 0x141b37,
        a = Math.max(24, -20 + 12 * i),
        b = -8 + 12 * i;
      if (b <= a) continue;
      poly(col, [W, a, N], [E, a, N], [E, b, N], [W, b, N]);
      poly(col, [W, a, S], [W, a, N], [W, b, N], [W, b, S]);
      poly(col, [W, a, S], [W, b, S], [E, b, S], [E, a, S]);
      poly(col, [E, a, S], [E, b, S], [E, b, N], [E, a, N]);
    }
    poly(0x131a35, [W, T, S], [W, T, N], [E, T, N], [E, T, S]);
  }),
);
background(() => {
  // The moon over the mountains, and the first stars.
  const moon = [70, 138, 226];
  for (const [r, dz, col] of [
    [13, 0, 0x7c76a6],
    [9.5, -0.5, 0xb6b3cf],
    [8, -1, 0xf4f1e2],
  ])
    face(
      col,
      ring(0, 0, 0, r, 40).map(([x, , y]) => add(moon, [x, y, dz])),
      [0, 0, -1],
      true,
    );
  chance("stars");
  for (let i = 0; i < 260; i++) {
    const a = random() * tau,
      h = 110 + random() * 110,
      d = 224,
      size = 0.25 + 0.6 * random() ** 3,
      c = [d * Math.cos(a), h, d * Math.sin(a)],
      right = [-Math.sin(a), 0, Math.cos(a)];
    face(
      pick([0xfff6d8, 0xd8e2ff, 0xffe2b0]),
      [
        add(c, scale(right, -size)),
        add(c, [0, -size, 0]),
        add(c, scale(right, size)),
        add(c, [0, size, 0]),
      ],
      scale(c, -1),
      true,
    );
  }

  // Snowy mountains all around, beyond the hills.
  chance("mountains");
  for (let i = 0; i < 44; i++) {
    const a = (i * tau) / 44 + between(-0.03, 0.03),
      w = between(0.16, 0.26),
      peak = between(55, 105),
      d = 212 + between(0, 10),
      at = (b, y, k = d) => [k * Math.cos(b), y, k * Math.sin(b)];
    const b = a + between(-0.04, 0.04),
      toward = scale(at(a, 0), -1),
      shape = (k) => [at(a - w, 8, k), at(a + w, 8, k), at(b, peak, k)];
    face(i % 2 ? 0x4b5583 : 0x424b79, shape(d), toward, true);

    // The snow on the peak, a little in front of the rock.
    const [l, r, t] = shape(d - 1);
    face(0xc9cde6, [lerp(l, t, 0.7), lerp(r, t, 0.7), t], toward, true);
  }
});

// ── Ground ──────────────────────────────────────────────────────────
// Snow, flat on the market and rising into hills around it. A grid with
// fine lines across the market and wider ones outside, so that every
// corner is shared by all its cells.
const lamps = [];

// How far a point is from the market: 1 on the edge of the flat snow.
const market = (x, z) => Math.max(Math.abs(x) / 52, Math.abs(z - 2) / 70);

function height(x, z) {
  if (Math.abs(x) === 230 || Math.abs(z - 2) === 230) return 24;
  const d = market(x, z);
  const bumps =
    3 * Math.sin(x * 0.045 + 1.3) * Math.cos(z * 0.05 - 0.4) +
    1.6 * Math.sin(x * 0.11 - z * 0.07);
  return smooth(1, 2.4, d) * (24 + bumps) + smooth(1, 1.6, d) * 0.4 * bumps;
}

const lines = (fine, far) => {
  const out = [...far.map((v) => -v).reverse()];
  for (let v = -fine; v <= fine; v += 2) out.push(v);
  return out.concat(far);
};
const xs = lines(50, [62, 76, 92, 112, 136, 166, 200, 230]),
  zs = lines(76, [88, 102, 120, 142, 168, 198, 230]).map((z) => z + 2);

function snow(x, z) {
  const lane = Math.abs(x) < 7.5 && z > -60 && z < 2,
    square = Math.abs(x) < 42 && z > 2 && z < 64;
  let color = lane || square ? [0.78, 0.8, 0.88] : [0.86, 0.89, 0.97];
  color = scale(color, 0.985 + 0.015 * Math.sin(x * 0.31 + z * 0.23));
  let glow = 0;
  for (const [lx, lz, r] of lamps)
    glow += Math.exp(-((x - lx) ** 2 + (z - lz) ** 2) / r ** 2);
  return add(color, scale([0.32, 0.16, -0.12], Math.min(1, glow)));
}

function ground() {
  boundary(() => {
    for (let j = 0; j + 1 < zs.length; j++)
      for (let i = 0; i + 1 < xs.length; i++) {
        const [x0, x1, z0, z1] = [xs[i], xs[i + 1], zs[j], zs[j + 1]];
        const p = (x, z) => [x, height(x, z), z];
        const a = p(x0, z0),
          b = p(x1, z0),
          c = p(x1, z1),
          d = p(x0, z1);
        const tone = hex(snow((x0 + x1) / 2, (z0 + z1) / 2));
        lit(tone, a, b, c);
        lit(tone, a, c, d);
      }
  });
}

// ── Huts ────────────────────────────────────────────────────────────
// A wooden hut with its front to -Z: planked walls, a pitched roof white
// with snow, the overhang over the counter, the lit shop inside and a
// string of lights under the eave. Walls and roof make one solid.
const woods = [
  [0x8a5a36, 0x7a4c2c],
  [0x7c5235, 0x6c452b],
  [0x94633c, 0x845531],
  [0x6f4a32, 0x613f2a],
];
const goods = [
  [0xd94b3f, 0xf0c75a, 0x3d8f5a],
  [0xf2e0b8, 0xc0864a, 0x8e4b2e],
  [0x6a8fd6, 0xe8e8f0, 0xd04a6a],
  [0xe9a23b, 0xb2482e, 0xf6dd94],
];

function hut(x, z, a, name) {
  chance(name);
  const [plank, seam] = pick(woods),
    shop = pick(goods),
    l = 2,
    L = 2.3,
    d = 1.3,
    h = 2.4,
    s = 0.5,
    t = 0.16,
    front = 0.9,
    back = 0.4,
    Ru = h + d * s,
    ef = h - front * s,
    eb = h - back * s;
  const levels = [0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8, 2.1, h],
    gable = [h, h + 0.22, h + 0.44, Ru];
  const P = (u, y, v) => [u, y, v];
  lamps.push([x + Math.sin(a) * (d + 1), z - Math.cos(a) * (d + 1), 3]);
  place(x, z, a, () => {
    // Front and back walls, in planks.
    for (let k = 0; k + 1 < levels.length; k++) {
      const [y0, y1] = [levels[k], levels[k + 1]],
        col = k % 2 ? seam : plank;
      face(
        col,
        [P(-l, y0, -d), P(l, y0, -d), P(l, y1, -d), P(-l, y1, -d)],
        [0, 0, -1],
      );
      face(
        col,
        [P(-l, y0, d), P(l, y0, d), P(l, y1, d), P(-l, y1, d)],
        [0, 0, 1],
      );
    }

    // The gables, in the same planks up to the ridge.
    const side = (y) => (d * (Ru - y)) / (Ru - h);
    for (const u of [-l, l]) {
      for (let k = 0; k + 1 < levels.length; k++) {
        const [y0, y1] = [levels[k], levels[k + 1]];
        face(
          k % 2 ? seam : plank,
          [P(u, y0, -d), P(u, y0, d), P(u, y1, d), P(u, y1, -d)],
          [u, 0, 0],
        );
      }
      for (let k = 0; k + 1 < gable.length; k++) {
        const [y0, y1] = [gable[k], gable[k + 1]],
          [w0, w1] = [side(y0), side(y1)],
          pts = [P(u, y0, -w0), P(u, y0, w0)];
        if (w1 > 1e-6) pts.push(P(u, y1, w1), P(u, y1, -w1));
        else pts.push(P(u, y1, 0));
        face(k % 2 ? plank : seam, pts, [u, 0, 0]);
      }
    }

    // Under the roof: the eaves along the walls, and the overhang past the
    // gables, through every corner of the planks on the slope.
    const slope = gable.slice(1, -1);
    face(
      0x5a3c28,
      [
        P(-L, ef, -d - front),
        P(L, ef, -d - front),
        P(L, h, -d),
        P(l, h, -d),
        P(-l, h, -d),
        P(-L, h, -d),
      ],
      [0, -1, 0],
    );
    face(
      0x5a3c28,
      [
        P(-L, eb, d + back),
        P(L, eb, d + back),
        P(L, h, d),
        P(l, h, d),
        P(-l, h, d),
        P(-L, h, d),
      ],
      [0, -1, 0],
    );
    for (const [u0, u1] of [
      [l, L],
      [-l, -L],
    ])
      for (const v of [-1, 1]) {
        const inner = [h, ...slope].map((y) => P(u0, y, v * side(y)));
        face(
          0x5a3c28,
          [P(u1, h, v * d), P(u1, Ru, 0), P(u0, Ru, 0), ...inner.toReversed()],
          [0, -1, 0],
        );
      }

    // The roof: snow on top, a wooden edge, and its ends.
    const top = [
      [-d - front, ef + t],
      [0, Ru + t],
      [d + back, eb + t],
    ];
    const Q = (u, v, y) => [u, y, v];
    face(
      0xe9eefa,
      [Q(-L, ...top[0]), Q(L, ...top[0]), Q(L, ...top[1]), Q(-L, ...top[1])],
      [0, 1, -0.5],
    );
    face(
      0xe9eefa,
      [Q(-L, ...top[1]), Q(L, ...top[1]), Q(L, ...top[2]), Q(-L, ...top[2])],
      [0, 1, 0.5],
    );
    face(
      0x6b462c,
      [
        Q(-L, -d - front, ef),
        Q(L, -d - front, ef),
        Q(L, -d - front, ef + t),
        Q(-L, -d - front, ef + t),
      ],
      [0, 0, -1],
    );
    face(
      0x6b462c,
      [
        Q(-L, d + back, eb),
        Q(L, d + back, eb),
        Q(L, d + back, eb + t),
        Q(-L, d + back, eb + t),
      ],
      [0, 0, 1],
    );
    for (const u of [-L, L]) {
      face(
        0xdfe5f4,
        [
          Q(u, 0, Ru + t),
          Q(u, -d - front, ef + t),
          Q(u, -d - front, ef),
          Q(u, -d, h),
          Q(u, 0, Ru),
        ],
        [u, 0, 0],
      );
      face(
        0xdfe5f4,
        [
          Q(u, 0, Ru + t),
          Q(u, d + back, eb + t),
          Q(u, d + back, eb),
          Q(u, d, h),
          Q(u, 0, Ru),
        ],
        [u, 0, 0],
      );
    }

    // The lit shop, laid 1 cm off the front wall, with the goods on its
    // shelves 1 cm further.
    face(
      0xffcf7a,
      [
        P(-1.6, 1.0, -d - 0.01),
        P(1.6, 1.0, -d - 0.01),
        P(1.6, 2.15, -d - 0.01),
        P(-1.6, 2.15, -d - 0.01),
      ],
      [0, 0, -1],
      true,
    );
    for (const y of [1.25, 1.7])
      for (let u = -1.45; u < 1.4; u += between(0.22, 0.4)) {
        const w = between(0.1, 0.2),
          hh = between(0.12, 0.3);
        face(
          pick(shop),
          [
            P(u, y, -d - 0.02),
            P(u + w, y, -d - 0.02),
            P(u + w, y + hh, -d - 0.02),
            P(u, y + hh, -d - 0.02),
          ],
          [0, 0, -1],
          true,
        );
      }

    // The counter in front of it.
    box(-1.7, 1.7, 0, 1.02, -d - 0.55, -d - 0.02, plank, false, false);
    box(-1.8, 1.8, 1.0, 1.07, -d - 0.62, -d - 0.02, seam);

    // Lights under the front eave.
    for (let k = 0; k <= 12; k++) {
      const u = -L + 0.15 + (k * (2 * L - 0.3)) / 12;
      bulb(
        P(u, ef - 0.09, -d - front + 0.08),
        0.055,
        garland[k % garland.length],
      );
    }
  });
}

// ── Trees ───────────────────────────────────────────────────────────
const needles = [0x2f5a3c, 0x2a5236, 0x356544, 0x2c573f];

// A fir of tiers with a jagged hem. Returns how far its branches reach at
// a height, to hang the decorations on: the widest point of the hem, or
// the surface of the needles along the angle a.
function fir(
  x,
  z,
  H,
  {
    tiers = 4,
    sides = 12,
    color = needles,
    frost = 0.15,
    base = 0,
    trunk = true,
    hidden = false,
  } = {},
) {
  const shape = [];
  for (let k = 0; k < tiers; k++) {
    const y0 = base + H * (0.1 + (0.72 * k) / tiers),
      r = H * 0.33 * (1 - k / (tiers + 0.7)),
      y1 = y0 + H * (k + 1 === tiers ? 0.9 - (0.72 * k) / tiers : 0.34),
      green = pick(color);
    shape.push([y0, y1, r, k * 0.4]);
    const hem = Array.from({ length: 2 * sides }, (_, i) => {
      const a = (i * tau) / (2 * sides) + k * 0.4,
        rr = i % 2 ? r * 0.82 : r;
      return [
        x + rr * Math.cos(a),
        y0 + (i % 2) * H * 0.025,
        z + rr * Math.sin(a),
      ];
    });
    const apex = [x, y1, z],
      middle = [x, y0 + H * 0.025, z];
    hem.forEach((p, i) => {
      const q = hem[(i + 1) % hem.length],
        snowy = random() < frost;
      if (hidden) return;
      lit(snowy ? 0xd9e2ee : green, p, q, apex);
      lit(0x1f3d2a, middle, q, p);
    });
  }
  if (trunk) {
    const r = H * 0.045;
    loft(
      [ring(x, base, z, r, 6), ring(x, base + H * 0.14, z, r * 0.8, 6)],
      0x4e3424,
      false,
      false,
    );
  }
  const step = tau / (2 * sides);
  return (y, a) => {
    let r = 0;
    for (const [y0, y1, rr, phase] of shape) {
      if (y < y0 || y > y1) continue;
      let hem = rr;
      if (a !== undefined) {
        // Where the ray from the axis crosses the side of the hem.
        const i = Math.floor((a - phase) / step),
          t = a - phase - i * step,
          [r0, r1] = i % 2 ? [rr * 0.82, rr] : [rr, rr * 0.82];
        hem =
          (r0 * r1 * Math.sin(step)) /
          (r0 * Math.sin(t) + r1 * Math.sin(step - t));
      }
      r = Math.max(r, (hem * (y1 - y)) / (y1 - y0));
    }
    return r;
  };
}

// A five-pointed star with a thickness, facing -Z.
function star([x, y, z], r, depth, color) {
  const tip = Array.from({ length: 10 }, (_, i) => {
    const a = Math.PI / 2 + (i * tau) / 10,
      rr = i % 2 ? r * 0.42 : r;
    return [x + rr * Math.cos(a), y + rr * Math.sin(a)];
  });
  const front = tip.map(([u, v]) => [u, v, z - depth / 2]),
    rear = tip.map(([u, v]) => [u, v, z + depth / 2]),
    cf = [x, y, z - depth / 2 - depth * 0.6],
    cr = [x, y, z + depth / 2 + depth * 0.6];
  for (let i = 0; i < 10; i++) {
    const j = (i + 1) % 10;
    face(color, [cf, front[i], front[j]], [0, 0, -1], true);
    face(color, [cr, rear[j], rear[i]], [0, 0, 1], true);
    const e = sub(front[j], front[i]);
    face(0xd9a020, [front[i], front[j], rear[j], rear[i]], [e[1], -e[0], 0]);
  }
}

const baubles = [0xd8323a, 0xf2c14e, 0x3b6fd8, 0xe8e8f4, 0xc04ad0];

// A fir dressed for Christmas: baubles, a spiral of lights and a star.
function christmasTree(
  x,
  z,
  H,
  name,
  { tiers = 5, sides = 12, balls = 14, lights = 60 } = {},
) {
  chance(name);
  const reach = fir(x, z, H, { tiers, sides, frost: 0.1 });

  // Baubles and lights hang among the needles, never wholly inside them,
  // and a light that would end wholly inside a bauble is left out.
  const hanging = [];
  for (let i = 0; i < balls; i++) {
    const y = between(0.18, 0.78) * H,
      a = random() * tau,
      size = H * between(0.018, 0.026),
      r = Math.max(reach(y) * 0.92 + H * 0.012, reach(y, a) + size * 0.3),
      c = [x + r * Math.cos(a), y, z + r * Math.sin(a)];
    hanging.push([c, size]);
    oval(c, [size, size, size], pick(baubles), 6, 4);
  }
  for (let i = 0; i < lights; i++) {
    const t = i / lights,
      y = H * (0.14 + 0.7 * t),
      a = t * tau * 6.5,
      size = H * 0.0075,
      r = Math.max(reach(y) * 0.9 + H * 0.008, reach(y, a) + size * 0.4),
      p = [x + r * Math.cos(a), y, z + r * Math.sin(a)],
      color = pick(warm);
    if (hanging.every(([c, rr]) => Math.hypot(...sub(p, c)) + size > rr))
      bulb(p, size, color);
  }

  // The star stands on the tip, which goes only into its lower notch.
  const starRadius = H * 0.055;
  unlit(() =>
    star([x, H + starRadius * 0.35, z], starRadius, H * 0.012, 0xffe27a),
  );
}

// ── Gnomes ──────────────────────────────────────────────────────────
// A Christmas gnome facing -Z: a coat, boots, a white beard, a round nose
// and a tall pointed hat with a bobble.
const coats = [0x2f6b45, 0x34508f, 0x8b2f2f, 0x6b6f7a, 0x7a4a8f];
const hats = [0xc92a2a, 0xc92a2a, 0xb3242e, 0x2d7a4a, 0x2f5fa8];

function gnome(x, z, a, size, name, y = 0) {
  chance(name);
  const coat = pick(coats),
    hat = pick(hats),
    lean = between(-0.08, 0.08);
  place(x, z, a, () => {
    const at = (u, v, w) => [u * size, y + v * size, w * size];
    const section = (height, radius, sides = 10) =>
      ring(0, y + height * size, 0, radius * size, sides);

    // Only the toes of the boots come out of the coat.
    for (const u of [-0.085, 0.085])
      oval(
        at(u, 0.04, -0.19),
        [0.08 * size, 0.06 * size, 0.13 * size],
        0x3a2a22,
        6,
        3,
      );
    loft(
      [section(-0.03, 0.27), section(0.34, 0.229), section(0.55, 0.17)],
      coat,
      false,
      false,
    );
    loft([section(0.18, 0.275), section(0.24, 0.275)], 0x2a1e18);

    // A beard spreading down over the coat; the coat and the hat go into
    // the white brim, which closes them, and the snow or the ice closes the
    // coat below. The beard covers the front of the coat above its middle
    // ring, and its upper corners end inside the brim.
    const beard = ring(0, 0, 0, 1, 10).map(([x, , z]) =>
      at(0.16 * x, 0.57, -0.14 + 0.1 * z),
    );
    loft([[at(0, 0.12, -0.3)], beard], 0xf2f2f6);
    const tip = at(lean, 1.2, 0.12);
    loft([section(0.53, 0.2), [tip]], hat, false);
    loft([section(0.5, 0.22, 12), section(0.6, 0.22, 12)], 0xf2f2f6);
    oval(
      at(0, 0.47, -0.3),
      [0.065 * size, 0.06 * size, 0.06 * size],
      0xe58c7c,
      6,
      4,
    );
    const bobbleRadius = 0.06 * size;
    oval(tip, [bobbleRadius, bobbleRadius, bobbleRadius], 0xf4f4f8, 6, 4);
  });
}

// ── Lamps and the gate ──────────────────────────────────────────────
// The points inside the lights where the strings are hung.
const hung = new Set();

// The pole ends inside the light, and the light inside the cap.
function lamp(x, z) {
  lamps.push([x, z, 4.5]);
  loft([ring(x, 0, z, 0.16, 6), ring(x, 0.45, z, 0.12, 6)], 0x1f2b26, false);
  loft(
    [ring(x, 0, z, 0.07, 6), ring(x, 3.3, z, 0.07, 6)],
    0x1f2b26,
    false,
    false,
  );
  unlit(() =>
    box(
      x - 0.16,
      x + 0.16,
      3.2,
      3.62,
      z - 0.16,
      z + 0.16,
      0xffe6a0,
      true,
      false,
    ),
  );
  loft([ring(x, 3.58, z, 0.26, 4, tau / 8), [[x, 3.9, z]]], 0x1f2b26);
  const top = [x, 3.45, z];
  hung.add(top);
  return top;
}

// The posts end inside the beam, and the beam under the snow on it.
function gate(z) {
  for (const x of [-8.6, 8.6])
    box(x - 0.25, x + 0.25, 0, 5.4, z - 0.25, z + 0.25, 0x6f4a32, false, false);
  box(-9.1, 9.1, 5.1, 5.6, z - 0.35, z + 0.35, 0x7c5235, true, false);
  box(-9.3, 9.3, 5.6, 5.72, z - 0.45, z + 0.45, 0xe9eefa);

  // A wreath with a red bow under the middle of the beam.
  const c = [0, 4.6, z - 0.45],
    R = 0.75,
    r = 0.2,
    m = 16,
    n = 6,
    rings = [];
  for (let i = 0; i <= m; i++) {
    const a = (i * tau) / m;
    rings.push(
      Array.from({ length: n }, (_, j) => {
        const b = (j * tau) / n,
          rr = R + r * Math.cos(b);
        return add(c, [rr * Math.cos(a), rr * Math.sin(a), r * Math.sin(b)]);
      }),
    );
  }
  loft(rings, (j, i) => ((j + i) % 3 ? 0x2c5a38 : 0x386b45), false, false);
  oval(add(c, [0, -R, -0.25]), [0.12, 0.12, 0.1], 0xd8323a, 6, 4);

  // The lights along the beam, but for the two inside the wreath.
  for (let k = 0; k <= 24; k++) {
    const p = [-8.9 + (k * 17.8) / 24, 5.0, z - 0.42];
    if (Math.abs(Math.hypot(p[0] - c[0], p[1] - c[1]) - R) < r) continue;
    bulb(p, 0.06, garland[k % garland.length]);
  }
}

// ── Ice rink ────────────────────────────────────────────────────────
// A stadium of ice with white boards around it, all one solid on the snow.
function rink(cx, cz, half, R) {
  const outline = (r, y) => {
    const out = [];
    for (let i = 0; i <= 12; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 12;
      out.push([cx + half + r * Math.cos(a), y, cz + r * Math.sin(a)]);
    }
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 12;
      out.push([cx - half + r * Math.cos(a), y, cz + r * Math.sin(a)]);
    }
    return out;
  };
  const outer = [
      outline(R + 0.25, 0),
      outline(R + 0.25, 0.78),
      outline(R + 0.25, 1.0),
    ],
    inner = [outline(R, 1.0), outline(R, 0.78), outline(R, 0.12)];
  loft(
    [...outer, ...inner],
    (j) => [0xe8ecf4, 0xc92a2a, 0xf2f4fa, 0xc92a2a, 0xe8ecf4][j],
    false,
    false,
  );
  const ice = inner[2],
    mid = [cx, 0.12, cz];
  ice.forEach((p, i) => {
    const q = ice[(i + 1) % ice.length],
      sheen = 0.5 + 0.5 * Math.sin(i * 0.9);
    lit(hex(lerp([0.62, 0.78, 0.9], [0.78, 0.9, 0.98], sheen)), mid, p, q);
  });
}

// ── The market ──────────────────────────────────────────────────────
const tops = { left: [], right: [] };
for (let k = 0; k < 6; k++) {
  const z = -50 + 10 * k;
  tops.left.push(lamp(-7.5, z));
  tops.right.push(lamp(7.5, z));
}
for (const [x, z] of [
  [-22, 10],
  [22, 10],
  [-22, 38],
  [22, 38],
  [-14, 58],
  [14, 58],
])
  tops[x < 0 ? "left" : "right"].push(lamp(x, z));

gate(-56);
rink(0, 24, 9, 8);
christmasTree(0, 50, 24, "great tree", {
  tiers: 7,
  sides: 16,
  balls: 60,
  lights: 200,
});

// Huts along the lane and on both sides of the square.
for (let k = 0; k < 5; k++) {
  const z = -45 + 10 * k;
  hut(-11.5, z, Math.PI / 2, `lane left ${k}`);
  hut(11.5, z, -Math.PI / 2, `lane right ${k}`);
}
for (let k = 0; k < 4; k++) {
  const z = 8 + 10 * k;
  hut(-28, z, Math.PI / 2, `square left ${k}`);
  hut(28, z, -Math.PI / 2, `square right ${k}`);
}

// Strings of lights across the lane, and from the great tree to the lamps
// of the square.
for (let k = 1; k < 6; k++) festoon(tops.left[k], tops.right[k], 0.7);
for (let k = 0; k < 5; k++) {
  festoon(tops.left[k], tops.left[k + 1], 0.4, warm);
  festoon(tops.right[k], tops.right[k + 1], 0.4, warm);
}
for (const p of [...tops.left.slice(6), ...tops.right.slice(6)]) {
  const out = unit([p[0], 0, p[2] - 50]);
  festoon(add([0, 16, 50], scale(out, 3.4)), p, 1.6);
}

// Small dressed trees between the huts and round the square.
for (let k = 0; k < 4; k++)
  for (const [x, side] of [
    [-11.5, "left"],
    [11.5, "right"],
  ])
    christmasTree(x, -40 + 10 * k, 3.6, `lane tree ${side} ${k}`, {
      tiers: 3,
      sides: 9,
      balls: 6,
      lights: 18,
    });
for (const [x, z] of [
  [-29, -1],
  [29, -1],
  [-29, 51],
  [29, 51],
  [-12, 62],
  [12, 62],
])
  christmasTree(x, z, 5, `square tree ${x} ${z}`, {
    tiers: 4,
    sides: 10,
    balls: 9,
    lights: 26,
  });

// Presents under the great tree.
chance("presents");
for (let i = 0; i < 9; i++) {
  const a = -Math.PI / 2 + between(-1.1, 1.1),
    r = between(5.5, 8),
    x = r * Math.cos(a),
    // The fourth stands behind a bigger one, not inside it.
    z = 50 + r * Math.sin(a) + (i === 3 ? 0.4 : 0),
    w = between(0.5, 0.9),
    h = between(0.4, 0.8),
    [paper, ribbon] = pick([
      [0xc92a2a, 0xf2c14e],
      [0x2f6b45, 0xe9e2c8],
      [0x3b5fb0, 0xe8e8f4],
      [0xe9e2c8, 0xc92a2a],
      [0x7a4a8f, 0xf2c14e],
    ]);
  box(x - w / 2, x + w / 2, 0, h, z - w / 2, z + w / 2, paper, false);
  box(
    x - w / 2 - 0.02,
    x + w / 2 + 0.02,
    0,
    h + 0.02,
    z - 0.06,
    z + 0.06,
    ribbon,
    false,
  );
  box(
    x - 0.06,
    x + 0.06,
    0,
    h + 0.02,
    z - w / 2 - 0.02,
    z + w / 2 + 0.02,
    ribbon,
    false,
  );
}

// Gnomes: two at the gate, along the lane, on the ice and round the tree.
for (const [x, z, a, size, name] of [
  [-6.2, -57, 0.3, 1.5, "gate left"],
  [6.2, -57, -0.3, 1.5, "gate right"],
  [-6.4, -33, 0.9, 1, "lane 1"],
  [6, -21, -1.1, 0.9, "lane 2"],
  [-5.8, -9, 1.3, 1.1, "lane 3"],
  [6.3, -44, -0.6, 1, "lane 4"],
  [-3, -2, 0.2, 0.8, "lane 5"],
  [-3.5, 4, 0.4, 1, "square 1"],
  [4, 3.5, -0.3, 1.1, "square 2"],
  [-10, 49, -1.2, 1.2, "tree 1"],
  [10, 48, 1.3, 1.2, "tree 2"],
  [-4, 39.5, 0.3, 1, "tree 3"],
  [4.5, 40, -0.4, 1, "tree 4"],
  [-23, 22, 1.6, 1, "square 3"],
  [23, 30, -1.5, 1, "square 4"],
])
  gnome(x, z, a, size, name);
for (const [x, z, a, name] of [
  [-6, 22, 0.8, "skater 1"],
  [5, 27, -2.4, "skater 2"],
  [-12, 25, 2, "skater 3"],
  [11, 21, -0.6, "skater 4"],
  [1, 19, 1.4, "skater 5"],
])
  gnome(x, z, a, 0.9, name, 0.1);

ground();

// The forest on the hills. A fir past the mountains is not drawn, but takes
// its share of chance, so that the others stay as they are. One at the
// foot of the mountains comes forward, clear of them.
chance("forest");
for (let i = 0; i < 260; i++) {
  let x = between(-185, 185),
    z = between(-185, 190);
  if (market(x, z) < 1.15) continue;
  const far = Math.hypot(x, z);
  if (far > 206 && far <= 213) [x, z] = [x, z].map((v) => (v * 203) / far);
  fir(x, z, between(7, 14), {
    tiers: 3,
    sides: 7,
    color: [0x274a3a, 0x23443a, 0x2d5240],
    frost: 0.35,
    base: height(x, z) - 0.4,
    trunk: false,
    hidden: far > 213,
  });
}

console.log(
  save(
    process.argv[2] ??
      new URL("../../docs/worlds/BRUMALIA.TXT", import.meta.url),
    520,
  ),
);
