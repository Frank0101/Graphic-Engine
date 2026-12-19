// Run with node tools/worlds/neravia.js [output.TXT]. Coordinates in metres,
// Y up, the ground at y = -6. Rebuilt from NERAVIA.TXT: the original script
// is lost. Its shapes are those of Vespro, copied here so that each world
// can change on its own.
import { createWorld } from "../model.js";
import {
  suolo,
  montagne,
  stelle,
  increspature,
  case as case_,
} from "./data/neravia.js";

const model = createWorld("neravia", { decimals: 3 });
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

// A quay or pier over water needs its own base. Test the footprint
// against the canal grid rather than treating all street-level rims alike.
function crossesWater(points) {
  const xs = points.map((p) => (p[0] + 120) / 8),
    zs = points.map((p) => (p[2] + 27) / 8);
  for (let i = Math.floor(Math.min(...xs)); i < Math.max(...xs); i++)
    for (let j = Math.floor(Math.min(...zs)); j < Math.max(...zs); j++)
      if (i < 0 || i >= 30 || j < 0 || j >= 30 || canal(i, j)) return true;
  return false;
}

// Walls between two rings, then the top fanned from its second point; the
// bottom too, unless it stands on the ground, which closes it.
function solid(
  bottom,
  top,
  material,
  lid = true,
  base = bottom[0][1] > -6 || crossesWater(bottom),
) {
  const n = bottom.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    poly(toneOf(material, i, n), bottom[i], bottom[j], top[j], top[i]);
  }
  if (lid) poly(lidOf(material), ...top.slice(1), top[0]);
  if (base) poly(toneOf(material, 0, n), ...bottom.toReversed());
}
const prism = (x, z, n, r0, r1, y0, y1, material, lid, base) =>
  solid(ring(x, z, r0, y0, n), ring(x, z, r1, y1, n), material, lid, base);
const box = (x0, x1, z0, z1, y0, y1, material, lid) =>
  solid(rect(x0, x1, z0, z1, y0), rect(x0, x1, z0, z1, y1), material, lid);

// Its base is closed unless it stands on the ground or on walls going on
// below it.
function pyramid(base, apex, material, closed = base[0][1] > -6) {
  const n = base.length;
  base.forEach((p, i) =>
    poly(toneOf(material, i, n), p, base[(i + 1) % n], apex),
  );
  if (closed) poly(toneOf(material, 0, n), ...base.toReversed());
}

// Horizontal rectangle facing up, and upright rectangle facing -Z.
const flat = (col, x0, x1, z0, z1, y) =>
  poly(col, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]);
const flatZ = (col, x0, x1, y0, y1, z) =>
  poly(col, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);

// ── Sky ─────────────────────────────────────────────────────────────
// A closed box seen from inside, in bands of 12 m, from the dusk on the
// horizon to the night.
const dusk = [
  0xffc57c, 0xf99b68, 0xea7061, 0xd35860, 0xae425b, 0x873653, 0x673253,
  0x4d2b4c, 0x3a2546, 0x29213c, 0x211f38, 0x191c36, 0x141931, 0x11162a,
];
const [W, E, S, N] = [-158, 158, -49, 253];
boundary(() => {
  for (let i = 0; i < 23; i++) {
    const col = dusk[i] ?? 0x0b1123,
      a = Math.max(-6.45, -27 + 12 * i),
      b = -15 + 12 * i;
    if (b <= a) continue;
    poly(col, [W, a, N], [E, a, N], [E, b, N], [W, b, N]);
    poly(col, [W, a, S], [W, a, N], [W, b, N], [W, b, S]);
    poly(col, [W, a, S], [W, b, S], [E, b, S], [E, a, S]);
    poly(col, [E, a, S], [E, b, S], [E, b, N], [E, a, N]);
  }
  poly(0x0b1123, [W, 249, S], [W, 249, N], [E, 249, N], [E, 249, S]);
});
background(() => {
  // The eclipse: halos around a dark moon.
  for (const [r, z, col] of [
    [35, 247, 0xc85050],
    [32, 246, 0xfa8248],
    [30, 245, 0xffd269],
    [28.4, 244, 0xffe8a0],
    [26.9, 243, 0x28192f],
  ])
    disk(-45, 137, z, r, col, 56);
  for (const [x, y, w, up, down] of stelle)
    poly(
      0xffe49a,
      [x - w, y, 240],
      [x, y - down, 240],
      [x + w, y, 240],
      [x, y + up, 240],
    );

  // Mountains in front of the city and behind the cathedral.
  montagne.forEach(([offset, h], i) => {
    const x = -165 + 10 * (i % 31),
      z = i < 31 ? -43 : 233;
    const ridge = (color, a, b) => {
      const points = [
        [a, -11, z],
        [b, -11, z],
        [x + offset, h, z],
      ];
      poly(color, ...(i < 31 ? points.reverse() : points));
    };
    ridge(0x492941, x, x + 15);
    ridge(0x71354b, x + 15, x + 29);
  });
});

// ── Ground and canals ───────────────────────────────────────────────
// Two canals along the street, broken by the bridges, and one across the
// city. Every cell of 8 m takes a tone of its own palette.
const ground = [0x363244, 0x40384a, 0x393244, 0x393547],
  paving = [0x594859, 0x544457, 0x635061],
  water = [0x17445e, 0x15405a, 0x194862];
const canal = (i, j) =>
  ([12, 13, 16, 17].includes(i) &&
    (j <= 4 || (j >= 6 && j <= 11) || j === 14 || j === 15)) ||
  ((j === 19 || j === 20) && i % 8 < 6);
boundary(() => {
  // Extend the harbour to the horizon without a second floor below the city.
  flat(water[0], W, E, S, -27, -6.45);
  flat(water[0], W, E, 213, N, -6.45);
  flat(water[0], W, -120, -27, 213, -6.45);
  flat(water[0], 120, E, -27, 213, -6.45);
  for (let j = 0; j < 30; j++)
    for (let i = 0; i < 30; i++) {
      const x = -120 + 8 * i,
        z = -27 + 8 * j,
        tone = +suolo[30 * j + i];
      if (!canal(i, j)) {
        const rim = rect(x, x + 8, z, z + 8, -6);
        const neighbours = [
          [i, j - 1],
          [i + 1, j],
          [i, j + 1],
          [i - 1, j],
        ];
        neighbours.forEach(([u, v], k) => {
          if (u >= 0 && u < 30 && v >= 0 && v < 30 && !canal(u, v)) return;
          const a = rim[k],
            b = rim[(k + 1) % 4];
          poly(0x302d40, b, a, [a[0], -6.45, a[2]], [b[0], -6.45, b[2]]);
        });
      }
      if (canal(i, j)) flat(water[tone], x, x + 8, z, z + 8, -6.45);
      else
        flat(
          i === 14 || i === 15 ? paving[tone] : ground[tone],
          x,
          x + 8,
          z,
          z + 8,
          -6,
        );
    }
});
const ripple = [0x52d6c8, 0x208198, 0x255a76];
for (const [x0, x1, z, tone] of increspature)
  flat(ripple[tone], x0, x1, z, z + 0.16, -6.4);

// ── Main street ─────────────────────────────────────────────────────
for (let z = -11; z < 189; z += 4) {
  flat(0xc59157, -6, -5.78, z, z + 4, -5.96);
  flat(0x392c41, -1, -0.88, z, z + 4, -5.975);
  flat(0xc59157, 6, 6.22, z, z + 4, -5.96);
  flat(0x392c41, 1, 1.12, z, z + 4, -5.975);
}
for (let z = -11; z < 189; z += 8) flat(0x382e40, -6, 6, z, z + 0.12, -5.97);

// Kerbs along the canals, interrupted by the bridge.
const kerb = 0x686071;
for (const [z0, z1] of [
  [-11, 69],
  [85, 101],
])
  for (const x of [-8, 7.3]) box(x, x + 0.7, z0, z1, -6, -4.9, kerb);

// ── Materials ───────────────────────────────────────────────────────
const masonry = [0x47405a, 0x25283f, 0x23253c, 0x34334d],
  stone = [0x414052, 0x292a3b, 0x212437, 0x37354a],
  slate = [0x24384c, 0x172337, 0x11182a, 0x203043],
  bronze = 0x887064,
  glass = 0x63fff0,
  gold = 0xf4ae54,
  warm = 0xffe49a,
  dark = 0x101222;

// Square box of half side h around (x, z).
const square = (x, z, h, y0, y1, material, lid) =>
  box(x - h, x + h, z - h, z + h, y0, y1, material, lid);

// Bronze strips across the squares on both sides.
for (const z of [77, 101, 145, 199])
  for (let k = 0; k < 6; k++) {
    flat(bronze, -26 - 12 * k, -22 - 12 * k, z, z + 0.3, -5.94);
    flat(bronze, 22 + 12 * k, 26 + 12 * k, z, z + 0.3, -5.94);
  }

// ── Street lamps ────────────────────────────────────────────────────
function lamp(x, z) {
  square(
    x,
    z,
    0.725,
    canal(Math.floor((x + 120) / 8), Math.floor((z + 27) / 8)) ? -6.45 : -6,
    -4.2,
    masonry,
  );
  square(x, z, 0.32, -4.2, -0.8, slate);
  square(x, z, 0.825, -0.8, -0.4, bronze);
  square(x, z, 0.43, -0.4, 1.6, glass);
  pyramid(ring(x, z, Math.SQRT2, 1.6, 4), [x, 3.3, z], slate);
  pyramid(ring(x, z, 0.15, 3.3, 4), [x, 4.3, z], gold);
}
for (const z of [5, 25, 45, 61, 85, 107, 131, 153])
  for (const x of [-7, 7]) lamp(x, z);
for (const z of [7, 45, 110, 155, 193])
  for (const x of [-18, -74, 18, 74]) lamp(x, z);
for (let z = -5; z < 200; z += 16) for (const x of [-88, 88]) lamp(x, z);

// ── Windows ─────────────────────────────────────────────────────────
// Pointed window of half width w and height h, its frame at depth z facing
// -Z. The sides rise to 49% of the height, the arch passes through fixed
// points. Glass and mullions lie 4 and 8 cm in front of the frame.
function arch(col, x, y, z, w, h) {
  const at = (u, v) => [x + u * w, y + v * h, z];
  poly(col, at(-1, 0), at(1, 0), at(1, 0.49), at(-1, 0.49));
  poly(
    col,
    at(0, 0.49),
    at(1, 0.49),
    at(0.88, 0.69),
    at(0.58, 0.83),
    at(0, 1),
    at(-0.58, 0.83),
    at(-0.88, 0.69),
    at(-1, 0.49),
  );
}

function window(x, y, z, w, tone, h = 6.5) {
  arch(dark, x, y, z, w, h);
  arch(tone, x, y + 0.32, z - 0.04, w * 0.74, h - 0.78);
  flatZ(dark, x - 0.065, x + 0.065, y, y + 0.81 * h, z - 0.08);
  flatZ(dark, x - w, x + w, y + 0.42 * h, y + 0.42 * h + 0.11, z - 0.08);
}

// Diamond facing -Z.
const diamond = (col, x, y, z, w, h) =>
  poly(col, [x - w, y, z], [x, y + h, z], [x + w, y, z], [x, y - h, z]);

// ── Towers ──────────────────────────────────────────────────────────
// Square tower of half side h up to top, with two bronze bands, two
// windows, four turrets and a pyramid roof crowned by a star.
// Where the roof is as wide as the upper band, it goes on from its walls.
function tower(x, z, h, top, tone, banner) {
  const eaves = 1.1 * h,
    flush = Math.abs(eaves - h - 0.5) < 1e-9;
  square(x, z, h, -6, top, stone);
  square(x, z, h + 0.5, top - 9, top - 8, bronze);
  square(x, z, h + 0.5, top - 1, top, bronze, !flush);
  for (const s of [-1, 1]) {
    window(x + s * 0.42 * h, top - 8, z - h - 0.12, 0.24 * h, tone);
    for (const t of [-1, 1]) {
      const u = x + s * 0.9 * h,
        v = z + t * 0.9 * h;
      square(u, v, 0.75, top, top + 3, masonry);
      pyramid(
        ring(u, v, 0.94 * Math.SQRT2, top + 3, 4),
        [u, top + 9, v],
        slate,
      );
    }
  }
  const roof = top + 3.3 * h;
  pyramid(ring(x, z, eaves * Math.SQRT2, top, 4), [x, roof, z], slate, !flush);
  pyramid(ring(x, z, 0.5, roof, 4), [x, roof + 5, z], gold);
  diamond(warm, x, roof + 3, z - 0.4, 1, 2);
  if (banner) flag(x, z - h);
}

// Banner hanging on a wall facing -Z at z, its tip at height y.
function flag(x, z, y = 0, col = 0xaa3042) {
  flatZ(col, x - 1.65, x + 1.65, y + 3, y + 13, z - 0.3);
  poly(
    col,
    [x + 1.65, y + 3, z - 0.3],
    [x - 1.65, y + 3, z - 0.3],
    [x, y, z - 0.3],
  );
  for (const u of [-1.48, 1.48])
    flatZ(gold, x + u - 0.06, x + u + 0.06, y + 3, y + 13, z - 0.35);
  diamond(gold, x, y + 8, z - 0.42, 1, 3);
  diamond(col, x, y + 8, z - 0.46, 0.55, 2);
  flatZ(warm, x - 0.06, x + 0.06, y + 3.4, y + 11.4, z - 0.5);
}

// ── Bridge and aqueduct across the city at z = 90 ───────────────────
// Each arch half follows the same profile, scaled to the span.
const profile = [
  [1, 0],
  [0.94, 2],
  [0.72, 4],
  [0.43, 6],
  [0, 9],
];

// An arch of half span w between two piers, its spandrels up to top, with
// a bronze cornice and merlons every 3 m. Each half is a closed solid, its
// end hidden in the pier; a pier shared by two arches is drawn once.
const piers = new Set();

function span(x, w, z0, z1, top) {
  for (const s of [-1, 1]) {
    // The right half mirrors the left one and keeps the first point of each face.
    const m = (points) =>
      s < 0
        ? points
        : [points[0], ...points.slice(1).reverse()].map(([u, y, z]) => [
            2 * x - u,
            y,
            z,
          ]);
    for (let k = 0; k < 4; k++) {
      const [a, b] = [profile[k], profile[k + 1]].map(([f, h]) => [
        x - f * w,
        4 + h,
      ]);
      const at = ([u, y], z, lift = 0) => [u, y + lift, z];
      const col = k % 2 ? 0x59495b : 0x50445a;
      poly(col, ...m([at(a, z0), at(b, z0), [b[0], top, z0], [a[0], top, z0]]));
      poly(col, ...m([at(a, z1), [a[0], top, z1], [b[0], top, z1], at(b, z1)]));
      poly(dark, ...m([at(a, z0), at(a, z1), at(b, z1), at(b, z0)]));
      poly(
        col,
        ...m([
          [a[0], top, z0],
          [b[0], top, z0],
          [b[0], top, z1],
          [a[0], top, z1],
        ]),
      );
      if (k === 0)
        poly(
          col,
          ...m([at(a, z0), [a[0], top, z0], [a[0], top, z1], at(a, z1)]),
        );
      poly(
        gold,
        ...m([
          at(a, z0 - 0.08),
          at(b, z0 - 0.08),
          at(b, z0 - 0.08, 0.56),
          at(a, z0 - 0.08, 0.56),
        ]),
      );
      poly(
        gold,
        ...m([
          at(a, z1 - 0.08),
          at(a, z1 - 0.08, 0.56),
          at(b, z1 - 0.08, 0.56),
          at(b, z1 - 0.08),
        ]),
      );
    }
    const pier = s < 0 ? x - w - 3 : x + w,
      key = `${pier} ${z0}`;
    if (!piers.has(key)) box(pier, pier + 3, z0, z1, -6, top + 3, masonry);
    piers.add(key);
  }
  box(x - w - 3, x + w + 3, z0 - 0.25, z1 + 0.25, top, top + 0.8, bronze);
  const n = Math.floor(w / 3);
  for (let k = -n; k <= n; k++)
    box(
      x + 3 * k - 0.7,
      x + 3 * k + 0.7,
      z0 + 0.5,
      z1 - 0.5,
      top + 0.8,
      top + 2.6,
      masonry,
    );
}
span(0, 9, 88, 92, 16);
for (const x of [-58, -42, -26, 26, 42, 58]) span(x, 6.5, 89, 93, 14);

// Bridges over the canals on both sides of the city.
for (const z of [15, 53, 91, 129, 167])
  for (const x of [-79, 79]) span(x, 9, z, z + 4, 15);
tower(-14, 91, 4, 22, glass, true);
tower(14, 91, 4, 22, glass, true);
tower(-70, 91, 4.5, 24, gold);
tower(70, 91, 4.5, 24, gold);

// The towers on the cathedral square.
for (const s of [-1, 1]) {
  tower(s * 9, 192, 5, 57, glass);
  tower(s * 17, 167, 6, 47, warm);
  tower(s * 33, 179, 4.5, 32, gold);
}

// ── Cathedral ───────────────────────────────────────────────────────
// Rose window of radius r: rings of tracery and twelve petals.
function rose(x, y, z, r) {
  for (const [f, dz, col] of [
    [1, 0, bronze],
    [0.9, 0.06, dark],
    [0.75, 0.12, 0xae3742],
    [0.66, 0.18, dark],
  ])
    disk(x, y, z - dz, r * f, col, 24);
  for (let k = 0; k < 12; k++) {
    const a = k * 30 * deg,
      at = (d, s) => [
        x + r * (d * Math.cos(a) - s * Math.sin(a)),
        y + r * (d * Math.sin(a) + s * Math.cos(a)),
        z - 0.26,
      ];
    const col = k % 2 ? warm : gold;
    poly(col, at(0.2, 0), at(0.82, 0), at(0.482, 0.08775));
    poly(col, at(0.82, 0), at(0.2, 0), at(0.482, -0.08775));
  }
  disk(x, y, z - 0.3, r * 0.18, warm, 12);
}
for (const s of [-1, 1])
  box(s < 0 ? -13.5 : 6.5, s < 0 ? -6.5 : 13.5, 163.5, 170.5, -6, 30, stone);
box(-13, 13, 163.5, 170.5, 14, 34, stone);

// Gables and roof are thin.
doubleSided(() => {
  poly(0x544858, [-13, 34, 163.5], [13, 34, 163.5], [0, 48, 163.5]);
  poly(0x544858, [-13, 34, 170.5], [0, 48, 170.5], [13, 34, 170.5]);
  for (const s of [-1, 1])
    poly(
      0x24384c,
      [s * 13, 34, 163],
      [s * 13, 34, 171],
      [0, 48, 171],
      [0, 48, 163],
    );
});
rose(0, 25, 163, 8);

// The nave: pillars, transverse ribs, the roof and the apse wall.
for (const x of [-8, -13, -18, -23, 8, 13, 18, 23]) {
  box(x - 0.7, x + 0.7, 175.5, 196.5, -6, 14, bronze);
  pyramid(ring(x, 186, Math.SQRT2, 14, 4), [x, 19, 186], slate);
}
for (const x of [-12, -8, -4, 4, 8, 12]) window(x, -2, 198, 1.4, glass, 19);
box(-25, 25, 198.5, 201.5, -6, 26, stone);
rose(0, 12, 198, 3);
for (const z of [173, 181, 189, 196]) {
  for (const x of [-6, 6]) {
    square(x, z, 0.65, -6, 15, masonry);
    square(x, z, 0.85, -2, -1.45, bronze);
    square(x, z, 1, 14, 14.8, gold);
  }

  // Both halves face the same way, as one flat piece.
  for (const s of [-1, 1]) {
    const points = [
      [s * 6, 14, z],
      [0, 20, z],
      [0, 21, z],
      [s * 6, 15, z],
    ];
    poly(bronze, ...(s < 0 ? points.reverse() : points));
  }
}
doubleSided(() => {
  for (const s of [-1, 1])
    poly(
      0x172337,
      [s * 7, 14, 171],
      [0, 21, 171],
      [0, 21, 199],
      [s * 7, 14, 199],
    );
});
for (const z of [179, 188]) for (const x of [-4.6, 4.6]) lamp(x, z);

// Carpet and altar.
for (let z = 170; z < 194; z += 4) flat(0xaa3042, -2, 2, z, z + 4, -5.81);
flat(gold, -1.8, -1.71, 170, 194, -5.78);
flat(gold, 1.8, 1.89, 170, 194, -5.78);
box(-4, 4, 193, 197, -6, -5.45, masonry);
box(-3, 3, 193.5, 196.5, -5.45, -4.9, masonry);
box(-2, 2, 194, 196, -4.9, -4.35, masonry);
prism(0, 195, 6, 1.5, 0.9, -4.35, -1.35, bronze);
poly(glass, [-1.1, 0, 195], [0, 2.3, 195], [1.1, 0, 195], [0, -2.3, 195]);

// ── Pavilion on the cross canal ─────────────────────────────────────
{
  const x = -61,
    z = 135;
  [13, 12, 11].forEach((r, k) =>
    prism(x, z, 12, r, r, -6 + k, -5 + k, masonry),
  );
  for (let k = 0; k < 12; k++) {
    const a = k * 30 * deg,
      u = x + 11 * Math.cos(a),
      v = z + 11 * Math.sin(a);
    prism(u, v, 6, 1, 1, -3, 13, masonry);
    prism(u, v, 6, 1.5, 1.5, 13, 14, bronze);
  }

  // The frieze is open below, towards the columns; the bottom of the roof
  // is the ceiling.
  const rimRadius = 12;
  doubleSided(() =>
    prism(x, z, 12, 13, rimRadius, 14, 17, masonry, false, false),
  );
  prism(x, z, 12, rimRadius, 9.6, 17, 24, slate, false, false);
  poly(masonry[3], ...ring(x, z, rimRadius, 17, 12).toReversed());
  pyramid(ring(x, z, 9.6, 24, 12), [x, 31, z], slate, false);
  pyramid(ring(x, z, 0.8, 31, 6), [x, 39, z], gold);
  disk(x, 5, z - 1, 5, 0x248b94, 24);
  disk(x, 5, z - 1.1, 4.6, glass, 24);
}

// ── Sailing boats on the cross canal ────────────────────────────────
// Hexagonal ring stretched along x.
const hull = (x, z, rx, rz, y) =>
  ring(0, 0, 1, y, 6).map(([u, , v]) => [x + rx * u, y, z + rz * v]);
for (const x of [22, 43, 64]) {
  solid(hull(x, 130, 9, 2, -6), hull(x, 130, 12.15, 2.7, -3), slate);
  square(x, 130, 0.275, -3, 18, bronze);
  poly(0xe6bc89, [x - 0.4, 17, 130], [x - 8, 1, 130], [x - 0.4, 1, 130]);
  poly(0xaa3042, [x + 0.4, 17, 130], [x + 8, 1, 130], [x + 0.4, 1, 130]);
  flag(x, 130.1, 1, 0x742235);
}

// ── Houses ──────────────────────────────────────────────────────────
// An 11 m square house with walls up to h, facing -Z: two windows below,
// a door, a gable window, three windows on each side and a chimney.
const facades = [
  masonry,
  [0x625669, 0x373850, 0x3e3149, 0x524458],
  [0x714555, 0x492c44, 0x432d41, 0x4a344b],
];

// A polygon seen from outside along out, whichever way its points turn.
function outward(col, out, ...points) {
  const [a, b, c] = points,
    u = b.map((v, k) => v - a[k]),
    w = c.map((v, k) => v - a[k]),
    n = [
      u[1] * w[2] - u[2] * w[1],
      u[2] * w[0] - u[0] * w[2],
      u[0] * w[1] - u[1] * w[0],
    ];
  poly(
    col,
    ...(n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0
      ? points.reverse()
      : points),
  );
}

function house(x, z0, h, facade) {
  const x0 = x - 5.5,
    x1 = x + 5.5,
    z1 = z0 + 11,
    top = h + 7;

  // The cornice steps out of the top of the walls, and the roof closes
  // them: walls and roof are one solid, with nothing inside.
  const rings = [
    rect(x0, x1, z0, z1, -6),
    rect(x0, x1, z0, z1, h - 0.6),
    rect(x0 - 0.2, x1 + 0.2, z0 - 0.2, z1 + 0.2, h - 0.6),
    rect(x0 - 0.2, x1 + 0.2, z0 - 0.2, z1 + 0.2, h),
  ];
  [facade, bronze, bronze].forEach((material, k) =>
    solid(rings[k], rings[k + 1], material, false, false),
  );

  // The roof leans out over the cornice at the sides; the gables stand on
  // the cornice at the front and the back.
  const front = z0 - 0.2,
    back = z1 + 0.2,
    eave = h - 0.3;
  for (const s of [-1, 1]) {
    const wall = s < 0 ? x0 - 0.2 : x1 + 0.2,
      edge = s < 0 ? x0 - 0.5 : x1 + 0.5;
    outward(
      s < 0 ? 0x172337 : 0x24384c,
      [s, 1, 0],
      [edge, eave, front],
      [edge, eave, back],
      [x, top, back],
      [x, top, front],
    );
    outward(
      0x172337,
      [-s, -1, 0],
      [wall, h, front],
      [wall, h, back],
      [edge, eave, back],
      [edge, eave, front],
    );
    const z = s < 0 ? front : back;
    outward(
      facade[0],
      [0, 0, s],
      [x, top, z],
      [x0 - 0.5, eave, z],
      [x0 - 0.2, h, z],
      [x1 + 0.2, h, z],
      [x1 + 0.5, eave, z],
    );
  }
  for (const s of [-1, 1]) {
    box(
      x + s * 5.15 - 0.325,
      x + s * 5.15 + 0.325,
      z0 - 0.3,
      z0,
      -6,
      h,
      bronze,
    );
    window(x + s * 3.19, h - 6, z0 - 0.08, 0.88, gold, 4.8);
    const u = s < 0 ? x0 - 0.06 : x1 + 0.06;
    [gold, dark, gold].forEach((col, k) => {
      const z = z0 + 2.5 + 3 * k,
        [a, b, c, d] = [
          [u, h - 5, z - 0.55],
          [u, h - 5, z + 0.55],
          [u, h - 1.3, z + 0.55],
          [u, h - 1.3, z - 0.55],
        ];
      if (s > 0) poly(col, a, b, c, d);
      else poly(col, a, d, c, b);
    });
  }
  arch(dark, x, -6, z0 - 0.11, 1.7, 5.8);
  window(x, h + 0.25, z0 - 0.35, 0.72, warm, 3.8);
  square(x + 2.97, z0 + 8.5, 0.75, h + 2, h + 7, masonry);
}

// Three houses on each side of the street, in eight rows.
[-7.5, 9.5, 26.5, 43.5, 60.5, 146.5, 165.5, 182.5].forEach((z, row) =>
  [-31, -45, -59, 31, 45, 59].forEach((x, k) => {
    const [h, facade] = case_[(k < 3 ? 0 : 24) + row * 3 + (k % 3)];
    house(x, z, h, facades[facade]);
  }),
);

// Towers along the edges of the city, each of its own height.
[16, 28, 27, 16, 12, 26, 26, 27, 25, 23, 14, 28, 20].forEach((top, k) =>
  tower(-84 + 14 * k, -17, 4, top, gold),
);
[33, 33, 34, 35, 16, 16].forEach((top, k) =>
  tower(-97, 13 + 32 * k, 4, top, gold),
);
[32, 18, 19, 25, 35, 29].forEach((top, k) =>
  tower(97, 13 + 32 * k, 4, top, gold),
);
[37, 49, 32, 42, 37, 43].forEach((top, k) =>
  tower(-70 + 28 * k, 215, 4.5, top, gold),
);

console.log(
  save(
    process.argv[2] ??
      new URL("../../docs/worlds/NERAVIA.TXT", import.meta.url),
    520,
  ),
);
