import { createWorld, tau } from "../model.js";

const { boundary, background, box, disk, local, panel, paving, poly, save } =
  createWorld("albaris");
const ivory = 0xefcd99,
  limestone = 0xd9b37e,
  amber = 0xbd8e62,
  dusk = 0x776478,
  blue = 0x525670,
  gold = 0xf4bc69,
  cream = 0xffe4ae,
  violet = 0x514960;

const block = (x, y, z, w, h, d, c = limestone, s = amber, t = ivory) =>
  box(x, y, z, w, h, d, c, s, t);

function tiers(x, z, levels, n, colors, phase = Math.PI / 4) {
  const at = ([y, r], i) => [
    x + r * Math.cos(phase + (i * tau) / n),
    y,
    z + r * Math.sin(phase + (i * tau) / n),
  ];
  for (let j = 0; j + 1 < levels.length; j++)
    for (let i = 0; i < n; i++) {
      const a = at(levels[j], i),
        b = at(levels[j], i + 1),
        c = at(levels[j + 1], i + 1),
        d = at(levels[j + 1], i);
      poly(colors[Math.floor((i * colors.length) / n)], a, b, c, d);
    }
  const ring = (l) => Array.from({ length: n }, (_, i) => at(l, i));
  poly(colors[0], ...ring(levels[0]).reverse());
  if (levels.at(-1)[1]) poly(colors.at(-1), ...ring(levels.at(-1)));
}

// A pointed vault profile measured from the center of its opening.
function profile(x, y, z, r, rise, i, n) {
  const t = (2 * i) / n - 1;
  return [x + t * r, y + rise * (1 - Math.abs(t)) ** 0.63, z];
}

function arch(x, y, z, r, rise, wide, depth, color = ivory, n = 16) {
  const p = (i, outer, back) =>
    profile(
      x,
      y,
      z + back * depth,
      r + outer * wide,
      rise + outer * wide,
      i,
      n,
    );
  for (let i = 0; i < n; i++) {
    const a = p(i, 0, 0),
      b = p(i + 1, 0, 0),
      c = p(i + 1, 1, 0),
      d = p(i, 1, 0);
    const e = p(i, 0, 1),
      f = p(i + 1, 0, 1),
      g = p(i + 1, 1, 1),
      h = p(i, 1, 1);
    poly(color, a, b, c, d);
    poly(amber, e, h, g, f);
    poly(dusk, a, e, f, b);
    poly(cream, d, c, g, h);
  }
  poly(amber, p(0, 0, 0), p(0, 1, 0), p(0, 1, 1), p(0, 0, 1));
  poly(amber, p(n, 0, 1), p(n, 1, 1), p(n, 1, 0), p(n, 0, 0));
}

function lancet(x, y, z, w, h, c = blue) {
  const rise = w * 0.62,
    r = w / 2,
    spring = y + h - rise;
  panel(x, y, z, w, h - rise, c);
  const center = [x, spring, z];
  for (let i = 0; i < 12; i++)
    poly(
      c,
      center,
      profile(x, spring, z, r, rise, i, 12),
      profile(x, spring, z, r, rise, i + 1, 12),
    );
}

function coloredWindow(x, y, z, w, h) {
  lancet(x, y, z, w, h, ivory);
  lancet(x, y + 0.27, z - 0.06, w - 0.46, h - 0.56, blue);
  for (const s of [-1, 1]) {
    lancet(
      x + s * w * 0.205,
      y + 0.45,
      z - 0.12,
      w * 0.275,
      h - w * 0.46,
      s === 1 ? 0xc48c66 : 0x716c88,
    );
    for (let i = 0; i < 4; i++) {
      const a = x + s * w * 0.205,
        b = y + 0.9 + ((h - w * 0.65) * i) / 4,
        r = w * 0.081;
      poly(
        i % 2 ? 0xf1c280 : 0x91a3ae,
        [a - r, b, z - 0.15],
        [a, b - r * 1.8, z - 0.15],
        [a + r, b, z - 0.15],
        [a, b + r * 1.8, z - 0.15],
      );
    }
  }
  disk(x, y + h - w * 0.57, z - 0.16, w * 0.15, gold, 12);
  disk(x, y + h - w * 0.57, z - 0.18, w * 0.084, cream, 10);
}

function pinnacle(x, y, z, r, h) {
  tiers(
    x,
    z,
    [
      [y, r],
      [y + h * 0.13, r],
      [y + h * 0.19, r * 0.68],
      [y + h * 0.59, r * 0.62],
      [y + h * 0.65, r * 0.77],
      [y + h, 0],
    ],
    4,
    [ivory, amber, limestone, cream],
  );
}

// A tall spire as on the roofs of Milan: a pinnacle crowned by a small
// gilded statue.
function spire(x, y, z, r, h) {
  pinnacle(x, y, z, r, h);
  tiers(
    x,
    z,
    [
      [y + h - 0.05, r * 0.22],
      [y + h + r * 0.2, r * 0.22],
      [y + h + r * 0.3, r * 0.3],
      [y + h + r * 1.1, r * 0.2],
      [y + h + r * 1.2, r * 0.13],
      [y + h + r * 1.45, r * 0.13],
      [y + h + r * 1.6, 0],
    ],
    6,
    [gold, cream, gold],
  );
}

function rail(x, z, length) {
  block(x, 0, z, 0.38, 0.27, length);
  block(x, 1.14, z, 0.34, 0.22, length, ivory, limestone, cream);
  for (let at = z - length / 2 + 0.5; at < z + length / 2; at += 1.05)
    tiers(
      x,
      at,
      [
        [0.27, 0.16],
        [0.5, 0.12],
        [0.81, 0.22],
        [1.14, 0.14],
      ],
      4,
      [ivory, amber],
    );
}

// The arrival court crosses a ravine through a three-span viaduct.
block(0, -13, -25, 65, 13, 50);
block(0, -2.1, 24, 14.6, 2.1, 48);
for (const z of [0, 16, 32, 48])
  for (const x of [-6, 6]) block(x, -31, z, 2.9, 31, 3.1, limestone, dusk);
for (const x of [-6, 6])
  for (const z of [8, 24, 40])
    local(x, z, Math.PI / 2, () => arch(0, -8, -0.64, 6.55, 5.6, 1.13, 1.28));
rail(-7.05, 24, 47.6);
rail(7.05, 24, 47.6);
for (const s of [-1, 1])
  for (const z of [1, 16, 32, 47]) {
    block(s * 7, 0, z, 1.65, 0.48, 1.8, ivory);
    pinnacle(s * 7, 0.42, z, 1.13, 4.8);
  }
block(0, -17, 94, 77, 17, 91);
block(0, -17, 155.75, 61, 17, 32.5);
for (const s of [-1, 1]) local(s * 38, 94, Math.PI / 2, () => rail(0, 0, 90));

const front = 87,
  rear = 151;

// Twin side aisles flank an open choir and an octagonal lantern.
for (const s of [-1, 1]) {
  block(s * 15, 0, 119, 1.4, 20, 64);
  block(s * 9.4, 16.4, 119, 1.3, 13.8, 64, limestone, dusk);
  block(s * 12.25, 19.9, 119, 5.55, 1.3, 64, ivory, amber);
  for (const z of [92, 102, 112, 122, 132, 142, 149]) {
    block(s * 15.65, 0, z, 1.6, 19, 1.65, ivory);
    block(s * 17.25, 0, z, 1.5, 12, 2.25, ivory);
    spire(s * 17.25, 11, z, 1.25, 12.5);
    local(s * 15.8, z, (s * Math.PI) / 2, () =>
      coloredWindow(0, 3, -0.05, 3.6, 10.9),
    );
    local(s * 14.27, z, (-s * Math.PI) / 2, () =>
      coloredWindow(0, 3, -0.04, 3.6, 10.9),
    );
    local(s * 10.1, z, (s * Math.PI) / 2, () =>
      coloredWindow(0, 22, -0.03, 3, 6.1),
    );
    local(s * 8.72, z, (-s * Math.PI) / 2, () =>
      coloredWindow(0, 22, -0.03, 3, 6.1),
    );

    // Flying buttresses bridge from the outer pier to the upper wall.
    local(s * 14, z, Math.PI / 2, () => {
      for (let i = 0; i < 9; i++) {
        const pt = (k, h, side) => [
          side * 0.43,
          13.3 + 11 * (k / 9) ** 0.64 + h,
          s * (4.1 - 0.92 * k),
        ];
        const p = pt(i, 0, -1),
          q = pt(i + 1, 0, -1),
          r = pt(i + 1, 0.82, -1),
          t = pt(i, 0.82, -1);
        const b = pt(i, 0, 1),
          c = pt(i + 1, 0, 1),
          d = pt(i + 1, 0.82, 1),
          e = pt(i, 0.82, 1);
        const face = (color, points) =>
          poly(color, ...(s === 1 ? points : points.reverse()));
        face(ivory, [p, q, r, t]);
        face(amber, [b, e, d, c]);
        face(cream, [t, r, d, e]);
        face(dusk, [p, b, c, q]);
        if (i === 0) face(amber, [p, t, e, b]);
        if (i === 8) face(amber, [q, c, d, r]);
      }
    });
  }
}
block(-10, 0, front, 11, 22, 1.55);
block(10, 0, front, 11, 22, 1.55);
block(0, 11.45, front, 9.1, 10.55, 1.55);
for (const [z, c] of [
  [front - 0.82, blue],
  [front + 0.82, violet],
]) {
  const turn = z > front ? Math.PI : 0;
  local(0, z, turn, () => {
    for (const s of [-1, 1]) {
      coloredWindow(s * 8.5, 4, -0.02, 4, 12.2);
      coloredWindow(s * 12.95, 5.6, -0.02, 2.15, 10.5);
    }
    disk(0, 16.65, -0.05, 3.68, ivory, 32);
    disk(0, 16.65, -0.1, 3.27, c, 32);
    for (let i = 0; i < 12; i++) {
      const t = (i * tau) / 12;
      disk(
        2.17 * Math.cos(t),
        16.65 + 2.17 * Math.sin(t),
        -0.15,
        0.66,
        gold,
        12,
      );
      disk(
        2.17 * Math.cos(t),
        16.65 + 2.17 * Math.sin(t),
        -0.19,
        0.45,
        blue,
        12,
      );
    }
    disk(0, 16.65, -0.2, 0.91, cream, 20);
  });
}
for (const s of [-1, 1])
  for (const off of [0, 0.49, 0.96]) {
    const x = s * (3.8 + off);
    block(x, 0, 85.72 - off * 0.38, 0.46, 7.4, 0.65, ivory);
    block(x, 6.85, 85.72 - off * 0.38, 0.68, 0.4, 0.89, cream);
  }
arch(0, 6.9, 85.2, 3.53, 4.5, 0.58, 0.62);
arch(0, 6.9, 84.96, 4.18, 5.09, 0.42, 0.22, cream);
for (const s of [-1, 1])
  for (const x of [5.4, 14.35]) spire(s * x, 19.9, 86, 1.35, 15);
block(0, 21.8, 87, 31.7, 0.45, 1.63, ivory);
block(0, 0, rear, 31, 30, 1.65, 0x967680, dusk);

function roof(x, z, y, w, d, h) {
  const a = [x - w / 2, y, z - d / 2],
    b = [x + w / 2, y, z - d / 2],
    c = [x + w / 2, y, z + d / 2],
    e = [x - w / 2, y, z + d / 2];
  const p = [x, y + h, z - d / 2],
    q = [x, y + h, z + d / 2];
  poly(amber, a, b, p);
  poly(dusk, e, q, c);
  poly(blue, a, p, q, e);
  poly(0x76728a, b, c, q, p);
  poly(violet, a, e, c, b);
}
roof(0, 119, 30, 21.2, 65, 9.4);
tiers(
  0,
  124,
  [
    [36, 8],
    [39, 8],
    [40, 7.35],
    [53, 7.35],
    [54.2, 8.05],
    [55, 7.85],
    [58, 6.9],
    [61, 5.45],
    [65, 3.35],
    [68, 2.2],
    [71, 2.2],
    [71.6, 2.7],
    [72.4, 2.7],
    [73, 1.9],
    [98, 0.42],
    [98.6, 0.62],
    [99.2, 0.62],
    [99.8, 0],
  ],
  8,
  [cream, limestone, amber, dusk, blue, violet, limestone, ivory],
  Math.PI / 8,
);
for (let i = 0; i < 8; i++) {
  const a = (i * tau) / 8;
  local(0, 124, a, () => {
    coloredWindow(0, 41.2, -6.86, 3.45, 10.9);
    spire(-2.56, 54.1, -6.38, 0.74, 9);
    spire(2.56, 54.1, -6.38, 0.6, 7);
    pinnacle(0, 71.5, -2.25, 0.32, 3.2);
  });
}

// The gilded statue on top of the crossing spire.
tiers(
  0,
  124,
  [
    [99.7, 0.3],
    [100.2, 0.3],
    [100.4, 0.55],
    [102.6, 0.32],
    [102.9, 0.22],
    [103.5, 0.24],
    [103.9, 0],
  ],
  8,
  [gold, cream, gold, amber],
);

// Ribbed nave, with a warm aisle of columns and an open approach to the choir.
for (const z of [94, 104, 114, 124, 134, 144]) {
  for (const s of [-1, 1]) {
    tiers(
      s * 7.8,
      z,
      [
        [0, 0.9],
        [0.53, 0.9],
        [0.67, 0.66],
        [11.3, 0.62],
        [11.75, 0.94],
        [12.15, 0.94],
      ],
      8,
      [ivory, cream, amber, dusk],
    );
    local(s * 7.8, z + 5, Math.PI / 2, () =>
      arch(0, 11.7, -0.22, 4.1, 4.97, 0.37, 0.44, limestone, 12),
    );
  }
  arch(0, 17, z - 0.16, 8.7, 10.8, 0.32, 0.32, limestone);
}
for (let i = 0; i < 16; i++) {
  const v = (k, z) => profile(0, 17, z, 8.71, 11.13, k, 16);
  const up = ([x, y, z]) => [x, y + 0.31, z];
  const a = v(i, 87.9),
    b = v(i + 1, 87.9),
    c = v(i + 1, 150.15),
    d = v(i, 150.15);
  poly(i % 2 ? 0x9e8380 : 0x8d7580, a, d, c, b);
  poly(amber, up(a), up(b), up(c), up(d));
  poly(amber, a, b, up(b), up(a));
  poly(amber, d, up(d), up(c), c);
  if (i === 0) poly(amber, a, up(a), up(d), d);
  if (i === 15) poly(amber, b, c, up(c), up(b));
}
local(0, 150.11, 0, () => {
  for (const x of [-8, -4, 0, 4, 8]) coloredWindow(x, 12.2, -0.05, 3.25, 13.2);
});
for (const [y, w, d] of [
  [0.08, 13, 7.2],
  [0.34, 10.2, 5.9],
  [0.62, 7.6, 4.55],
])
  block(0, y, 142, w, 0.23, d, ivory, dusk, cream);
block(0, 0.9, 143, 5.2, 1.3, 1.85, ivory, amber);
block(0, 2.18, 143, 5.6, 0.27, 2.21, cream, amber, cream);

function stringcourse(x, y, z, w, depth = 0.42) {
  block(x, y, z, w, 0.25, depth, ivory, amber, cream);
  block(x, y + 0.26, z, w + 0.21, 0.15, depth + 0.14, cream, limestone, cream);
}

function gable(x, y, z, w, h) {
  const p = (t, v, d) => [x + (t * w) / 2, y + v, z + d];
  const a = p(-1, 0, 0),
    b = p(1, 0, 0),
    c = p(0, h, 0);
  const back = ([x, y, z]) => [x, y, z + 0.62];
  poly(limestone, a, b, c);
  poly(dusk, back(a), back(c), back(b));
  poly(cream, a, c, back(c), back(a));
  poly(ivory, c, b, back(b), back(c));
  poly(amber, a, back(a), back(b), b);
  spire(x, y + h, z, 0.77, 6.2);

  // Little spires climb both slopes.
  for (const t of [0.25, 0.5, 0.75])
    for (const side of [-1, 1])
      pinnacle(
        x + (side * t * w) / 2,
        y + h * (1 - t),
        z + 0.31,
        0.28,
        1.9 + (1 - t) * 1.2,
      );
}

// A broad marble facade, with layered archivolts and a screen of pinnacles.
for (const s of [-1, 1]) {
  block(s * 21, 0, 118, 10.7, 18, 63, limestone, dusk, ivory);
  roof(s * 21, 119, 18, 10.9, 64, 4.4);
  block(s * 21, 0, 86.4, 11, 20.1, 1.4, ivory, amber);
  gable(s * 21, 19.9, 85.65, 11.4, 7.6);
  gable(s * 9.66, 21.6, 85.37, 9.7, 8.6);
  for (const level of [1.1, 11.45, 19.55])
    stringcourse(s * 20.95, level, 85.54, 11.5, 0.52);
  for (const x of [17.1, 21, 24.9]) {
    coloredWindow(s * x, 10.6, 85.55, 2.75, 8);
    lancet(s * x, 1.39, 85.51, 3.3, 7.5, amber);
    lancet(s * x, 1.53, 85.44, 2.8, 6.93, 0x6f5666);
    for (const u of [-0.62, 0, 0.62])
      tiers(
        s * x + u,
        85.25,
        [
          [2, 0.18],
          [2.6, 0.28],
          [4.5, 0.24],
          [4.8, 0.09],
          [5.35, 0.15],
          [5.62, 0],
        ],
        6,
        [ivory, cream, amber],
      );
  }
  for (const x of [15.5, 19.2, 23, 26.65]) {
    block(s * x, 0, 85.71, 0.56, 21.2, 1.32, ivory, amber);
    for (const h of [3.1, 9.1, 15.3]) stringcourse(s * x, h, 84.98, 0.61, 0.18);
    spire(s * x, 19.8, 85.48, 0.89, 14 + (x % 3) * 1.4);
  }
  for (let k = 0; k < 13; k++) {
    const z = 87.3 + k * 5.1;
    spire(s * 25.8, 17.9, z, 1.1, 10.5 + (k % 3) * 1.6);
    spire(s * 14.75, 20.9, z, 0.86, 9.5 + (k % 2) * 2.2);
    spire(s * 9.35, 29.75, z, 0.61, 6.5 + (k % 3) * 0.9);

    // Small spires stand also between the great ones.
    pinnacle(s * 20.2, 18.6, z + 2.55, 0.5, 5.2);
    pinnacle(s * 12.1, 21.2, z + 2.55, 0.42, 4.4);
    local(s * 26.42, z, (s * Math.PI) / 2, () => {
      // The last bay ends at the corner: no window would fit the wall.
      if (k < 12) coloredWindow(0, 3, -0.03, 3.25, 11.8);
      for (const y of [2.65, 15.3]) stringcourse(0, y, -0.15, 4.98, 0.32);
    });
  }
}
gable(0, 21.8, 85.25, 11.4, 11.1);

// Lancets under the gable, each one kept within its slopes.
for (let i = -4; i <= 4; i++) {
  const x = i * 1.1,
    room = 11.1 * (1 - (Math.abs(x) + 0.39) / 5.7) - 1.33 - 0.25,
    h = Math.min(5.2 - 0.8 * Math.abs(i), room);
  if (h > 1) lancet(x, 23.13, 85.19, 0.78, h, dusk);
}
for (const s of [-1, 1])
  for (const x of [5.18, 7.2, 11, 13.65]) {
    block(s * x, 0, 85.46, 0.44, 21.4, 0.82, ivory, amber);
    for (const y of [2.2, 7, 12.36, 20.8])
      stringcourse(s * x, y, 85, 0.5, 0.25);
    for (const y of [8.25, 14.9])
      tiers(
        s * x,
        84.92,
        [
          [y, 0.25],
          [y + 0.14, 0.27],
          [y + 1.2, 0.24],
          [y + 1.39, 0.12],
          [y + 1.64, 0.15],
          [y + 1.84, 0],
        ],
        6,
        [limestone, cream, ivory, amber],
      );
  }

function pavingJoints(x0, x1, z0, z1, y, tile) {
  background(() => {
    for (let z = z0 + tile; z < z1; z += tile)
      paving((x0 + x1) / 2, z, x1 - x0, 0.064, y, 0xb08e77);
    for (let z = z0; z < z1; z += tile)
      for (
        let x = x0 + tile * (0.55 + (Math.round((z - z0) / tile) % 2) * 0.49);
        x < x1;
        x += tile
      ) {
        const length = Math.min(tile - 0.1, z1 - z - 0.05);
        if (length > 0)
          paving(x, z + length / 2 + 0.035, 0.061, length, y, 0xc0a087);
      }
  });
}
pavingJoints(-32.3, 32.3, -49.5, -0.12, 0.012, 3.48);
pavingJoints(-6.65, 6.65, 0.12, 47.85, 0.014, 2.72);
pavingJoints(-37.9, 37.9, 49.1, 84.45, 0.014, 3.39);
background(() => paving(0, 119.1, 17.03, 62.06, 0.009, 0x9d8382));
pavingJoints(-7.28, 7.28, 88.1, 138.1, 0.016, 2.63);
for (const s of [-1, 1])
  background(() => {
    paving(s * 4.6, 23.8, 0.27, 46.7, 0.024, 0x8c7180);
    paving(s * 1.31, 113, 0.16, 48, 0.027, gold);
  });

// The two lower districts have different silhouettes and connected streets.
const roofs = [0x76667c, 0x67627b, 0x99715b, 0x847286];
const houses = [0xd5ac79, 0xc59e79, 0xe5b988, 0xc8a29a];

function manor(x, y, z, w, d, h, style, angle = 0) {
  local(x, z, angle, () => {
    const c = houses[style],
      facing = -d / 2;
    block(0, y, 0, w, h, d, c, 0x94747a, ivory);
    roof(0, 0, y + h, w + 0.58, d + 0.43, 3.5 + style * 0.9);
    block(-w * 0.28, y + h + 0.12, d * 0.09, 0.65, 3.65, 0.69, c, dusk);
    block(-w * 0.28, y + h + 3.76, d * 0.09, 0.84, 0.32, 0.88, cream, amber);
    stringcourse(0, y + 0.61, facing, w + 0.24, 0.4);
    stringcourse(0, y + h - 0.35, facing, w + 0.24, 0.5);
    for (let j = 1; j <= 2; j++) {
      const wy = y + (j === 1 ? h * 0.28 : h * 0.6);
      for (let i = -2; i <= 2; i++) {
        const u = i * w * 0.177,
          width = w * 0.12,
          height = h * 0.23;
        lancet(u, wy, facing - 0.035, width + 0.22, height + 0.28, ivory);
        lancet(
          u,
          wy + 0.12,
          facing - 0.074,
          width,
          height - 0.14,
          roofs[style],
        );
        panel(u, wy + 0.31, facing - 0.11, 0.1, height * 0.54, cream);
        stringcourse(u, wy - 0.25, facing - 0.145, width + 0.25, 0.25);
      }
    }
    for (let i = -2; i <= 2; i++)
      lancet(
        i * w * 0.175,
        y + 0.86,
        facing - 0.12,
        w * 0.124,
        h * 0.19,
        i === 0 ? violet : amber,
      );
    for (const s of [-1, 1])
      for (const u of [-1, 0, 1]) {
        local((s * w) / 2, u * d * 0.29, (s * Math.PI) / 2, () => {
          // The upper window stays below the eave, on the wall.
          for (let j = 1; j <= 2; j++)
            lancet(
              0,
              y + h * (0.2 + 0.29 * j),
              -0.045,
              1.85,
              Math.min(2.65, h * 0.2),
              j % 2 ? dusk : blue,
            );
        });
      }

    // Corner pilasters, each crowned by a pinnacle.
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        block((sx * w) / 2, y, (sz * d) / 2, 0.7, h + 0.4, 0.7, ivory, amber);
        pinnacle((sx * w) / 2, y + h + 0.38, (sz * d) / 2, 0.42, 2.4);
      }

    // Dormers on both slopes of the roof, finials at both ends of the ridge.
    const rise = 3.5 + style * 0.9,
      eave = (w + 0.58) / 2;
    for (const v of [-1, 1])
      pinnacle(0, y + h + rise - 0.2, (v * (d + 0.43)) / 2, 0.3, 1.9);
    for (const side of [-1, 1])
      for (const v of [-d * 0.22, d * 0.22]) {
        const u = side * w * 0.2,
          top = y + h + rise * (1 - Math.abs(u) / eave);
        block(u, top - 0.9, v, 1.5, 2.2, 1.6, c, dusk, ivory);
        local(u, v, Math.PI / 2, () => roof(0, 0, top + 1.3, 1.85, 1.7, 0.9));
        local(u + side * 0.75, v, (side * Math.PI) / 2, () =>
          lancet(0, top - 0.25, -0.03, 0.8, 1.3, blue),
        );
      }

    // A balcony on the front, under the upper windows.
    const by = y + h * 0.5 - 0.35,
      bw = w * 0.62;
    block(0, by, facing - 0.55, bw, 0.2, 1.1, cream, amber, ivory);
    block(0, by + 1, facing - 1.02, bw, 0.12, 0.16, cream, amber, ivory);
    for (let u = -bw / 2 + 0.25; u <= bw / 2 - 0.25; u += 0.42)
      tiers(
        u,
        facing - 1.02,
        [
          [by + 0.2, 0.07],
          [by + 0.45, 0.1],
          [by + 0.8, 0.06],
          [by + 1, 0.08],
        ],
        4,
        [ivory, amber],
      );
  });
}

function belfry(x, y, z, r, height) {
  const shoulder = y + height;
  tiers(
    x,
    z,
    [
      [y, r],
      [y + 1.1, r * 1.1],
      [y + 1.55, r],
      [shoulder - 8, r * 0.85],
      [shoulder - 7.4, r * 0.94],
      [shoulder - 6.8, r * 0.84],
      [shoulder, r * 0.84],
      [shoulder + 0.7, r * 0.95],
      [shoulder + 1.3, r * 0.92],
      [shoulder + 5.7, r * 0.53],
      [shoulder + 11, 0],
    ],
    8,
    [ivory, amber, dusk, blue, amber, limestone, ivory, cream],
    Math.PI / 8,
  );
  for (let i = 0; i < 8; i++) {
    local(x, z, (i * tau) / 8, () => {
      coloredWindow(0, shoulder - 6.33, -r * 0.782 - 0.072, r * 0.4, 5.5);
      pinnacle(r * 0.26, shoulder - 0.02, -r * 0.79, 0.48, 3.4);
    });
  }
}

for (const s of [-1, 1]) {
  const x = s * 69,
    y = s === 1 ? -5 : -8;
  block(x, -34, 68.75, 43, 34 + y, 80.5, limestone, dusk, ivory);
  block(x, -36, 133, 46, 36 + y, 48, limestone, dusk, ivory);
  block(s * 41.5, y - 0.98, 58, 13, 1, 10, limestone, dusk, ivory);
  for (let j = 0; j < 12; j++) {
    const b = (j + 0.5) / 12;
    block(
      s * (36 + b * 12),
      (y * (j + 1)) / 12 - 0.68,
      58,
      1.04,
      0.78,
      9.38,
      limestone,
      amber,
      ivory,
    );
  }
  for (let j = 0; j < 4; j++) {
    const z = 38 + j * 14.6;
    for (const side of [-1, 1]) {
      const u = x + side * (11 + (j % 2) * 0.64);
      const style = (j + (side + 1) / 2 + (s + 1) / 2) % 4;
      manor(
        u,
        y,
        z,
        10.1 + style * 0.24,
        10.7,
        11 + style * 1.7,
        style,
        (-side * Math.PI) / 2,
      );
    }
  }
  for (let j = 0; j < 3; j++) {
    manor(
      x + s * 12,
      y,
      109 + j * 15,
      10.3,
      12.1,
      14.2 + (j % 2) * 4,
      (j + 1) % 4,
      (-s * Math.PI) / 2,
    );
    manor(
      x - s * 10,
      y,
      110 + j * 15,
      10.6,
      11.2,
      13.1 + (j % 2) * 3,
      (j + 3) % 4,
      (s * Math.PI) / 2,
    );
  }
  belfry(x - s * 11, y, 78, 4.5, s === 1 ? 30 : 35);
  belfry(x + s * 12, y, 144, 3.7, 23);
  belfry(x + s * 12, y, 35, 3.25, 22);
  pavingJoints(x - 4.9, x + 4.9, 29, 155, y + 0.02, 2.65);
  local(x, 149, 0, () => {
    for (const u of [-4.45, 4.45]) {
      block(u, y, 0, 1.75, 10, 2.25);
      pinnacle(u, y + 9.7, 0, 1.46, 6.1);
    }
    arch(0, y + 6, -1.15, 3.48, 4.7, 0.64, 2.3, cream);
  });
}

// Pilgrims can also follow the axis past the sanctuary to a third city gate.
for (const s of [-1, 1]) {
  manor(s * 25.0, 0, 159, 10.1, 11.2, 12.5, 2, (s * Math.PI) / 2);
  block(s * 7.8, 0, 170, 2.8, 14, 2.9);
  pinnacle(s * 7.8, 13.6, 170, 1.95, 9);
}
arch(0, 8.9, 168.7, 6.39, 6.1, 1.1, 2.6, ivory);
for (let i = -8; i <= 8; i++) {
  // The second viaduct passes between them.
  if (Math.abs(i) <= 1) continue;
  const x = i * 12.3;
  manor(
    x,
    -24,
    179 + (i % 2) * 4,
    10.15,
    9.1,
    12.3 + (Math.abs(i) % 4) * 2.4,
    Math.abs(i) % 4,
  );
}

// Houses and chapel roofs fill the descending ridges beyond both terraces.
for (const s of [-1, 1]) {
  for (let row = 0; row < 2; row++) {
    const x = s * (99 + row * 26),
      y = -17 - row * 13;
    block(x, -45, 93 + row * 9, 28, 45 + y, 111, 0xb9907f, 0xa18386, 0xc6a18a);
    for (let k = 0; k < 8; k++) {
      const z = 44 + k * 13.6 + row * 6;
      const style = (k + row + (s + 1) / 2) % 4;
      manor(
        x + ((k % 3) - 1) * 3.2,
        y,
        z,
        8.8 + style * 0.42,
        9.15,
        8.5 + style * 2.1,
        style,
        (0.24 + (k % 3) * 0.19) * s,
      );
    }
    belfry(x + s * 6, y, 64 + row * 29, 3.2, 19 + row * 3);
  }
  for (let z = 15; z <= 44; z += 14) {
    belfry(s * (34 + (z % 3) * 1.4), -28, z, 3.7, 17 + (z % 5) * 2);
  }
}

// Bronze standards and slanted, baked shadows frame the cathedral square.
for (const s of [-1, 1])
  for (const z of [54, 67, 79]) {
    const x = s * (19 + (z % 4) * 0.86);
    tiers(
      x,
      z,
      [
        [0, 1.1],
        [0.43, 1.1],
        [0.62, 0.67],
        [1.23, 0.58],
        [1.45, 0.78],
      ],
      8,
      [amber, ivory, cream, dusk],
    );
    tiers(
      x,
      z,
      [
        [1.4, 0.16],
        [7.2, 0.105],
        [7.44, 0.21],
        [7.9, 0],
      ],
      6,
      [amber, ivory, gold],
    );
    local(x, z, 0.16 * s, () => {
      block(0, 6.98, 0, 3.02, 0.12, 0.16, gold, amber);
      block(0, 4.57, 0, 2.55, 2.53, 0.04, 0x6b4257, 0xab775c);
      for (const u of [-1.02, 1.02])
        panel(u, 4.62, -0.04, 0.089, 2.37, 0xe5b56e);
      disk(0, 5.89, -0.045, 0.62, gold, 18);
      disk(0, 5.89, -0.06, 0.45, 0x9a5356, 18);
      disk(0, 5.89, -0.075, 0.18, cream, 14);
    });
    background(() => {
      poly(
        0xb59580,
        [x - 1, 0.023, z - 0.75],
        [x + 8.7, 0.023, z + 1.52],
        [x + 9.4, 0.023, z + 2.14],
        [x - 0.6, 0.023, z + 0.54],
      );
    });
  }

// ── Beyond the rear gate: a second viaduct and the palace plateau ────
// The axis crosses a deeper ravine to a plateau of gardens, where four
// wings close an arcaded court round a domed rotunda.
block(0, -2.1, 203, 14.6, 2.1, 62);
for (const z of [178, 194, 210, 226])
  for (const x of [-6, 6]) block(x, -70, z, 2.9, 70, 3.1, limestone, dusk);
for (const x of [-6, 6])
  for (const z of [186, 202, 218])
    local(x, z, Math.PI / 2, () => arch(0, -8, -0.64, 6.55, 5.6, 1.13, 1.28));
rail(-7.05, 203, 61.6);
rail(7.05, 203, 61.6);
pavingJoints(-6.65, 6.65, 172.3, 233.9, 0.014, 2.72);
block(0, -70, 300, 150, 70, 132);
for (const s of [-1, 1]) local(s * 75, 300, Math.PI / 2, () => rail(0, 0, 131));
local(0, 365.6, Math.PI / 2, () => rail(0, 0, 149));

// The rotunda: a drum of sixteen windows under a ribbed dome and lantern.
const dome = { x: 0, z: 300 };
const drumFace = (i) => Math.PI / 4 + ((i + 0.5) * tau) / 16;
tiers(
  dome.x,
  dome.z,
  [
    [0, 15],
    [1.2, 15.6],
    [1.8, 15],
    [22, 15],
    [23, 16.2],
    [24.5, 16.2],
    [25.5, 15.2],
    [30, 14.4],
    [35, 12.6],
    [40, 9.6],
    [44.5, 6],
    [47.5, 2.6],
    [48.5, 0],
  ],
  16,
  [ivory, limestone, amber, dusk, blue, violet, limestone, cream],
);
tiers(
  dome.x,
  dome.z,
  [
    [47.2, 2.4],
    [52, 2.4],
    [52.6, 2.9],
    [53.3, 2.9],
    [58, 0],
  ],
  8,
  [cream, ivory, amber, gold],
  Math.PI / 8,
);
for (let i = 0; i < 16; i++)
  local(dome.x, dome.z, drumFace(i) + Math.PI / 2, () => {
    const apothem = 15 * Math.cos(Math.PI / 16);
    coloredWindow(0, 6, -apothem - 0.05, 3.4, 12);
    lancet(0, 2.2, -apothem - 0.04, 2.2, 2.6, amber);
    pinnacle(0, 24.4, -apothem - 0.6, 0.7, 4.6);
  });

// Four wings close the court; towers mark the corners.
const court = { z0: 267, z1: 333, x: 40 };

function wing(x, z, length, angle) {
  local(x, z, angle, () => {
    block(0, 0, 0, 12, 19, length, limestone, dusk, ivory);
    roof(0, 0, 19, 12.6, length + 0.4, 5.2);
    for (const side of [-1, 1])
      for (let u = -length / 2 + 4.5; u < length / 2 - 3; u += 6.6)
        local((side * 12.04) / 2, u, (side * Math.PI) / 2, () => {
          coloredWindow(0, 2.4, -0.04, 2.6, 7.4);
          coloredWindow(0, 11.2, -0.04, 2.3, 5.8);
          stringcourse(0, 10.2, -0.1, 4.6, 0.3);
        });
  });
}
for (const s of [-1, 1]) {
  wing(s * court.x, 300, 78, 0);

  // A little longer than the court, so as to go into the side wings.
  wing(0, s === 1 ? court.z1 : court.z0, 68.2, Math.PI / 2);
  for (const z of [court.z0, court.z1]) belfry(s * court.x, 0, z, 5, 26);
}

// The south wing opens on the gardens through a tall gate.
for (const u of [-4.4, 4.4]) {
  block(u, 0, court.z0 - 6.4, 1.8, 16, 1.6, ivory, amber);
  pinnacle(u, 15.7, court.z0 - 6.4, 1.3, 6.4);
}
arch(0, 10.2, court.z0 - 7.15, 3.5, 4.6, 0.7, 1.4, cream);

// Arcades round the court, a column and an arch every 5 m.
for (const s of [-1, 1]) {
  for (let z = court.z0 + 9; z <= court.z1 - 9; z += 5)
    tiers(
      s * 29.5,
      z,
      [
        [0, 0.62],
        [0.4, 0.62],
        [0.55, 0.45],
        [6.6, 0.42],
        [6.9, 0.66],
        [7.2, 0.66],
      ],
      8,
      [ivory, cream, amber, dusk],
    );
  for (let z = court.z0 + 11.5; z < court.z1 - 9; z += 5)
    local(s * 29.5, z, Math.PI / 2, () =>
      arch(0, 7.2, -0.3, 2.1, 2.6, 0.34, 0.6, limestone, 10),
    );
  block(s * 31.75, 10.3, 300, 4.6, 0.5, 60, ivory, amber, cream);
}
pavingJoints(-28.5, 28.5, court.z0 + 6.2, court.z1 - 6.2, 0.016, 3.1);

// Gardens: pools, clipped hedges and rows of stone cypresses.
const water = 0x6f8fa8;

function pool(x, z, w, d) {
  block(x, 0, z, w + 1.2, 0.55, d + 1.2, ivory, amber, cream);
  block(x, 0, z, w, 0.58, d, water, 0x58748c, water);
}
pool(0, 248, 26, 9);
for (const s of [-1, 1]) {
  pool(s * 58, 270, 12, 22);
  pool(s * 58, 330, 12, 22);
  for (let z = 242; z <= 358; z += 8) {
    tiers(
      s * 49,
      z,
      [
        [0, 0.55],
        [0.6, 0.55],
        [1.2, 1.15],
        [5.5, 0.85],
        [8.6, 0],
      ],
      6,
      [0x6f7a62, 0x5b6658, 0x86906c],
    );
    tiers(
      s * 68,
      z + 4,
      [
        [0, 0.55],
        [0.6, 0.55],
        [1.1, 1],
        [4.6, 0.75],
        [7.4, 0],
      ],
      6,
      [0x6f7a62, 0x5b6658, 0x86906c],
    );
  }
  block(s * 18, 0, 248, 16, 1.1, 2.2, 0x6f7a62, 0x5b6658, 0x86906c);
  for (const z of [240, 256]) pinnacle(s * 13.5, 0, z, 1.05, 6.5);
}
pavingJoints(-7, 7, 236, court.z0 - 7.5, 0.014, 2.6);

// ── The outer ridges: two more terraces and a crest of towers ────────
for (const s of [-1, 1]) {
  for (let row = 2; row < 4; row++) {
    const x = s * (99 + row * 26),
      y = -17 - row * 13;
    block(x, -95, 96 + row * 6, 28, 95 + y, 124, 0xb9907f, 0xa18386, 0xc6a18a);
    for (let k = 0; k < 9; k++) {
      const z = 42 + k * 13.4 + row * 4;
      const style = (k + row + (s + 1) / 2) % 4;
      manor(
        x + ((k % 3) - 1) * 3.4,
        y,
        z,
        8.6 + style * 0.45,
        9.2,
        9 + style * 2.2,
        style,
        (0.2 + (k % 3) * 0.17) * s,
      );
    }
    belfry(x - s * 7, y, 58 + row * 31, 3.3, 20 + row * 2);
  }

  // A crest of towers and walls along the outer edge.
  const crest = s * 186,
    y = -56;
  block(crest, -95, 102, 12, 95 + y, 130, 0xb9907f, 0xa18386, 0xc6a18a);
  block(crest, y, 102, 2.6, 8, 128, limestone, dusk, ivory);
  for (let z = 40; z <= 164; z += 31)
    belfry(crest, y, z, 4.2, 18 + (z % 3) * 3);
}

// ── The lower town under the arrival court ───────────────────────────
block(0, -95, -87.5, 152, 55, 65, 0xb9907f, 0xa18386, 0xc6a18a);
for (const s of [-1, 1])
  local(s * 76, -87.5, Math.PI / 2, () => rail(0, -40, 64));
for (let r = 0; r < 3; r++)
  for (let i = -3; i <= 3; i++) {
    const style = (r + i + 4) % 4;
    manor(
      i * 20 + (r % 2) * 4,
      -40,
      -108 + r * 19,
      10.4 + style * 0.3,
      10.2,
      10 + style * 2 + (Math.abs(i) % 2) * 3,
      style,
      (r % 2 ? 0.08 : -0.08) * i,
    );
  }
for (const x of [-56, 0, 56]) belfry(x, -40, -64, 4, 24 + (x === 0 ? 8 : 0));
for (const s of [-1, 1])
  pavingJoints(s * 10 - 3, s * 10 + 3, -119, -56, -39.98, 2.5);

// ── The upper town beside the palace plateau ─────────────────────────
// Two rows of houses face a street on each side, reached by a stair.
for (const s of [-1, 1]) {
  const y = -12;
  block(s * 112, -95, 271, 44, 95 + y, 104, 0xb9907f, 0xa18386, 0xc6a18a);
  for (let k = 0; k < 8; k++) {
    const z = 226 + k * 13,
      style = (k + (s + 1) / 2) % 4;
    manor(s * 100, y, z, 9.6, 10.2, 11 + style * 2, style, (s * Math.PI) / 2);
    manor(
      s * 124,
      y,
      z + 5,
      9.8,
      10.4,
      12 + ((style + 1) % 4) * 2,
      (style + 2) % 4,
      (-s * Math.PI) / 2,
    );
  }
  pavingJoints(s * 112 - 4, s * 112 + 4, 220, 322, y + 0.02, 2.5);

  // Each step goes down to the terrace and into the next one.
  for (let j = 0; j < 12; j++)
    block(
      s * (75.6 + j * 1.05),
      -12.5,
      300,
      1.1,
      11.5 - j,
      8,
      limestone,
      amber,
    );
  belfry(s * 112, y, 216, 4, 26);
  belfry(s * 112, y, 326, 3.6, 22);
}

// ── Two boroughs flank the lower town ────────────────────────────────
for (const s of [-1, 1]) {
  const y = -48;
  block(s * 104, -100, -70, 40, 100 + y, 52, 0xb9907f, 0xa18386, 0xc6a18a);
  for (let k = 0; k < 4; k++) {
    const z = -88 + k * 12.5,
      style = (k + 1 + (s + 1) / 2) % 4;
    manor(s * 93, y, z, 9.4, 10, 10 + style * 2, style, (s * Math.PI) / 2);
    manor(
      s * 115,
      y,
      z + 4,
      9.4,
      10,
      11 + style * 1.5,
      (style + 3) % 4,
      (-s * Math.PI) / 2,
    );
  }
  belfry(s * 104, y, -40, 3.6, 21);
}

// ── Statues ─────────────────────────────────────────────────────────
// A robed figure with a gilded staff on a plinth, k times the size of a
// man, turned by a: it looks along -Z in its own frame.
function statue(x, y, z, a, k = 1, stone = limestone) {
  local(x, z, a, () => {
    block(0, y, 0, 1.6 * k, 1.3 * k, 1.6 * k, ivory, amber, cream);
    block(0, y + 1.3 * k, 0, 1.85 * k, 0.22 * k, 1.85 * k, cream, amber, cream);
    const f = y + 1.52 * k,
      at = (v) => f + v * k;

    // Robe, falling in folds, then chest, shoulders and head.
    tiers(
      0,
      0,
      [
        [at(0), 0.6 * k],
        [at(0.35), 0.64 * k],
        [at(1.1), 0.5 * k],
        [at(1.9), 0.4 * k],
        [at(2.45), 0.34 * k],
        [at(2.7), 0.43 * k],
        [at(2.95), 0.4 * k],
        [at(3.05), 0.13 * k],
      ],
      12,
      [stone, cream, ivory, amber],
      Math.PI / 12,
    );
    tiers(
      0,
      0,
      [
        [at(3), 0.11 * k],
        [at(3.12), 0.17 * k],
        [at(3.3), 0.19 * k],
        [at(3.5), 0.17 * k],
        [at(3.62), 0.1 * k],
        [at(3.68), 0],
      ],
      8,
      [cream, ivory, stone],
    );

    // An arm holds the staff, the other is folded on the chest.
    block(
      0.44 * k,
      at(1.9),
      -0.05 * k,
      0.16 * k,
      0.85 * k,
      0.18 * k,
      stone,
      amber,
    );
    block(
      -0.12 * k,
      at(2.1),
      -0.3 * k,
      0.5 * k,
      0.16 * k,
      0.16 * k,
      stone,
      amber,
    );
    block(
      0.56 * k,
      at(0.05),
      -0.12 * k,
      0.07 * k,
      3.95 * k,
      0.07 * k,
      gold,
      amber,
      cream,
    );
    tiers(
      0.56 * k,
      -0.12 * k,
      [
        [at(4), 0.12 * k],
        [at(4.2), 0.16 * k],
        [at(4.45), 0],
      ],
      6,
      [gold, cream],
    );
  });
}
const toAxis = (x) => (x > 0 ? -Math.PI / 2 : Math.PI / 2);

// On the parapets of both viaducts.
for (const x of [-7.05, 7.05]) {
  for (const z of [8, 24, 40]) statue(x, 1.36, z, toAxis(x), 0.9);
  for (const z of [186, 202, 218]) statue(x, 1.36, z, toAxis(x), 0.9);
}

// Round the cathedral square, and along its parapets.
for (const x of [-30, 30])
  for (const z of [55, 67, 79]) statue(x, 0, z, toAxis(x), 1.25);
for (const x of [-38, 38])
  for (let z = 54; z <= 136; z += 9) statue(x, 1.36, z, toAxis(x), 0.85);

// In the niches of the facade piers.
for (const s of [-1, 1])
  for (const x of [5.18, 7.2, 11, 13.65, 15.5, 19.2, 23, 26.65])
    for (const y of [4, 10, 16]) statue(s * x, y, 84.4, 0, 0.42, ivory);

// Round the rotunda and by the pools of the palace gardens.
for (let i = 0; i < 12; i++) {
  if (i % 3 === 0) continue;
  const t = (i * tau) / 12;
  statue(22 * Math.sin(t), 0, 300 - 22 * Math.cos(t), t + Math.PI, 1.1);
}
for (const x of [-58, 58])
  for (const z of [256, 284, 316, 344]) statue(x, 0.55, z, toAxis(x), 1.05);

// Along the parapets of the plateau.
for (const x of [-75, 75])
  for (let z = 240; z <= 360; z += 12) statue(x, 1.36, z, -toAxis(x), 0.9);
for (let x = -70; x <= 70; x += 14) statue(x, 1.36, 365.6, Math.PI, 0.9);

// Along the parapets of the lower town.
for (const x of [-76, 76])
  for (let z = -114; z <= -60; z += 9) statue(x, -38.64, z, -toAxis(x), 0.9);

// In the squares of the lower town.
for (const x of [-46, -26, 26, 46]) statue(x, -40, -64, 0, 1.15);
for (const x of [-10, 10]) statue(x, -40, -58, 0, 1.6);

// ── Sky ─────────────────────────────────────────────────────────────
// A dome of sixteen sides, warm at the horizon and blue at the zenith,
// wide enough to hold the whole map within sight of every street.
const sky = { z: 120, r: 390 };
const skyBands = [
  [-82, 0xc98a7c, 390],
  [-30, 0xf1b48c, 390],
  [10, 0xf4be8d, 390],
  [44, 0xffd39c, 390],
  [82, 0xf3ca9e, 388],
  [130, 0xdcbaae, 372],
  [184, 0xb0a6b7, 336],
  [254, 0x8594b2, 250],
  [328, 0x7089ac, 104],
];
const skyRing = (y, r) =>
  Array.from({ length: 16 }, (_, k) => {
    const a = ((-135 + 22.5 * k) * Math.PI) / 180;
    return [r * Math.cos(a), y, sky.z + r * Math.sin(a)];
  });
boundary(() => {
  for (let j = 0; j + 1 < skyBands.length; j++) {
    const a = skyRing(skyBands[j][0], skyBands[j][2]),
      b = skyRing(skyBands[j + 1][0], skyBands[j + 1][2]);
    for (let i = 0; i < 16; i++) {
      const k = (i + 1) % 16;
      poly(skyBands[j][1], a[i], b[i], b[k], a[k]);
    }
  }
  poly(0x7089ac, ...skyRing(328, 104).reverse());

  // The valley floor meets the foot of the citadel and the surrounding slopes.
  const foot = skyRing(-100, 310),
    outer = skyRing(-82, 390);
  poly(0xc98a7c, ...foot);
  for (let i = 0; i < 16; i++) {
    const j = (i + 1) % 16;
    poly(0xc98a7c, foot[i], outer[i], outer[j], foot[j]);
  }
});

// The sun, the clouds and the far hills lie against the sky. Seen from the
// arrival terrace, each keeps its look: its middle goes along the line of
// sight onto a cylinder just inside the dome, and the rest onto the plane
// there that faces the eye, so that every piece stays flat. Their order in
// depth is kept: what was nearer stays a little nearer.
const eye = [0, 1.68, -6];
const sub = (p, q) => p.map((v, k) => v - q[k]),
  dot = (p, q) => p.reduce((s, v, k) => s + v * q[k], 0);

function sight([x, y, z]) {
  const r = 368 - (200 - z) * 0.6,
    d = sub([x, y, z], eye),
    e = [eye[0], eye[2] - sky.z],
    a = d[0] ** 2 + d[2] ** 2,
    b = 2 * (e[0] * d[0] + e[1] * d[2]),
    c = e[0] ** 2 + e[1] ** 2 - r * r,
    t = (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
  return d.map((v, k) => eye[k] + t * v);
}

// A wide piece comes nearer, along the same lines of sight, until all of
// it is inside the dome.
function far(points, middle = points[0]) {
  const m = sight(middle),
    n = sub(m, eye),
    depth = dot(n, n),
    flat = points.map((p) => {
      const d = sub(p, eye);
      return d.map((v) => (v * depth) / dot(d, n));
    }),
    reach = (k) =>
      Math.max(
        ...flat.map(([x, , z]) =>
          Math.hypot(eye[0] + k * x, eye[2] + k * z - sky.z),
        ),
      );
  let k = 1;
  while (reach(k) > 372) k *= 0.99;
  return flat.map((d) => d.map((v, i) => eye[i] + k * v));
}
background(() => {
  for (const [r, z, c] of [
    [24, 186, 0xffdcaa],
    [17, 185.9, 0xffe5b4],
    [12, 185.8, 0xffedc6],
    [7.1, 185.7, 0xfff7df],
  ]) {
    const at = (i) => [
      -68 + r * Math.cos((i * tau) / 48),
      42 + r * Math.sin((i * tau) / 48),
      z,
    ];
    const [middle, ...rim] = far([
      [-68, 42, z],
      ...Array.from({ length: 48 }, (_, i) => at(i)),
    ]);
    for (let i = 0; i < 48; i++) poly(c, middle, rim[i], rim[(i + 1) % 48]);
  }

  function bank(a, y, z, w, h, color) {
    poly(
      color,
      ...far(
        [
          [a - w, y, z],
          [a - w * 0.6, y - h * 0.14, z],
          [a + w * 0.61, y - h * 0.09, z],
          [a + w, y + h * 0.11, z],
          [a + w * 0.41, y + h * 0.38, z],
          [a - w * 0.47, y + h * 0.29, z],
        ],
        [a, y, z],
      ),
    );
  }
  for (const [x, y, z, w, h, c] of [
    [-99, 49, 181, 53, 10, 0xf7d0ac],
    [64, 57, 178, 98, 10, 0xe5bab1],
    [-13, 85, 182, 85, 10, 0xcdb1bc],
    [-107, 30, 179, 52, 7, 0xffdbac],
    [97, 44, 180, 53, 12, 0xf2c1a4],
    [26, 31, 181, 96, 7, 0xffd6a5],
    [-98, 10, 175, 74, 6, 0xf9c29b],
    [97, 19, 176, 51, 11, 0xfacba0],
    [-95, -13, 172, 54, 6, 0xf6bd98],
    [82, -20, 172, 77, 7, 0xf2b491],
  ])
    bank(x, y, z, w, h, c);
  for (const [x, y, w, h, c, z] of [
    [-129, -32, 61, 43, 0xc79a9c, 194],
    [-83, -34, 53, 36, 0xcfa2a5, 193],
    [110, -32, 56, 38, 0xca9a9f, 192],
    [65, -35, 50, 28, 0xd1a1a0, 191],
    [-112, -40, 46, 24, 0xd6a69d, 181],
    [104, -43, 59, 33, 0xc99798, 184],
  ]) {
    poly(
      c,
      ...far(
        [
          [x - w, y, z],
          [x + w, y, z],
          [x + w * 0.52, y + h * 0.54, z],
          [x + w * 0.03, y + h, z],
          [x - w * 0.52, y + h * 0.54, z],
        ],
        [x, y + h / 2, z],
      ),
    );
  }
});

console.log(
  save(
    process.argv[2] ??
      new URL("../../docs/worlds/ALBARIS.TXT", import.meta.url),
    670,
  ),
);
