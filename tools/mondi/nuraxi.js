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
// Stone courses: a thin band of mortar, then a course of blocks. A block
// spans from s to e along its face and is drawn from its bottom corner at s,
// along the bottom first (A) or up first (B), whichever faces outwards.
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
const corners = (at, s, e, y0, y1, A) =>
  order(A).map(([i, j]) => at(i ? e : s, j ? y1 : y0));
// A raised block stands out of the wall: a front face, its corners set in
// from the sides by a share of the width (side) and from the top and bottom
// by 0.05 to 0.17 m, standing out by depth square to a wall battered by tilt,
// and four bevels shaded by their place around it.
function stone(at, s, e, ym, yt, A, front, { depth, side, tilt = 0 }) {
  const out = order(A).map(([i, j]) => {
    const u = i
        ? e - (e - s) * between(...side)
        : s + (e - s) * between(...side),
      y = j ? yt - between(0.05, 0.17) : ym + between(0.05, 0.17),
      t = between(...depth) / Math.hypot(1, tilt);
    return at(u, y + t * tilt, t);
  });
  const base = corners(at, s, e, ym, yt, A);
  poly(front, ...out);
  [-19, -9, 20, 8].forEach((d, i) => {
    const j = (i + 1) % 4;
    poly(lit(front, d), base[i], base[j], out[j], out[i]);
  });
}
// One course of a tower side, light brighter or darker: mortar, then a
// raised or flush block. A door leaves the side empty; a lintel above it has
// no mortar.
function course(at, a0, a1, yb, yt, kind, light, tilt) {
  if (kind === "door") return;
  const ym = yb + 0.09 * (yt - yb);
  if (kind !== "lintel")
    poly(lit(roll(0x192a2d, 34), light), ...corners(at, a0, a1, yb, ym, true));
  const block = lit(roll(0x344548, 31), light);
  if (kind)
    stone(at, a0, a1, ym, yt, true, block, {
      depth: [0.04, 0.31],
      side: [0.04, 0.125],
      tilt,
    });
  else poly(block, ...corners(at, a0, a1, ym, yt, true));
}
// Round tower of n sides, battered up to top, its radius shrinking to 59.5%.
// raised(course, side) tells which blocks stand out, or "door" and "lintel".
// Every tower is lit from the same side, the sides facing 192 degrees the
// brightest.
function tower(x, z, r0, top, n, courses, raised) {
  const light = (k) =>
    Math.round(21 * Math.cos(((180 / n) * (2 * k + 2) - 192) * deg));
  const h = (top + 6) / courses,
    R = (y) => r0 * (1 - (0.405 * (y + 6)) / (top + 6));
  const at = (a, y, out = 0) => [
    x + (R(y) + out) * Math.cos(a * deg),
    y,
    z + (R(y) + out) * Math.sin(a * deg),
  ];
  for (let c = 0; c < courses; c++) {
    chance(`tower ${x} ${z} course ${c}`);
    for (let k = 0; k < n; k++) {
      const a0 = (180 / n) * (2 * k + 1);
      course(
        at,
        a0,
        a0 + 360 / n,
        -6 + c * h,
        -6 + (c + 1) * h,
        raised(c, k),
        light(k),
        (0.405 * r0) / (top + 6),
      );
    }
  }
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
      lit(roll(0x0f1e20, 21), light(k)),
      rim(a0, top, rt),
      rim(a1, top, rt),
      rim(a0, top, rt + 2),
      rim(a1, top, rt + 2),
    );
    quad(
      lit(roll(0x566567, 21), light(k)),
      rim(a0, top, rt + 2),
      rim(a1, top, rt + 2),
      rim(a0, top + 0.85, rt + 2),
      rim(a1, top + 0.85, rt + 2),
    );
    quad(
      lit(roll(0x303f41, 23), light(k)),
      rim(a0, top + 0.85, rt + 2),
      rim(a1, top + 0.85, rt + 2),
      rim(a0, top + 2, rt + 1.85),
      rim(a1, top + 2, rt + 1.85),
    );
    quad(
      lit(roll(0x6e7d7f, 21), light(k)),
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
// Facing away from the centre of the nuraghe, judged at the start of a side.
const outward = (x, z, n) => (c, k) => {
  const a = (180 / n) * (2 * k + 1) * deg;
  return Math.cos(a) * x + Math.sin(a) * (z - 107) > 0;
};
// The main tower opens towards the gate in its side 14.
const keep = (c, k) => {
  if (k === 14 && c < 4) return "door";
  if (k === 14 && c === 4) return "lintel";
  return c < 6 || c > 10;
};
doubleSided(() => tower(0, 110, 16, 34, 20, 24, keep));
for (const s of [-1, 1]) {
  const front = outward(s * 21, 89, 16),
    back = outward(s * 21, 125, 16);
  tower(s * 21, 89, 14, 16, 16, 14, (c, k) => c > 10 || front(c, k));
  tower(s * 21, 125, 14, 18, 16, 14, (c, k) => c > 9 || back(c, k));
}

// Curtain walls. A face lies along x or z with its outside towards outward;
// battered faces lean inwards by lean metres per metre. layout(course) gives
// the spans of mortar and the blocks, flush or raised, each as [s, e] along
// the face. Inner faces are darker.
function wall({
  along,
  fixed,
  outward,
  lean = 0,
  top,
  courses,
  layout,
  inner,
}) {
  const [joint, block, range] = inner
    ? [0x112124, 0x243437, 20]
    : [0x1a2a2d, 0x2d3d40, 21];
  const h = (top + 6) / courses;
  const at = (u, y, out = 0) => {
    const w = fixed + outward * (out - lean * (y + 6));
    return along === "x" ? [u, y, w] : [w, y, u];
  };
  const facing = (s, e) =>
    (along === "x" ? -1 : 1) * Math.sign(e - s) * outward > 0;
  for (let c = 0; c < courses; c++) {
    chance(`wall ${along} ${fixed} course ${c}`);
    const yb = -6 + c * h,
      ym = yb + 0.075 * h,
      yt = yb + h;
    const { mortar, blocks } = layout(c);
    for (const [s, e] of mortar)
      poly(joint, ...corners(at, s, e, yb, ym, facing(s, e)));
    for (const [s, e, raised] of blocks)
      if (raised)
        stone(at, s, e, ym, yt, facing(s, e), roll(block, range), {
          depth: [0.09, 0.33],
          side: [0.035, 0.115],
          tilt: lean,
        });
      else poly(roll(block, range), ...corners(at, s, e, ym, yt, facing(s, e)));
  }
}
// Blocks of width w from s for n blocks, towards e, all flush or all raised.
const run = (s, w, n, raised) =>
  Array.from({ length: n }, (_, k) => [s + k * w, s + (k + 1) * w, raised]);
// Battered curtain from a to b: nine blocks a course, the outer ones flush,
// the courses staggered by 0.47 of a block.
const battered = (a, b) => (c) => {
  const w = (b - a) / 9;
  return {
    mortar: [[a, b]],
    blocks:
      c % 2
        ? [
            [a, a + 1.47 * w],
            ...run(a + 1.47 * w, w, 6, true),
            [a + 7.47 * w, a + 8.47 * w],
            [a + 8.47 * w, b],
          ]
        : [[a, a + w], ...run(a + w, w, 7, true), [b - w, b]],
  };
};
const plain = (a, b) => () => ({ mortar: [[a, b]], blocks: [[a, b]] });
// Front wall, built from the middle outwards: blocks of 3.6 m beside the
// gate, three of them raised outside, and of 4.2 m above it, six raised.
// Courses 8 and 9 keep flush the blocks with the arrow slits.
const gate = (raisedFront) => (c) => {
  const [g, w] = c < 5 ? [3, 3.6] : [0, 4.2],
    raised = c === 8 || c === 9 ? 1 : 3;
  const half = (d) => [
    ...run(d * g, d * w, raised, raisedFront),
    ...run(d * (g + raised * w), d * w, 5 - raised, false),
  ];
  return {
    mortar: [
      [-g, -21],
      [g, 21],
    ],
    blocks: [...half(-1), ...half(1)],
  };
};
wall({
  along: "x",
  fixed: 85,
  outward: -1,
  top: 11.464,
  courses: 11,
  layout: gate(true),
});
wall({
  along: "x",
  fixed: 92.6,
  outward: 1,
  top: 11.464,
  courses: 11,
  layout: gate(false),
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
  wall({
    along: "z",
    fixed: s * 28,
    outward: s,
    lean: 0.26,
    top: 10.8,
    courses: 10,
    layout: battered(89, 125),
  });
  wall({
    along: "z",
    fixed: s * 18,
    outward: -s,
    top: 10.8,
    courses: 10,
    layout: plain(89, 125),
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
wall({
  along: "x",
  fixed: 136,
  outward: 1,
  lean: 0.26,
  top: 10.8,
  courses: 10,
  layout: battered(-21, 21),
});
wall({
  along: "x",
  fixed: 126,
  outward: -1,
  top: 10.8,
  courses: 10,
  layout: plain(-21, 21),
  inner: true,
});
poly(
  0x4f5f62,
  [-21, 10.8, 136 - 0.26 * 16.8],
  [-21, 10.8, 126],
  [21, 10.8, 126],
  [21, 10.8, 136 - 0.26 * 16.8],
);

// Arrow slits in the front wall, 5 cm out of it so that they are not lost
// in the wall.
for (const x of [-15, -11, -7, 7, 11, 15])
  poly(
    0x1f1820,
    [x - 0.34, 6.7, 84.95],
    [x + 0.34, 6.7, 84.95],
    [x + 0.34, 8.7, 84.95],
    [x - 0.34, 8.7, 84.95],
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
