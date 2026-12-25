// Run with node tools/worlds/vespro.js [output.TXT]. Coordinates in metres, Y up.
// The ground lies at y = 0. Rebuilt from VESPRO.TXT: the original script is lost.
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

const model = createWorld("vespro");
const { poly, disk, doubleSided, boundary, unlit, background, save } = model;

// Flat details stand off what is behind them by this much for each layer. Two
// layers stay within 1 cm of the wall, so they need only one side.
const layer = 0.005;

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
function solid(bottom, top, material, lid = true, base = bottom[0][1] > 0) {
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
  if (base[0][1] > 0) poly(toneOf(material, 0, n), ...base.toReversed());
}

// Upright rectangle facing -Z.
const flatZ = (col, x0, x1, y0, y1, z) =>
  poly(col, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);

// Horizontal rectangle facing up, on the ground unless y says otherwise.
const flat = (col, x0, x1, z0, z1, y = 0) =>
  poly(col, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]);

// Flat pointed arch facing -Z, height h. The sides rise to 72% of it. On a
// tapering wall it leans back by lean metres for each one it rises.
function lancet(x, y, z, w, h, col, lean = 0) {
  const s = y + h * 0.72,
    zs = z + lean * h * 0.72;
  poly(
    col,
    [x - w / 2, y, z],
    [x + w / 2, y, z],
    [x + w / 2, s, zs],
    [x - w / 2, s, zs],
  );
  poly(col, [x - w / 2, s, zs], [x + w / 2, s, zs], [x, y + h, z + lean * h]);
}

// ── Sky ─────────────────────────────────────────────────────────────
// A closed box seen from inside, in horizontal bands up to the zenith.
const skyBands = [
  [0, 0xce8551],
  [0.3, 0xb86a52],
  [3.6, 0x975256],
  [6.9, 0x713e50],
  [10.2, 0x53344b],
  [13.5, 0x432f48],
  [16.8, 0x342b45],
  [20.1, 0x282740],
  [23.4, 0x21243b],
  [26.7, 0x1a2036],
  [30, 0x151b30],
  [33.3, 0x11172b],
  [36.6, 0x0d1223],
  [42.9],
];
const [W, E, S, N] = [-48, 48, -46.5, 23.4];
boundary(() =>
  unlit(() => {
    for (let i = 0; i + 1 < skyBands.length; i++) {
      const [a, col] = skyBands[i],
        b = skyBands[i + 1][0];
      poly(col, [W, a, N], [E, a, N], [E, b, N], [W, b, N]);
      poly(col, [W, a, S], [W, a, N], [W, b, N], [W, b, S]);
      poly(col, [W, a, S], [W, b, S], [E, b, S], [E, a, S]);
      poly(col, [E, a, S], [E, b, S], [E, b, N], [E, a, N]);
    }
    poly(0x0d1223, [W, 42.9, S], [W, 42.9, N], [E, 42.9, N], [E, 42.9, S]);
  }),
);

// The setting sun behind the tree.
background(() => {
  disk(-11.1, 27.3, 22.8, 5.7, 0xefa257, 36);
  disk(-11.1, 27.12, 22.5, 5.28, 0xffcf76, 36);
});

// ── Hills ───────────────────────────────────────────────────────────
// Inward-facing ridges in two rows, cut by the sky box. The base bends 0.09 m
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
    x = -37.8 + 4.2 * k,
    z = (i < 19 ? 20.16 : 17.16) + ((k * 3) % 4) * 0.45;
  hill(
    i < 19 ? far : near,
    [x - 6.9, 0, z + 0.09],
    [x, 0, z],
    [x + 6.9, 0, z + 0.09],
    [x + offset, h, z + 0.09],
  );
});
for (const [list, side] of [
  [colline.left, -1],
  [colline.right, 1],
])
  list.forEach(([x, offset, h], i) => {
    const z = -43.2 + 6.6 * (i % 11),
      bend = x - side * 0.09;
    hill(
      i < 11 ? far : near,
      [x, 0, z - 7.2],
      [bend, 0, z],
      [x, 0, z + 7.2],
      [x, h, z + offset],
      side > 0,
    );
  });
colline.front.forEach(([z, offset, h], i) => {
  const x = -44.7 + 6.6 * (i % 15);
  hill(
    i < 15 ? far : near,
    [x - 7.2, 0, z],
    [x, 0, z + 0.09],
    [x + 7.2, 0, z],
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
  // Shaft and collar need no lid: the collar and the roof close them.
  prism(x, z, 6, r, r * 0.87, 0, h, stone, false);
  prism(x, z, 6, r * 1.1, r * 1.1, h - 0.3, h + 0.18, trim, false);
  const top = h + 0.18 + r * 3.8;
  pyramid(ring(x, z, r * 1.22, h + 0.18, 6), [x, top, z], slate);
  pyramid(ring(x, z, r * 0.12, top - 0.18, 4), [x, top + 1.02, z], gold);

  // The windows follow the front wall, which leans back towards the top.
  const apothem = r * Math.cos(30 * deg),
    lean = (apothem * 0.13) / h,
    front = z - apothem + lean * (h - 2.1) - layer;
  for (const s of [-1, 1])
    unlit(() =>
      lancet(x + s * r * 0.31, h - 2.1, front, r * 0.24, 1.44, gold, lean),
    );
  prism(x, z, 6, r, r, h - 2.4, h - 2.1, band);
  for (const s of [-1, 1])
    pyramid(ring(x + s * r, z, r * 0.27, h, 4), [x + s * r, h + 1.2, z], slate);
}

// ── Town wall ───────────────────────────────────────────────────────
box(-11.85, 11.85, 11.4, 15.6, 0, 3.9, stone);

// Merlons between the towers: those on a tower would stay buried in it.
for (let k = 0; k < 6; k++) {
  const x = -9 + 3.6 * k;
  box(x - 0.6, x + 0.6, 11.25, 12.75, 3.6, 4.5, stone);
}
for (let k = 0; k <= 6; k++) {
  const x = -10.8 + 3.6 * k;
  tower(x, 12.3, 1.2, 7.8 + Math.abs(x) / 3);
}

// The castle behind the wall, the gate and the bridge towers.
for (const [x, z, r, h] of [
  [0, 14.7, 2.4, 14.7],
  [-3, 14.4, 1.5, 11.4],
  [3, 14.4, 1.5, 10.8],
  [6.6, 15.3, 1.2, 11.7],
  [-7.2, 15, 0.9, 9.6],
  [-3, 9.3, 1.14, 9.9],
  [3, 9.3, 1.14, 9.9],
  // 1 cm higher than the band of the house beside them.
  [-3.3, -2.7, 1.05, 7.21],
  [3.3, -2.7, 1.05, 7.21],
])
  tower(x, z, r, h);

// Two staggered rows along the street, taller towards the castle.
for (let k = 0; k < 6; k++)
  for (const s of [-1, 1])
    tower(s * (k % 2 ? 14.4 : 11.7), -8.4 + 4.2 * k, 1.08, 5.4 + 1.2 * k);

// ── Ground and street ───────────────────────────────────────────────
const ground = 0x242336,
  street = 0x413746,
  kerb = 0x997150;

// The village floor in strips of 1.5 m, so that the BSP has short pieces.
boundary(() => {
  for (let z = -16.5; z < 18; z += 1.5) {
    flat(ground, -16.2, -2.4, z, z + 1.5);
    flat(street, -2.4, 2.4, z, z + 1.5);
    flat(ground, 2.4, 16.2, z, z + 1.5);
  }
  flat(ground, -48, -16.2, -16.5, 18);
  flat(ground, 16.2, 48, -16.5, 18);
  flat(ground, -48, 48, 18, 23.4);
  flat(ground, -48, 48, -46.5, -16.5);
});

// The kerbs end where the hills rise.
for (let z = -16.5; z < 18; z += 1.5) {
  const end = Math.min(z + 1.5, 17.1);
  flat(kerb, -2.4, -2.25, z, end, 0.01);
  flat(kerb, 2.25, 2.4, z, end, 0.01);
}

// The road out of the village.
flat(street, -2.4, 2.4, -33, -16.5, 0.006);
flat(kerb, -2.4, -2.25, -33, -16.5, 0.01);
flat(kerb, 2.25, 2.4, -33, -16.5, 0.01);

// ── Houses ──────────────────────────────────────────────────────────
// A 3 x 3.3 m house with its front at z0, walls up to h and a gabled roof.
// side tells where the street is (-1 to the left, 1 to the right): the side
// windows face it. Houses along the street also have carved details.
function house(x0, z0, h, side, details) {
  const x1 = x0 + 3,
    z1 = z0 + 3.3,
    x = x0 + 1.5,
    top = h + 2.4;

  // Two bands step out of the walls, at the first floor and at the top.
  const inner = (y) => rect(x0, x1, z0, z1, y),
    outer = (y) => rect(x0 - 0.09, x1 + 0.09, z0 - 0.075, z1 + 0.075, y);
  stack(
    [
      inner(0),
      inner(1.8),
      outer(1.8),
      outer(1.95),
      inner(1.95),
      inner(h),
      outer(h),
      outer(h + 0.15),
    ],
    [stone, trim, trim, trim, stone, trim, trim],
  );

  // Gables and roof are thin, as the roofs of real houses. The front gable
  // stands behind the back of the corner posts.
  const gable = z0 + layer;
  doubleSided(() => {
    poly(band, [x0, h, gable], [x1, h, gable], [x, top, gable]);
    poly(band, [x0, h, z1], [x, top, z1], [x1, h, z1]);
    poly(
      slate[3],
      [x0 - 0.3, h - 0.3, z0 - 0.27],
      [x0 - 0.3, h - 0.3, z1 + 0.27],
      [x, top, z1 + 0.27],
      [x, top, z0 - 0.27],
    );
    poly(
      slate[1],
      [x1 + 0.3, h - 0.3, z0 - 0.27],
      [x1 + 0.3, h - 0.3, z1 + 0.27],
      [x, top, z1 + 0.27],
      [x, top, z0 - 0.27],
    );
  });
  box(x + 0.645, x + 1.155, z0 + 1.95, z0 + 2.55, h, h + 2.1, stone);
  lancet(x, 0, z0 - layer, 0.96, 1.8, dark);
  for (const [u, col] of [
    [-0.9, gold],
    [0, dark],
    [0.9, gold],
  ]) {
    const draw = () => lancet(x + u, h - 1.5, z0 - layer, 0.342, 1.08, col);
    if (col === gold) unlit(draw);
    else draw();
  }
  unlit(() => lancet(x, h + 0.18, gable - layer, 0.45, 1.05, gold));
  for (const u of [x0 + 0.09, x1 - 0.09])
    box(u - 0.0825, u + 0.0825, z0 - 0.135, z0, 0, h + 0.3, slate);
  const wall = side < 0 ? x1 + layer : x0 - layer;
  for (const u of [-0.9, 0, 0.9]) {
    const a = [wall, 2.1, z0 + 1.65 + u - 0.162],
      b = [wall, 2.1, z0 + 1.65 + u + 0.162],
      c = [wall, 3, z0 + 1.65 + u + 0.162],
      d = [wall, 3, z0 + 1.65 + u - 0.162];
    unlit(() => (side < 0 ? poly(gold, a, b, c, d) : poly(gold, a, d, c, b)));
  }
  if (!details) return;
  const z = z0 - 2 * layer;
  for (const u of [-0.9, 0, 0.9])
    flatZ(dark, x + u - 0.0204, x + u + 0.0204, h - 1.5, h - 0.54, z);
  for (const u of [-0.384, 0.384])
    flatZ(trim, x + u - 0.0258, x + u + 0.0258, 0, 1.2, z);
  disk(x, h + 0.45, gable - 2 * layer, 0.183, 0xab4f2b, 8);
}
for (const [x0, z0, h, side, details] of [
  [-6.6, -11.55, 5.4, -1, true],
  [-7.2, -7.35, 4.8, -1, true],
  [-6.6, -3.15, 4.2, -1, true],
  [-7.2, 1.05, 3.6, -1, true],
  [-10.8, -5.25, 5.4, -1],
  [-10.8, -0.15, 6, -1],
  [-10.8, 4.95, 6.6, -1],
  [3.6, -10.35, 3.9, 1, true],
  [4.2, -6.15, 5.4, 1, true],
  [3.6, -1.95, 4.8, 1, true],
  [4.2, 2.25, 4.2, 1, true],
  [7.8, -5.25, 5.4, 1],
  [7.8, -0.15, 6, 1],
  [7.8, 4.95, 6.6, 1],
])
  house(x0, z0, h, side, details);

// ── Bridge between the two towers at z = -2.7 ───────────────────────
// Each half of the arch follows an ellipse centred beyond the keystone,
// in bands 0.6 m tall of alternating colour.
for (const s of [-1, 1]) {
  const arc = (k, lift) => [
    s * (Math.cos(k * 11.25 * deg) * 3.9 - 0.96),
    3.6 + lift + 4.2 * Math.sin(k * 11.25 * deg),
    -3,
  ];
  doubleSided(() => {
    // The first two bands would stay inside the tower.
    for (let k = 2; k < 6; k++)
      poly(
        k % 2 ? band : trim,
        arc(k, 0),
        arc(k + 1, 0),
        arc(k + 1, 0.6),
        arc(k, 0.6),
      );
  });
  const x = s * 3.3;
  for (const y of [0.9, 2.1])
    box(x - 1.095, x + 1.095, -3.675, -1.725, y, y + 0.105, trim);
}

// Banners on the bridge towers, a cloth with two emblems over each other.
// Flat: save() decides which pieces are drawn on both sides.
function banner(x) {
  // Every layer lies partly on the bare cloth: six of them fit in 1 cm.
  const at = (n) => -3.9 - n * 0.0016;
  flatZ(0x982534, x - 0.45, x + 0.45, 3, 6, at(0));
  poly(0x982534, [x + 0.45, 3, at(0)], [x - 0.45, 3, at(0)], [x, 2.1, at(0)]);
  flatZ(gold, x - 0.027, x + 0.027, 3, 5.4, at(1));
  disk(x, 4.5, at(2), 0.252, gold, 8);
  disk(x, 4.5, at(3), 0.174, 0x982534, 8);
  flatZ(0xffeb98, x - 0.033, x + 0.033, 3.3, 5.7, at(4));
  disk(x, 4.8, at(5), 0.264, gold, 8);
  disk(x, 4.8, at(6), 0.183, 0x8c192e, 8);
  for (const u of [-0.384, 0.384])
    flatZ(gold, x + u - 0.0144, x + u + 0.0144, 3, 6, at(1));
}
banner(-2.67);
banner(2.67);

// ── Well ────────────────────────────────────────────────────────────
prism(-1.5, 2.7, 10, 1.05, 1.05, 0, 0.6, stone, false);
prism(-1.5, 2.7, 10, 1.14, 1.14, 0.6, 0.78, trim);
prism(-1.5, 2.7, 10, 0.93, 0.93, 0.78, 0.804, dark);
for (const x of [-2.4, -0.6])
  box(x - 0.0825, x + 0.0825, 2.6175, 2.7825, 0.6, 2.1, trim);
pyramid(ring(-1.5, 2.7, 1.5, 2.1, 6), [-1.5, 3.3, 2.7], slate);

// ── Street lamps ────────────────────────────────────────────────────
for (let k = 0; k < 5; k++)
  for (const x of [-2.37, 2.37]) {
    const z = -12.3 + 3.9 * k;
    prism(x, z, 4, 0.18, 0.0864, 0, 1.5, slate, false);
    prism(x, z, 4, 0.3, 0.186, 1.5, 1.83, trim);
    unlit(() => pyramid(ring(x, z, 0.204, 1.8, 5), [x, 2.61, z], 0xffb735));

    // Its base is 1 cm above that of the outer flame.
    unlit(() =>
      pyramid(
        ring(x - 0.06, z - 0.084, 0.156, 1.81, 4),
        [x - 0.06, 2.31, z - 0.084],
        0xffeb98,
      ),
    );
  }

// ── Paving in front of the gate ─────────────────────────────────────
const stones = [0x483e4c, 0x524653, 0x564551, 0x65505a];
[...selciato].forEach((tone, n) => {
  const x = -2.25 + 0.75 * (n % 6),
    z = -15 + 0.6 * Math.floor(n / 6);
  flat(stones[tone], x, x + 0.72, z, z + 0.561, layer);
});

// ── The luminous tree ───────────────────────────────────────────────
const bark = [0xffce5b, 0xa34c20, 0xeb872b];
unlit(() => {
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
      [ax, y + 0.075, z],
      [(ax + cx) / 2, tip, z - 0.3],
      [cx, y - 0.075, z],
    );

  // Fireflies over the street.
  for (const [x, y, z, size] of lucciole)
    poly(gold, [x, y, z], [x + size, y, z], [x + size / 2, y + size, z]);
});

// ── Vegetation and stones ───────────────────────────────────────────
for (const [x, z, r, y, h] of cipressi)
  pyramid(ring(x, z, r, y, 5), [x, h, z], slate);
const shrub = [0x283040, 0x191c29, 0x1c2230, 0x363341];

// Bushes are stacks of heptagonal cones.
for (const [x, z, r, y, h] of cespugli)
  pyramid(ring(x, z, r, y, 7), [x, h, z], shrub);
for (const [x0, x1, z0, z1, y0, y1] of sassi)
  box(x0, x1, z0, z1, y0, y1, stone);

// Distant trees: a large silhouette and a small one 0.06 m nearer, both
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
    tree(at(u, v - 1.8, 0), at(u, v + 1.8, 0), at(u, v, large));
    tree(
      at(u + gap, v - 0.9, 0),
      at(u + gap, v + 0.9, 0),
      at(u + gap, v, small),
    );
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
  if (bottom[0][1] > 0) poly(colors[0], ...bottom);
}
const cone = (base, apex, colors) => {
  base.forEach((b, k) =>
    poly(colors[k % colors.length], b, apex, base[(k + 1) % base.length]),
  );
  poly(colors[0], ...base);
};
for (const s of [-1, 1]) {
  const x = s * 3,
    z = -32.1;
  walls(back(x, z, 1.14, 0, 6), back(x, z, 0.99, 6, 6), stone);
  for (const y of [0.3, 4.2, 6])
    walls(back(x, z, 1.2, y, 6), back(x, z, 1.2, y + 0.21, 6), [trim, band]);
  cone(back(x, z, 1.26, 6.21, 6), [x, 9.81, z], slate.slice(0, 3));
  cone(back(x, z, 0.12, 9.81, 6), [x, 10.71, z], [gold]);

  // Half of the arch over the road, mirrored on the right.
  const arc = (k, r) => {
    const a = (180 - 15 * k) * deg;
    return [-s * r * Math.cos(a), 3.3 + r * Math.sin(a), -31.8];
  };
  doubleSided(() => {
    for (let k = 0; k < 6; k++)
      poly(
        k % 2 ? band : trim,
        arc(k, 2.1),
        arc(k + 1, 2.1),
        arc(k + 1, 2.55),
        arc(k, 2.55),
      );
  });

  // Lamps along the road.
  for (const lz of [-21.6, -26.4, -30.6]) {
    const lx = s * 2.37;
    walls(back(lx, lz, 0.18, 0, 4), back(lx, lz, 0.09, 1.5, 4), stone);
    walls(back(lx, lz, 0.3, 1.5, 4), back(lx, lz, 0.195, 1.8, 4), [trim]);
    unlit(() =>
      cone(back(lx, lz, 0.204, 1.8, 5), [lx, 2.61, lz], [0xffb735, 0xffeb98]),
    );
  }
}

// ── Gate ────────────────────────────────────────────────────────────
box(-3.15, 3.15, 7.95, 10.65, 0, 8.4, stone);
const front = (n) => 7.95 - n * layer;
lancet(0, 0, front(1), 3.6, 6.3, dark);
lancet(0, 0, front(2), 2.88, 5.4, 0x753d36);
lancet(0, 0, front(3), 2.58, 5.1, dark);

// Rose window with eight small stars, right over the tip of the arch.
unlit(() => {
  disk(0, 7.2, front(1), 0.9, gold, 12);
  disk(0, 7.2, front(2), 0.72, 0x9f3d32, 12);
  for (let k = 0; k < 8; k++) {
    const a = (90 - 45 * k) * deg;
    disk(
      0.48 * Math.cos(a),
      7.2 + 0.48 * Math.sin(a),
      front(3),
      0.159,
      0xffeb98,
      5,
    );
  }
});

console.log(
  save(
    process.argv[2] ?? new URL("../../docs/worlds/VESPRO.TXT", import.meta.url),
    570,
  ),
);
