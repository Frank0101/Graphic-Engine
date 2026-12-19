// Run with node tools/worlds/vespro.js [output.TXT]. Coordinates in metres, Y up.
// The ground lies at y = -6. Rebuilt from VESPRO.TXT: the original script is lost.
import { createWorld } from "../model.js";
import {
  colline,
  selciato,
  rami,
  foglie,
  lucciole,
  sagome,
  cipressi,
  cespugli,
  sassi,
  stelle,
} from "./data/vespro.js";

const model = createWorld("vespro", { decimals: 3 });
const { poly, disk, doubleSided, boundary, background, save } = model;

// ── Shapes ──────────────────────────────────────────────────────────
const deg = Math.PI / 180;

// Painted light. A material has four tones, from the front around to the
// left. Face k of a ring of n takes tone floor(4k / n); lids take the last.
const toneOf = (material, k, n) =>
  Array.isArray(material) ? material[Math.floor((k * 4) / n)] : material;
const lidOf = (material) => (Array.isArray(material) ? material[3] : material);

// Regular n-gon around (x, z). The first edge faces -Z.
function ring(x, z, r, y, n) {
  return Array.from({ length: n }, (_, k) => {
    const a = (-90 - 180 / n + (k * 360) / n) * deg;
    return [x + r * Math.cos(a), y, z + r * Math.sin(a)];
  });
}

// Rectangle with the same ordering as ring(…, 4).
const rect = (x0, x1, z0, z1, y) => [
  [x0, y, z0],
  [x1, y, z0],
  [x1, y, z1],
  [x0, y, z1],
];

// Walls between two rings, then the top fanned from its second point; the
// bottom too, unless it stands on the ground, which closes it.
function solid(bottom, top, material, lid = true, base = bottom[0][1] > -6) {
  const n = bottom.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    poly(toneOf(material, i, n), bottom[i], bottom[j], top[j], top[i]);
  }
  if (lid) poly(lidOf(material), ...top.slice(1), top[0]);
  if (base) poly(toneOf(material, 0, n), ...bottom.toReversed());
}

// One solid through rings stacked from the ground up, the walls between
// each pair of their own material, closed on top.
const stack = (rings, materials) =>
  rings
    .slice(1)
    .forEach((top, k) =>
      solid(rings[k], top, materials[k], k === rings.length - 2, false),
    );
const prism = (x, z, n, r0, r1, y0, y1, material, lid) =>
  solid(ring(x, z, r0, y0, n), ring(x, z, r1, y1, n), material, lid);
const box = (x0, x1, z0, z1, y0, y1, material, lid) =>
  solid(rect(x0, x1, z0, z1, y0), rect(x0, x1, z0, z1, y1), material, lid);

// Its base is closed unless it stands on the ground.
function pyramid(base, apex, material) {
  const n = base.length;
  base.forEach((p, i) =>
    poly(toneOf(material, i, n), p, base[(i + 1) % n], apex),
  );
  if (base[0][1] > -6) poly(toneOf(material, 0, n), ...base.toReversed());
}

// Upright rectangle facing -Z.
const flatZ = (col, x0, x1, y0, y1, z) =>
  poly(col, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);

// Horizontal rectangle facing up, on the ground unless y says otherwise.
const flat = (col, x0, x1, z0, z1, y = -6) =>
  poly(col, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]);

// Flat pointed arch facing -Z, height h. The sides rise to 72% of it.
function lancet(x, y, z, w, h, col) {
  const s = y + h * 0.72;
  poly(
    col,
    [x - w / 2, y, z],
    [x + w / 2, y, z],
    [x + w / 2, s, z],
    [x - w / 2, s, z],
  );
  poly(col, [x - w / 2, s, z], [x + w / 2, s, z], [x, y + h, z]);
}

// ── Sky ─────────────────────────────────────────────────────────────
// A closed box seen from inside, in horizontal bands up to the zenith.
const skyBands = [
  [-6, 0xce8551],
  [-5, 0xb86a52],
  [6, 0x975256],
  [17, 0x713e50],
  [28, 0x53344b],
  [39, 0x432f48],
  [50, 0x342b45],
  [61, 0x282740],
  [72, 0x21243b],
  [83, 0x1a2036],
  [94, 0x151b30],
  [105, 0x11172b],
  [116, 0x0d1223],
  [137],
];
const [W, E, S, N] = [-160, 160, -155, 78];
boundary(() => {
  for (let i = 0; i + 1 < skyBands.length; i++) {
    const [a, col] = skyBands[i],
      b = skyBands[i + 1][0];
    poly(col, [W, a, N], [E, a, N], [E, b, N], [W, b, N]);
    poly(col, [W, a, S], [W, a, N], [W, b, N], [W, b, S]);
    poly(col, [W, a, S], [W, b, S], [E, b, S], [E, a, S]);
    poly(col, [E, a, S], [E, b, S], [E, b, N], [E, a, N]);
  }
  poly(0x0d1223, [W, 137, S], [W, 137, N], [E, 137, N], [E, 137, S]);
});

// The setting sun behind the tree.
background(() => {
  disk(-37, 85, 76, 19, 0xefa257, 36);
  disk(-37, 84.4, 75, 17.6, 0xffcf76, 36);
});

// ── Hills ───────────────────────────────────────────────────────────
// Inward-facing ridges in two rows, cut by the sky box. The base bends 0.3 m
// towards the village under the peak.
const far = [0x46344b, 0x644052],
  near = [0x2a263c, 0x373046];
const clamp = ([x, y, z]) => [
  Math.max(W, Math.min(E, x)),
  y,
  Math.max(S, Math.min(N, z)),
];

function hill([a, b], left, middle, right, peak, flip = false) {
  [left, middle, right] = [left, middle, right].map(clamp);
  background(() => {
    if (flip) {
      poly(a, left, peak, middle);
      poly(b, middle, peak, right);
    } else {
      poly(a, left, middle, peak);
      poly(b, middle, right, peak);
    }
  });
}
colline.back.forEach(([offset, h], i) => {
  const k = i % 19,
    x = -126 + 14 * k,
    z = (i < 19 ? 67.2 : 57.2) + ((k * 3) % 4) * 1.5;
  hill(
    i < 19 ? far : near,
    [x - 23, -6, z + 0.3],
    [x, -6, z],
    [x + 23, -6, z + 0.3],
    [x + offset, h, z + 0.3],
  );
});
for (const [list, side] of [
  [colline.left, -1],
  [colline.right, 1],
])
  list.forEach(([x, offset, h], i) => {
    const z = -144 + 22 * (i % 11),
      bend = x - side * 0.3;
    hill(
      i < 11 ? far : near,
      [x, -6, z - 24],
      [bend, -6, z],
      [x, -6, z + 24],
      [x, h, z + offset],
      side > 0,
    );
  });
colline.front.forEach(([z, offset, h], i) => {
  const x = -149 + 22 * (i % 15);
  hill(
    i < 15 ? far : near,
    [x - 24, -6, z],
    [x, -6, z + 0.3],
    [x + 24, -6, z],
    [x + offset, h, z],
    true,
  );
});

// ── Materials ───────────────────────────────────────────────────────
const stone = [0x414052, 0x292a3b, 0x212437, 0x37354a],
  slate = [0x252033, 0x181b2c, 0x131525, 0x211c2a],
  trim = 0x716153,
  band = 0x544858,
  gold = 0xfac051,
  dark = 0x100f1c;

// ── Towers ──────────────────────────────────────────────────────────
// Tapering hexagonal tower of radius r, with its top at height h.
function tower(x, z, r, h) {
  prism(x, z, 6, r, r * 0.87, -6, h, stone);
  prism(x, z, 6, r * 1.1, r * 1.1, h - 1, h + 0.6, trim);
  const top = h + 0.6 + r * 3.8;
  pyramid(ring(x, z, r * 1.22, h + 0.6, 6), [x, top, z], slate);
  pyramid(ring(x, z, r * 0.12, top - 0.6, 4), [x, top + 3.4, z], gold);
  for (const s of [-1, 1])
    lancet(x + s * r * 0.31, h - 7, z - r * 0.89, r * 0.24, 4.8, gold);
  prism(x, z, 6, r, r, h - 8, h - 7, band);
  for (const s of [-1, 1])
    pyramid(ring(x + s * r, z, r * 0.27, h, 4), [x + s * r, h + 4, z], slate);
}

// ── Town wall ───────────────────────────────────────────────────────
box(-39.5, 39.5, 38, 52, -6, 7, stone);
for (let x = -36; x <= 36; x += 6) box(x - 2, x + 2, 37.5, 42.5, 6, 9, stone);
for (let x = -36; x <= 36; x += 12) tower(x, 41, 4, 20 + Math.abs(x) / 3);

// The castle behind the wall, the gate and the bridge towers.
for (const [x, z, r, h] of [
  [0, 49, 8, 43],
  [-10, 48, 5, 32],
  [10, 48, 5, 30],
  [22, 51, 4, 33],
  [-24, 50, 3, 26],
  [-10, 31, 3.8, 27],
  [10, 31, 3.8, 27],
  [-11, -9, 3.5, 18],
  [11, -9, 3.5, 18],
])
  tower(x, z, r, h);

// Two staggered rows along the street, taller towards the castle.
for (let k = 0; k < 6; k++)
  for (const s of [-1, 1])
    tower(s * (k % 2 ? 48 : 39), -28 + 14 * k, 3.6, 12 + 4 * k);

// ── Ground and street ───────────────────────────────────────────────
const ground = 0x242336,
  street = 0x413746,
  kerb = 0x997150;

// The village floor in strips of 5 m, so that the BSP has short pieces.
boundary(() => {
  for (let z = -55; z < 60; z += 5) {
    flat(ground, -54, -8, z, z + 5);
    flat(street, -8, 8, z, z + 5);
    flat(ground, 8, 54, z, z + 5);
  }
  flat(ground, -160, -54, -55, 60);
  flat(ground, 54, 160, -55, 60);
  flat(ground, -160, 160, 60, 78);
  flat(ground, -160, 160, -155, -55);
});
for (let z = -55; z < 60; z += 5) {
  flat(kerb, -8, -7.5, z, z + 5, -5.96);
  flat(kerb, 7.5, 8, z, z + 5, -5.96);
}

// The road out of the village.
flat(street, -8, 8, -110, -55, -5.98);
flat(kerb, -8, -7.5, -110, -55, -5.94);
flat(kerb, 7.5, 8, -110, -55, -5.94);

// ── Houses ──────────────────────────────────────────────────────────
// A 10 x 11 m house with its front at z0, walls up to h and a gabled roof.
// side tells where the street is (-1 to the left, 1 to the right): the side
// windows face it. Houses along the street also have carved details.
function house(x0, z0, h, side, details) {
  const x1 = x0 + 10,
    z1 = z0 + 11,
    x = x0 + 5,
    top = h + 8;

  // Two bands step out of the walls, at the first floor and at the top.
  const inner = (y) => rect(x0, x1, z0, z1, y),
    outer = (y) => rect(x0 - 0.3, x1 + 0.3, z0 - 0.25, z1 + 0.25, y);
  stack(
    [
      inner(-6),
      inner(0),
      outer(0),
      outer(0.5),
      inner(0.5),
      inner(h),
      outer(h),
      outer(h + 0.5),
    ],
    [stone, trim, trim, trim, stone, trim, trim],
  );

  // Gables and roof are thin, as the roofs of real houses.
  doubleSided(() => {
    poly(band, [x0, h, z0], [x1, h, z0], [x, top, z0]);
    poly(band, [x0, h, z1], [x, top, z1], [x1, h, z1]);
    poly(
      slate[3],
      [x0 - 1, h - 1, z0 - 0.9],
      [x0 - 1, h - 1, z1 + 0.9],
      [x, top, z1 + 0.9],
      [x, top, z0 - 0.9],
    );
    poly(
      slate[1],
      [x1 + 1, h - 1, z0 - 0.9],
      [x1 + 1, h - 1, z1 + 0.9],
      [x, top, z1 + 0.9],
      [x, top, z0 - 0.9],
    );
  });
  box(x + 2.15, x + 3.85, z0 + 6.5, z0 + 8.5, h, h + 7, stone);
  lancet(x, -6, z0 - 0.1, 3.2, 6, dark);
  for (const [u, col] of [
    [-3, gold],
    [0, dark],
    [3, gold],
  ])
    lancet(x + u, h - 5, z0 - 0.2, 1.14, 3.6, col);
  lancet(x, h + 0.6, z0 - 0.2, 1.5, 3.5, gold);
  for (const u of [x0 + 0.3, x1 - 0.3])
    box(u - 0.275, u + 0.275, z0 - 0.45, z0, -6, h + 1, slate);
  const wall = side < 0 ? x1 + 0.08 : x0 - 0.08;
  for (const u of [-3, 0, 3]) {
    const a = [wall, 1, z0 + 5.5 + u - 0.54],
      b = [wall, 1, z0 + 5.5 + u + 0.54],
      c = [wall, 4, z0 + 5.5 + u + 0.54],
      d = [wall, 4, z0 + 5.5 + u - 0.54];
    if (side < 0) poly(gold, a, b, c, d);
    else poly(gold, a, d, c, b);
  }
  if (!details) return;
  const z = z0 - 0.3;
  for (const u of [-3, 0, 3])
    flatZ(dark, x + u - 0.068, x + u + 0.068, h - 5, h - 1.8, z);
  for (const u of [-1.28, 1.28])
    flatZ(trim, x + u - 0.086, x + u + 0.086, -6, -2, z);
  disk(x, h + 1.5, z, 0.61, 0xab4f2b, 8);
}
for (const [x0, z0, h, side, details] of [
  [-22, -38.5, 12, -1, true],
  [-24, -24.5, 10, -1, true],
  [-22, -10.5, 8, -1, true],
  [-24, 3.5, 6, -1, true],
  [-36, -17.5, 12, -1],
  [-36, -0.5, 14, -1],
  [-36, 16.5, 16, -1],
  [12, -34.5, 7, 1, true],
  [14, -20.5, 12, 1, true],
  [12, -6.5, 10, 1, true],
  [14, 7.5, 8, 1, true],
  [26, -17.5, 12, 1],
  [26, -0.5, 14, 1],
  [26, 16.5, 16, 1],
])
  house(x0, z0, h, side, details);

// ── Bridge between the two towers at z = -9 ─────────────────────────
// Each half of the arch follows an ellipse centred beyond the keystone,
// in bands 2 m tall of alternating colour.
for (const s of [-1, 1]) {
  const arc = (k, lift) => [
    s * (Math.cos(k * 11.25 * deg) * 13 - 3.2),
    6 + lift + 14 * Math.sin(k * 11.25 * deg),
    -10,
  ];
  doubleSided(() => {
    for (let k = 0; k < 6; k++)
      poly(
        k % 2 ? band : trim,
        arc(k, 0),
        arc(k + 1, 0),
        arc(k + 1, 2),
        arc(k, 2),
      );
  });
  const x = s * 11;
  for (const y of [-3, 1])
    box(x - 3.65, x + 3.65, -12.25, -5.75, y, y + 0.35, trim);
}

// Banners on the bridge towers.
// Flat: save() decides which pieces are drawn on both sides.
function banner(x) {
  flatZ(0x982534, x - 1.5, x + 1.5, 4, 14, -13);
  poly(0x982534, [x + 1.5, 4, -13], [x - 1.5, 4, -13], [x, 1, -13]);
  flatZ(gold, x - 0.09, x + 0.09, 4, 12, -13.4);
  disk(x, 9, -13.5, 0.84, gold, 8);
  disk(x, 9, -13.6, 0.58, 0x982534, 8);
  flatZ(0xffeb98, x - 0.11, x + 0.11, 5, 13, -13.8);
  disk(x, 10, -13.9, 0.88, gold, 8);
  disk(x, 10, -14, 0.61, 0x8c192e, 8);
  for (const u of [-1.28, 1.28])
    flatZ(gold, x + u - 0.048, x + u + 0.048, 4, 14, -13.8);
}
banner(-8.9);
banner(8.9);

// ── Well ────────────────────────────────────────────────────────────
prism(-5, 9, 10, 3.5, 3.5, -6, -4, stone);
prism(-5, 9, 10, 3.8, 3.8, -4, -3.4, trim);
prism(-5, 9, 10, 3.1, 3.1, -3.4, -3.32, dark);
for (const x of [-8, -2]) box(x - 0.275, x + 0.275, 8.725, 9.275, -4, 1, trim);
pyramid(ring(-5, 9, 5, 1, 6), [-5, 5, 9], slate);

// ── Street lamps ────────────────────────────────────────────────────
for (let z = -41; z <= 11; z += 13)
  for (const x of [-7.9, 7.9]) {
    prism(x, z, 4, 0.6, 0.288, -6, -1, slate);
    prism(x, z, 4, 1, 0.62, -1, 0.1, trim);
    pyramid(ring(x, z, 0.68, 0, 5), [x, 2.7, z], 0xffb735);
    pyramid(
      ring(x - 0.2, z - 0.28, 0.52, 0, 4),
      [x - 0.2, 1.7, z - 0.28],
      0xffeb98,
    );
  }

// ── Paving in front of the gate ─────────────────────────────────────
const stones = [0x483e4c, 0x524653, 0x564551, 0x65505a];
[...selciato].forEach((tone, n) => {
  const x = -7.5 + 2.5 * (n % 6),
    z = -50 + 2 * Math.floor(n / 6);
  flat(stones[tone], x, x + 2.4, z, z + 1.87, -5.92);
});

// ── The luminous tree ───────────────────────────────────────────────
const bark = [0xffce5b, 0xa34c20, 0xeb872b];
for (const r of rami) {
  const [b, t] = [0, 1].map((h) =>
    [0, 1, 2].map((k) => r.slice(9 * h + 3 * k, 9 * h + 3 * k + 3)),
  );
  for (let k = 0; k < 3; k++)
    poly(bark[k], b[k], b[(k + 1) % 3], t[(k + 1) % 3], t[k]);

  // Both ends closed.
  poly(bark[0], b[2], b[1], b[0]);
  poly(bark[0], ...t);
}

// Leaves and fireflies are flat: save() draws them on both sides, unless
// something covers one side, and leaves out those inside a crown.
const leafTones = [0xcf5f20, 0xed8628, gold, 0xffeb98];
for (const [ax, cx, y, tip, z, tone] of foglie)
  poly(
    leafTones[tone],
    [ax, y + 0.25, z],
    [(ax + cx) / 2, tip, z - 1],
    [cx, y - 0.25, z],
  );

// Fireflies over the street.
for (const [x, y, z, size] of lucciole)
  poly(gold, [x, y, z], [x + size, y, z], [x + size / 2, y + size, z]);

// ── Vegetation and stones ───────────────────────────────────────────
for (const [x, z, r, y, h] of cipressi)
  pyramid(ring(x, z, r, y, 5), [x, h, z], slate);
const shrub = [0x283040, 0x191c29, 0x1c2230, 0x363341];

// Bushes are stacks of heptagonal cones.
for (const [x, z, r, y, h] of cespugli)
  pyramid(ring(x, z, r, y, 7), [x, h, z], shrub);
for (const [x0, x1, z0, z1, y0, y1] of sassi)
  box(x0, x1, z0, z1, y0, y1, stone);

// Distant trees: a large silhouette and a small one 0.2 m nearer, both
// facing the village, on the side of the gap.
background(() => {
  for (const [axis, u, gap, v, large, small] of sagome) {
    const at = (plane, along, y) =>
        axis === "x" ? [plane, y, along] : [along, y, plane],
      // Drawn in this order, the triangle faces +X, or -Z.
      facing = axis === "x" ? 1 : -1,
      tree = (...points) =>
        poly(
          0x1a1a2d,
          ...(Math.sign(gap) === facing ? points : points.reverse()),
        );
    tree(at(u, v - 6, -6), at(u, v + 6, -6), at(u, v, large));
    tree(at(u + gap, v - 3, -6), at(u + gap, v + 3, -6), at(u + gap, v, small));
  }
});

// ── Stars ───────────────────────────────────────────────────────────
// Flat on the sky, facing the village.
const starTones = [0x90839c, 0xe8c997, 0xba9988, 0xb4a2a0];
background(() => {
  for (const [axis, plane, cu, cw, hu, hw, tone] of stelle) {
    const at = (u, w) =>
      axis === "x"
        ? [plane, u, w]
        : axis === "y"
          ? [u, plane, w]
          : [u, w, plane];
    const [wm, um, wp, up] = [
      at(cu, cw - hw),
      at(cu - hu, cw),
      at(cu, cw + hw),
      at(cu + hu, cw),
    ];

    // Each wall of the box was drawn facing inwards, with its own diagonal.
    if (axis === "x")
      poly(
        starTones[tone],
        ...(plane < 0 ? [wm, um, wp, up] : [wm, up, wp, um]),
      );
    else poly(starTones[tone], um, wp, up, wm);
  }
});

// ── Road out of the village ─────────────────────────────────────────
// Added by a later routine of the original script: its rings run the other
// way round, from the back, and its tones repeat around the ring. The right
// side mirrors the left one.
// Ring drawn from the back, the other way round.
const back = (x, z, r, y, n) =>
  Array.from({ length: n }, (_, k) => {
    const a = (90 + (360 * (1 - k)) / n) * deg;
    return [x + r * Math.cos(a), y, z + r * Math.sin(a)];
  });

// Walls between two rings, their tones repeating around them, closed on
// top and, off the ground, at the bottom.
function walls(bottom, top, colors, step = colors.length) {
  bottom.forEach((b, k) => {
    const j = (k + 1) % bottom.length;
    poly(colors[k % step], b, top[k], top[j], bottom[j]);
  });
  poly(colors[0], ...top.toReversed());
  if (bottom[0][1] > -6) poly(colors[0], ...bottom);
}
const cone = (base, apex, colors) => {
  base.forEach((b, k) =>
    poly(colors[k % colors.length], b, apex, base[(k + 1) % base.length]),
  );
  poly(colors[0], ...base);
};
for (const s of [-1, 1]) {
  const x = s * 10,
    z = -107;
  walls(back(x, z, 3.8, -6, 6), back(x, z, 3.3, 14, 6), stone);
  for (const y of [-5, 8, 14])
    walls(back(x, z, 4, y, 6), back(x, z, 4, y + 0.7, 6), [trim, band]);
  cone(back(x, z, 4.2, 14.7, 6), [x, 26.7, z], slate.slice(0, 3));
  cone(back(x, z, 0.4, 26.7, 6), [x, 29.7, z], [gold]);

  // Half of the arch over the road, mirrored on the right.
  const arc = (k, r) => {
    const a = (180 - 15 * k) * deg;
    return [-s * r * Math.cos(a), 5 + r * Math.sin(a), -106];
  };
  doubleSided(() => {
    for (let k = 0; k < 6; k++)
      poly(
        k % 2 ? band : trim,
        arc(k, 7),
        arc(k + 1, 7),
        arc(k + 1, 8.5),
        arc(k, 8.5),
      );
  });

  // Lamps along the road.
  for (const lz of [-72, -88, -102]) {
    const lx = s * 7.9;
    walls(back(lx, lz, 0.6, -6, 4), back(lx, lz, 0.3, -1, 4), stone);
    walls(back(lx, lz, 1, -1, 4), back(lx, lz, 0.65, 0, 4), [trim]);
    cone(back(lx, lz, 0.68, 0, 5), [lx, 2.7, lz], [0xffb735, 0xffeb98]);
  }
}

// ── Gate ────────────────────────────────────────────────────────────
box(-10.5, 10.5, 26.5, 35.5, -6, 22, stone);
lancet(0, -6, 26, 12, 21, dark);
lancet(0, -6, 25.8, 9.6, 18, 0x753d36);
lancet(0, -6, 25.6, 8.6, 17, dark);

// Rose window with eight small stars.
disk(0, 17, 25, 3, gold, 12);
disk(0, 17, 24.8, 2.4, 0x9f3d32, 12);
for (let k = 0; k < 8; k++) {
  const a = (90 - 45 * k) * deg;
  disk(1.6 * Math.cos(a), 17 + 1.6 * Math.sin(a), 24.5, 0.53, 0xffeb98, 5);
}

console.log(
  save(
    process.argv[2] ?? new URL("../../docs/worlds/VESPRO.TXT", import.meta.url),
    570,
  ),
);
