// Run with node tools/mondi/nuraxi.js [output.TXT]. Coordinates in metres,
// Y up, the ground at y = -6. Rebuilt from NURAXI.TXT: the original script,
// written in Python, is lost. Its triangles are drawn one by one, as it did.
import { createModel } from "../modello.js";
import { deg } from "./forme.js";
import {
  montagne,
  stelle,
  suolo,
  sentiero,
  capanne,
  recinti,
} from "./dati/nuraxi.js";

const model = createModel({ decimals: 3 });
const { poly, disk, doubleSided, save } = model;
const tri = (col, a, b, c) => poly(col, a, b, c);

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
    k = n % 19;
  if (side === 0) {
    const x = -154 + 14 * k;
    const p = [x + 24 + offset, h, plane];
    tri(a, [x, -8, plane], [x + 24, -8, plane], p);
    tri(b, [x + 24, -8, plane], [x + 48, -8, plane], p);
  } else if (side === 2) {
    const x = -154 + 14 * k;
    const p = [x + 24 + offset, h, plane];
    tri(a, [x + 24, -8, plane], [x, -8, plane], p);
    tri(b, [x + 48, -8, plane], [x + 24, -8, plane], p);
  } else {
    const z = -85 + 14 * k;
    if (side === 1) {
      const p = [plane, h, z + 24 + offset];
      tri(a, [plane, -8, z], [plane, -8, z + 24], p);
      tri(b, [plane, -8, z + 24], [plane, -8, z + 48], p);
    } else {
      const p = [plane, h, z + 24 + offset];
      tri(a, [plane, -8, z + 24], [plane, -8, z], p);
      tri(b, [plane, -8, z + 48], [plane, -8, z + 24], p);
    }
  }
});

// ── Ground ──────────────────────────────────────────────────────────
tri(0x403338, [W, -6.1, S], [E, -6.1, S], [E, -6.1, N]);
tri(0x403338, [E, -6.1, N], [W, -6.1, N], [W, -6.1, S]);

// Fields in cells of 8 m and the path to the nuraghe, each cell a little
// lighter than its base tone.
const shade = (base, d) => base + d * 0x010101;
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

// ── Chance ──────────────────────────────────────────────────────────
// The original drew the irregular details at random and its seed is lost.
// They come from a seeded generator of our own: same look, other stones.
let seed = 2003;
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (a, b) => a + (b - a) * random();
// Shades cluster in the middle of their range, as in the original.
const roll = (base, range) =>
  shade(base, Math.floor(((random() + random()) / 2) * (range + 1)));
// Lighter or darker on every channel, within 0 and 255.
const lit = (col, d) =>
  [16, 8, 0].reduce(
    (c, s) => c | (Math.max(0, Math.min(255, ((col >> s) & 255) + d)) << s),
    0,
  );
// Quad drawn the way the original did: (a, b, c) then (d, c, b).
const quad = (col, a, b, c, d) => poly(col, b, d, c, a);

// ── Nuraghe ─────────────────────────────────────────────────────────
// Stone courses: a thin band of mortar, then a course of blocks. Raised
// blocks stand out of the wall with four bevels, lit from above.
const mortar = 0x021316,
  block = 0x0c1d20;
function course(at, a0, a1, yb, yt, raised) {
  const ym = yb + 0.09 * (yt - yb);
  quad(roll(mortar, 40), at(a0, yb), at(a1, yb), at(a0, ym), at(a1, ym));
  if (!raised) {
    quad(roll(block, 80), at(a0, ym), at(a1, ym), at(a0, yt), at(a1, yt));
    return;
  }
  const front = roll(block + 0x0c0c0c, 80);
  const da = (a1 - a0) * between(0.03, 0.08),
    db = (a1 - a0) * between(0.03, 0.08);
  const b0 = at(a0 + da, ym + between(0.05, 0.22), between(0, 0.24)),
    b1 = at(a1 - db, ym + between(0.05, 0.22), between(0, 0.24)),
    t0 = at(a0 + da, yt - between(0.01, 0.16), between(0.06, 0.3)),
    t1 = at(a1 - db, yt - between(0.01, 0.16), between(0.06, 0.3));
  quad(front, b0, b1, t0, t1);
  quad(lit(front, -19), at(a0, ym), at(a1, ym), b0, b1);
  quad(lit(front, 20), t0, t1, at(a0, yt), at(a1, yt));
  quad(lit(front, 8), at(a0, ym), b0, at(a0, yt), t0);
  quad(lit(front, -9), b1, at(a1, ym), t1, at(a1, yt));
}
// Round tower of n sides, battered up to top, its radius shrinking to 59.5%.
// raised(course, side) tells which blocks stand out.
function tower(x, z, r0, top, n, courses, raised) {
  const h = (top + 6) / courses,
    R = (y) => r0 * (1 - (0.405 * (y + 6)) / (top + 6));
  const at = (a, y, out = 0) => [
    x + (R(y) + out) * Math.cos(a * deg),
    y,
    z + (R(y) + out) * Math.sin(a * deg),
  ];
  for (let c = 0; c < courses; c++)
    for (let k = 0; k < n; k++) {
      const a0 = (180 / n) * (2 * k + 1);
      course(
        at,
        a0,
        a0 + 360 / n,
        -6 + c * h,
        -5.99 + (c + 1) * h - 0.01,
        raised(c, k),
      );
    }
  // Crown: corbels, a walkway 2 m wide and a parapet.
  const rt = R(top);
  const ring = (a, y, r) => [
    x + r * Math.cos(a * deg),
    y,
    z + r * Math.sin(a * deg),
  ];
  for (let k = 0; k < n; k++) {
    const a0 = (180 / n) * (2 * k + 1),
      a1 = a0 + 360 / n,
      am = (a0 + a1) / 2,
      w = 90 / n;
    quad(
      roll(0x021113, 36),
      ring(a0, top, rt),
      ring(a1, top, rt),
      ring(a0, top, rt + 2),
      ring(a1, top, rt + 2),
    );
    quad(
      roll(0x4a595b, 45),
      ring(a0, top, rt + 2),
      ring(a1, top, rt + 2),
      ring(a0, top + 0.85, rt + 2),
      ring(a1, top + 0.85, rt + 2),
    );
    quad(
      roll(0x283739, 42),
      ring(a0, top + 0.85, rt + 2),
      ring(a1, top + 0.85, rt + 2),
      ring(a0, top + 2, rt + 1.85),
      ring(a1, top + 2, rt + 1.85),
    );
    quad(
      roll(0x627173, 44),
      ring(a0, top + 2, rt + 1.85),
      ring(a1, top + 2, rt + 1.85),
      ring(a0, top + 2, rt + 1),
      ring(a1, top + 2, rt + 1),
    );
    const c0 = ring(am - w * 0.55, top - 1.55, rt + 0.24),
      c1 = ring(am + w * 0.55, top - 1.55, rt + 0.24),
      d0 = ring(am - w * 0.54, top, rt + 1.94),
      d1 = ring(am + w * 0.54, top, rt + 1.94);
    quad(0x354446, c0, c1, d0, d1);
    doubleSided(() => {
      tri(0x293639, c0, d0, ring(am - w * 0.54, top, rt - 0.1));
      tri(0x293639, c1, d1, ring(am + w * 0.54, top, rt - 0.1));
      tri(0x202427, ring(a0, top, rt), ring(a1, top, rt), [x, top, z]);
    });
  }
}
// Facing away from the centre of the nuraghe.
const outward = (x, z, n) => (c, k) => {
  const a = ((180 / n) * (2 * k + 2) * Math.PI) / 180;
  return Math.cos(a) * x + Math.sin(a) * (z - 107) > 0;
};
doubleSided(() => tower(0, 110, 16, 34, 20, 24, (c) => c < 6 || c > 10));
for (const s of [-1, 1]) {
  const front = outward(s * 21, 89, 16),
    back = outward(s * 21, 125, 16);
  tower(s * 21, 89, 14, 16, 16, 14, (c, k) => c > 10 || front(c, k));
  tower(s * 21, 125, 14, 18, 16, 14, (c, k) => c > 9 || back(c, k));
}

// Curtain walls: flush blocks of random length in staggered courses. A face
// runs from p0 to p1 with the outside on the same side as the towers' walls,
// leaning inwards by lean metres per metre. gap leaves an opening.
function face(p0, p1, top, courses, lean, inward, gap, width) {
  const h = (top + 6) / courses,
    len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const at = (u, y) => {
    const t = u / len,
      off = lean * (y + 6);
    return [
      p0[0] + (p1[0] - p0[0]) * t + inward[0] * off,
      y,
      p0[1] + (p1[1] - p0[1]) * t + inward[1] * off,
    ];
  };
  for (let c = 0; c < courses; c++) {
    const yb = -6 + c * h,
      ym = yb + 0.075 * h,
      yt = yb + h;
    const open = gap && yt <= gap[2] + 0.01;
    const spans = open
      ? [
          [0, gap[0]],
          [gap[1], len],
        ]
      : [[0, len]];
    for (const [s0, s1] of spans) {
      quad(0x1a2a2d, at(s0, yb), at(s1, yb), at(s0, ym), at(s1, ym));
      for (let u = s0; u < s1 - 0.01; ) {
        const v = width
          ? Math.min(s1, u + width)
          : Math.min(s1, u + between(3, 5.9) * (u === s0 && c % 2 ? 0.5 : 1));
        quad(roll(0x1a2a2d, 50), at(u, ym), at(v, ym), at(u, yt), at(v, yt));
        u = v;
      }
    }
  }
}
// Front wall with the gate, between the two front towers.
face([-21, 85], [21, 85], 11.464, 11, 0, [0, 1], [18, 24, 1.938], 3.6);
face([21, 92.6], [-21, 92.6], 11.464, 11, 0, [0, -1], [18, 24, 1.938], 3.6);
quad(
  roll(0x1a2a2d, 30),
  [-21, 11.464, 85],
  [21, 11.464, 85],
  [-21, 11.464, 92.6],
  [21, 11.464, 92.6],
);
for (const x of [-3, 3]) {
  const side =
    x < 0
      ? [
          [x, 92.6],
          [x, 85],
        ]
      : [
          [x, 85],
          [x, 92.6],
        ];
  face(side[0], side[1], 1.938, 5, 0, [0, 0]);
}
quad(
  0x29393c,
  [-5, 1.938, 82.8],
  [5, 1.938, 82.8],
  [-5, 1.938, 85.2],
  [5, 1.938, 85.2],
);
quad(
  roll(0x1a2a2d, 20),
  [-3, 1.938, 85],
  [3, 1.938, 85],
  [-3, 1.938, 92.6],
  [3, 1.938, 92.6],
);
// Jambs and lintel of the gate, and a lamp above it.
for (const [x0, x1, y0, y1, z0, z1] of [
  [-4.36, -3, -6, 1.938, 83, 85],
  [3, 4.36, -6, 1.938, 83, 85],
  [-5, 5, 1.938, 3.282, 82.8, 85.2],
]) {
  const p = (x, y, z) => [x, y, z];
  const g = [0x56686c, 0x2e4044, 0x1e3034, 0x3c4e52];
  quad(
    roll(0x4d5f63, 18),
    p(x0, y0, z0),
    p(x1, y0, z0),
    p(x0, y1, z0),
    p(x1, y1, z0),
  );
  quad(g[0], p(x1, y0, z0), p(x1, y0, z1), p(x1, y1, z0), p(x1, y1, z1));
  quad(g[1], p(x1, y0, z1), p(x0, y0, z1), p(x1, y1, z1), p(x0, y1, z1));
  quad(g[2], p(x0, y0, z1), p(x0, y0, z0), p(x0, y1, z1), p(x0, y1, z0));
  quad(g[3], p(x0, y1, z0), p(x1, y1, z0), p(x0, y1, z1), p(x1, y1, z1));
}
quad(
  0xc4d6da,
  [-0.16, 2.274, 82.76],
  [0.16, 2.274, 82.76],
  [-0.16, 2.946, 82.76],
  [0.16, 2.946, 82.76],
);
// Side and back walls, their outer faces battered.
for (const s of [-1, 1]) {
  face(
    s < 0 ? [-28, 125] : [28, 89],
    s < 0 ? [-28, 89] : [28, 125],
    10.8,
    10,
    0.26,
    [-s, 0],
  );
  face(
    s < 0 ? [-18, 89] : [18, 125],
    s < 0 ? [-18, 125] : [18, 89],
    10.8,
    10,
    0,
    [0, 0],
  );
  quad(
    roll(0x1a2a2d, 30),
    [s * 18, 10.8, 89],
    [s * 23.63, 10.8, 89],
    [s * 18, 10.8, 125],
    [s * 23.63, 10.8, 125],
  );
}
face([21, 136.228], [-21, 136.228], 10.8, 10, 0.26, [0, -1]);
face([-21, 126], [21, 126], 10.8, 10, 0, [0, 0]);
quad(
  roll(0x1a2a2d, 30),
  [-21, 10.8, 126],
  [21, 10.8, 126],
  [-21, 10.8, 131.86],
  [21, 10.8, 131.86],
);

// Arrow slits in the front wall.
doubleSided(() => {
  for (const x of [-15, -11, -7, 7, 11, 15])
    quad(
      0x1f1820,
      [x - 0.34, 6.7, 85],
      [x + 0.34, 6.7, 85],
      [x - 0.34, 8.7, 85],
      [x + 0.34, 8.7, 85],
    );
});

// ── Shapes on rings ─────────────────────────────────────────────────
// Ring of n points rotated by a0 degrees, slightly irregular if jitter.
const around = (x, z, r, y, n, a0 = 0, jitter = 0) =>
  Array.from({ length: n }, (_, k) => {
    const a = (a0 + (360 * k) / n) * deg,
      rr = r * (1 + between(-jitter, jitter));
    return [x + rr * Math.cos(a), y, z + rr * Math.sin(a)];
  });
// Walls between rings and a lid, toned by facing like the original.
function frustum(bottom, top, tones, lid = true) {
  const n = bottom.length;
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n;
    quad(
      tones[Math.floor((k * tones.length) / n) % tones.length],
      bottom[k],
      bottom[j],
      top[k],
      top[j],
    );
  }
  if (lid)
    for (let k = 1; k + 1 < n; k++)
      tri(tones.at(-1), top[0], top[k], top[k + 1]);
}
const rock = [0x766055, 0x443840, 0x302c39, 0x56434a];

// ── Braziers along the path and at the gate ─────────────────────────
const flames = [0xf45823, 0xff9a28, 0xffdc69];
function brazier(x, z, y) {
  frustum(
    around(x, z, 0.9, y, 7, -90),
    around(x, z, 1.2, y + 1, 7, -90),
    [0x352a33],
  );
  for (let k = 0; k < 5; k++) {
    const u = x + between(-0.45, 0.45),
      v = z + between(-0.45, 0.45),
      col = flames[Math.floor(random() * 3)];
    const base = around(u, v, 0.51, y + 0.9, 4, 45);
    base.forEach((p, i) =>
      tri(col, p, base[(i + 1) % 4], [u, y + 0.9 + between(1.5, 3), v]),
    );
  }
  doubleSided(() => {
    for (let k = 0; k < 9; k++) {
      const u = x + between(-1.2, 1.2),
        v = z + between(-1.2, 1.2),
        w = y + between(3, 7);
      quad(
        0xffaf3d,
        [u - 0.04, w, v],
        [u + 0.04, w, v],
        [u - 0.04, w + 0.17, v],
        [u + 0.04, w + 0.17, v],
      );
    }
  });
}
for (const [x, z] of [
  [-5.8, 83],
  [5.8, 83],
  [0, 111],
])
  brazier(x, z, -6);
for (const [x, z] of [
  [-10.95, 27],
  [-12.4, 53],
  [-7.6, 73],
  [1.05, 27],
  [-0.4, 53],
  [4.4, 73],
]) {
  frustum(around(x, z, 1, -6, 6, -120), around(x, z, 0.75, -4, 6, -120), rock);
  brazier(x, z, -4);
}

// ── Standing stones ─────────────────────────────────────────────────
function menhir(x, z, top) {
  frustum(
    around(x, z, 1.7, -6, 5, -90, 0.08),
    around(x, z, 1.1, top, 5, -90, 0.12),
    rock,
  );
}
for (const s of [-1, 1])
  for (let k = 0; k < 16; k++) {
    const a = (90 - 22.5 * k) * deg;
    menhir(
      s * 36 + 9 * Math.cos(a),
      -12.84 + 9 * Math.sin(a),
      between(-3, -0.2),
    );
  }
for (const [x, z, top] of [
  [-30.87, 15.19, 10.23],
  [-30.67, 57.19, 8.95],
  [33.3, 15.19, 8.31],
  [30.4, 57.19, 5.21],
])
  menhir(x, z, top);

// ── Huts ────────────────────────────────────────────────────────────
// Round stone hut of ten sides in five courses, the door in one side, a
// conical thatch roof lighter towards the top and a chimney.
function hut(x, z, r, top, a0, door) {
  const n = 10,
    h = (top + 6) / 5;
  const at = (k, y, rr = r) => {
    const a = (a0 + 36 * k) * deg;
    return [x + rr * Math.cos(a), y, z + rr * Math.sin(a)];
  };
  const gap = Math.floor(((((door - a0) % 360) + 360) % 360) / 36);
  const sides = Array.from({ length: n }, () => roll(0x4e342b, 56));
  const tilt = [between(-0.4, 0.4), between(-0.4, 0.4)];
  doubleSided(() => {
    for (let c = 0; c < 5; c++)
      for (let k = 0; k < n; k++)
        if (k !== gap || c === 4)
          quad(
            lit(sides[k], Math.round(between(-8, 8))),
            at(k, -6 + c * h),
            at(k + 1, -6 + c * h),
            at(k, -6 + (c + 1) * h),
            at(k + 1, -6 + (c + 1) * h),
          );
    // Roof: four rings, the smallest a little off centre.
    const roof = [1.18, 0.84, 0.5, 0.08];
    const ring = (b, k) => {
      const a = (a0 + 30 * k) * deg,
        off = b === 3 ? tilt : [0, 0];
      return [
        x + off[0] + roof[b] * r * Math.cos(a),
        top + 0.24 * r * b,
        z + off[1] + roof[b] * r * Math.sin(a),
      ];
    };
    for (let k = 0; k < 12; k++) {
      const thatch = roll(0x712f0c, 80);
      for (let b = 0; b < 3; b++)
        quad(
          lit(thatch, [0, 5, 15][b] + Math.round(between(-6, 6))),
          ring(b, k),
          ring(b, k + 1),
          ring(b + 1, k),
          ring(b + 1, k + 1),
        );
    }
  });
  const peak = top + 0.72 * r;
  frustum(
    around(x + tilt[0], z + tilt[1], 0.65, peak - 0.3, 7, a0),
    around(x + tilt[0], z + tilt[1], 0.65, peak + 0.75, 7, a0),
    [0x402d30],
  );
  // Door: two jambs and a lintel, a glimmer of fire on the lintel.
  const d = door * deg,
    u = [Math.cos(d), Math.sin(d)],
    t = [-Math.sin(d), Math.cos(d)];
  const local = (rad, tan, y) => [
    x + u[0] * rad + t[0] * tan,
    y,
    z + u[1] * rad + t[1] * tan,
  ];
  const slab = (r0, r1, t0, t1, y0, y1) =>
    frustum(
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
  slab(r - 1, r + 1, -3.69, -2.33, -6, top - h);
  slab(r - 1, r + 1, 2.33, 3.69, -6, top - h);
  slab(r - 1.2, r + 1.2, -4.33, 4.33, top - h, top - h + 1.6);
  doubleSided(() =>
    quad(
      0xffc467,
      local(r + 1.24, -0.16, top - h + 0.4),
      local(r + 1.24, 0.16, top - h + 0.4),
      local(r + 1.24, -0.16, top - h + 1.2),
      local(r + 1.24, 0.16, top - h + 1.2),
    ),
  );
  frustum(
    around(x + 0.2, z + 0.2, 0.6, -5.9, 9, 0),
    around(x + 0.2, z + 0.2, 0.6, -4.4, 9, 0),
    [0x39252a],
  );
}
for (const [x, z, r, top, a0, door] of capanne) hut(x, z, r, top, a0, door);

// ── Ruined huts ─────────────────────────────────────────────────────
// A ring of wall 1.25 m thick broken down to a ragged top, open at the door.
for (const [x, z, r, n, low, high] of recinti) {
  const step = 360 / (n + 1),
    a0 = between(0, 360);
  const p = (k, rr, y) => {
    const a = (a0 + k * step) * deg;
    return [x + rr * Math.cos(a), y, z + rr * Math.sin(a)];
  };
  const tops = Array.from({ length: n + 1 }, () => between(low, high));
  const R = r + 0.625,
    I = r - 0.625;
  for (let k = 0; k < n; k++) {
    const tone = shade(0x3c2825, Math.floor(random() * 56)),
      y0 = tops[k],
      y1 = tops[k + 1];
    quad(tone, p(k, R, -6), p(k + 1, R, -6), p(k, R, y0), p(k + 1, R, y1));
    quad(
      lit(tone, -17),
      p(k + 1, I, -6),
      p(k, I, -6),
      p(k + 1, I, y1),
      p(k, I, y0),
    );
    quad(
      lit(tone, 24),
      p(k, R, y0),
      p(k + 1, R, y1),
      p(k, I, y0),
      p(k + 1, I, y1),
    );
    if (k === 0)
      quad(lit(tone, -9), p(k, I, -6), p(k, R, -6), p(k, I, y0), p(k, R, y0));
    if (k === n - 1)
      quad(
        lit(tone, -9),
        p(k + 1, R, -6),
        p(k + 1, I, -6),
        p(k + 1, R, y1),
        p(k + 1, I, y1),
      );
  }
}

// ── Dry grass ───────────────────────────────────────────────────────
const straw = [0xdf9e43, 0xbc7837, 0x926031, 0x775337];
doubleSided(() => {
  for (let k = 0; k < 601; k++) {
    const x = between(-86, 86),
      z = between(-34, 164);
    if (Math.abs(x) < 9 || (Math.abs(x) < 36 && z > 72 && z < 140)) continue;
    const w = between(0.2, 0.6),
      a = straw[Math.floor(random() * 4)],
      b = straw[Math.floor(random() * 4)];
    tri(
      a,
      [x, -6, z],
      [x + w, -6, z],
      [x + w * 0.9, -6 + between(0.4, 1), z + 0.3],
    );
    tri(
      b,
      [x, -6, z],
      [x + w, -6, z],
      [x + w * 0.8, -6 + between(0.8, 1.75), z + 0.2],
    );
  }
});

console.log(
  save(
    process.argv[2] ?? new URL("../../docs/models/NURAXI.TXT", import.meta.url),
    550,
  ),
);
