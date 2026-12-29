// Run with node tools/worlds/neravia.js [output.TXT]. Coordinates in metres,
// Y up, the ground at y = 0. Its shapes are those of Vespro, copied here so
// that each world can change on its own.
import { createWorld } from "../model.js";
import {
  suolo,
  montagne,
  stelle,
  increspature,
  case as case_,
} from "./data/neravia.js";

const model = createWorld("neravia");
const { poly, disk, doubleSided, boundary, unlit, background, save } = model;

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

// A quay or pier over water goes down to it. Test the footprint against the
// canal grid rather than treating all street-level rims alike.
function crossesWater(points) {
  const xs = points.map((p) => (p[0] + 36) / 2.4),
    zs = points.map((p) => (p[2] + 8.1) / 2.4);
  for (let i = Math.floor(Math.min(...xs)); i < Math.max(...xs); i++)
    for (let j = Math.floor(Math.min(...zs)); j < Math.max(...zs); j++)
      if (i < 0 || i >= 30 || j < 0 || j >= 30 || canal(i, j)) return true;
  return false;
}

// Walls between two rings, then the top fanned from its second point; the
// bottom too, unless it stands on the ground or in the water, which close it.
function solid(bottom, top, material, lid = true, base = bottom[0][1] > 0) {
  const n = bottom.length;
  if (bottom[0][1] === 0 && crossesWater(bottom))
    bottom = bottom.map(([x, , z]) => [x, -0.135, z]);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    poly(toneOf(material, i, n), bottom[i], bottom[j], top[j], top[i]);
  }
  if (lid) poly(lidOf(material), ...top.slice(1), top[0]);
  if (base) poly(toneOf(material, 0, n), ...bottom.toReversed());
}
const prism = (x, z, n, r0, r1, y0, y1, material, lid, base) =>
  solid(ring(x, z, r0, y0, n), ring(x, z, r1, y1, n), material, lid, base);
const box = (x0, x1, z0, z1, y0, y1, material, lid, base) =>
  solid(
    rect(x0, x1, z0, z1, y0),
    rect(x0, x1, z0, z1, y1),
    material,
    lid,
    base,
  );

// Its base is closed unless it stands on the ground or on walls going on
// below it.
function pyramid(base, apex, material, closed = base[0][1] > 0) {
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
// A closed box seen from inside, in bands of 3.6 m, from the dusk on the
// horizon to the night.
const dusk = [
  0xffc57c, 0xf99b68, 0xea7061, 0xd35860, 0xae425b, 0x873653, 0x673253,
  0x4d2b4c, 0x3a2546, 0x29213c, 0x211f38, 0x191c36, 0x141931, 0x11162a,
];
const [W, E, S, N] = [-47.4, 47.4, -14.7, 75.9];
boundary(() =>
  unlit(() => {
    for (let i = 0; i < 23; i++) {
      const col = dusk[i] ?? 0x0b1123,
        a = Math.max(-0.135, -6.3 + 3.6 * i),
        b = -2.7 + 3.6 * i;
      if (b <= a) continue;
      poly(col, [W, a, N], [E, a, N], [E, b, N], [W, b, N]);
      poly(col, [W, a, S], [W, a, N], [W, b, N], [W, b, S]);
      poly(col, [W, a, S], [W, b, S], [E, b, S], [E, a, S]);
      poly(col, [E, a, S], [E, b, S], [E, b, N], [E, a, N]);
    }
    poly(0x0b1123, [W, 76.5, S], [W, 76.5, N], [E, 76.5, N], [E, 76.5, S]);
  }),
);
background(() => {
  // The eclipse: halos around a dark moon.
  for (const [r, z, col] of [
    [10.5, 74.1, 0xc85050],
    [9.6, 73.8, 0xfa8248],
    [9, 73.5, 0xffd269],
    [8.52, 73.2, 0xffe8a0],
    [8.07, 72.9, 0x28192f],
  ])
    disk(-13.5, 42.9, z, r, col, 56);
  for (const [x, y, w, up, down] of stelle)
    poly(
      0xffe49a,
      [x - w, y, 72],
      [x, y - down, 72],
      [x + w, y, 72],
      [x, y + up, 72],
    );

  // Mountains in front of the city and behind the cathedral.
  montagne.forEach(([offset, h], i) => {
    const x = -49.5 + 3 * (i % 31),
      z = i < 31 ? -12.9 : 69.9;
    const ridge = (color, a, b) => {
      const points = [
        [a, -1.5, z],
        [b, -1.5, z],
        [x + offset, h, z],
      ];
      poly(color, ...(i < 31 ? points.reverse() : points));
    };
    ridge(0x492941, x, x + 4.5);
    ridge(0x71354b, x + 4.5, x + 8.7);
  });
});

// ── Ground and canals ───────────────────────────────────────────────
// Two canals along the street, broken by the bridges, and one across the
// city. Every cell of 2.4 m takes a tone of its own palette.
const ground = [0x363244, 0x40384a, 0x393244, 0x393547],
  paving = [0x594859, 0x544457, 0x635061],
  water = [0x17445e, 0x15405a, 0x194862];
const canal = (i, j) =>
  ([12, 13, 16, 17].includes(i) &&
    (j <= 4 || (j >= 6 && j <= 11) || j === 14 || j === 15)) ||
  ((j === 19 || j === 20) && i % 8 < 6);
boundary(() => {
  // Extend the harbour to the horizon without a second floor below the city.
  flat(water[0], W, E, S, -8.1, -0.135);
  flat(water[0], W, E, 63.9, N, -0.135);
  flat(water[0], W, -36, -8.1, 63.9, -0.135);
  flat(water[0], 36, E, -8.1, 63.9, -0.135);
  for (let j = 0; j < 30; j++)
    for (let i = 0; i < 30; i++) {
      const x = -36 + 2.4 * i,
        z = -8.1 + 2.4 * j,
        tone = +suolo[30 * j + i];
      if (!canal(i, j)) {
        const rim = rect(x, x + 2.4, z, z + 2.4, 0);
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
          poly(0x302d40, b, a, [a[0], -0.135, a[2]], [b[0], -0.135, b[2]]);
        });
      }
      if (canal(i, j)) flat(water[tone], x, x + 2.4, z, z + 2.4, -0.135);
      else
        flat(
          i === 14 || i === 15 ? paving[tone] : ground[tone],
          x,
          x + 2.4,
          z,
          z + 2.4,
          0,
        );
    }
});
const ripple = [0x52d6c8, 0x208198, 0x255a76];
for (const [x0, x1, z, tone] of increspature)
  flat(ripple[tone], x0, x1, z, z + 0.048, -0.125);

// ── Main street ─────────────────────────────────────────────────────
for (let k = 0; k < 50; k++) {
  const z = -3.3 + 1.2 * k;
  flat(0xc59157, -1.8, -1.734, z, z + 1.2, 0.006);
  flat(0x392c41, -0.3, -0.264, z, z + 1.2, 0.003);
  flat(0xc59157, 1.8, 1.866, z, z + 1.2, 0.006);
  flat(0x392c41, 0.3, 0.336, z, z + 1.2, 0.003);
}
for (let k = 0; k < 25; k++) {
  const z = -3.3 + 2.4 * k;
  flat(0x382e40, -1.8, 1.8, z, z + 0.036, 0.005);
}

// Kerbs along the canals, interrupted by the bridge.
const kerb = 0x686071;
for (const [z0, z1] of [
  [-3.3, 20.7],
  [25.5, 30.3],
])
  for (const x of [-2.4, 2.19]) box(x, x + 0.21, z0, z1, 0, 0.33, kerb);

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
const square = (x, z, h, y0, y1, material, lid, base) =>
  box(x - h, x + h, z - h, z + h, y0, y1, material, lid, base);

// Bronze strips across the squares on both sides, but not under the
// pavilion.
[23.1, 30.3, 43.5, 59.7].forEach((z, row) => {
  for (let k = 0; k < 6; k++) {
    if (row !== 2 || k !== 3)
      flat(bronze, -7.8 - 3.6 * k, -6.6 - 3.6 * k, z, z + 0.09, 0.01);
    flat(bronze, 6.6 + 3.6 * k, 7.8 + 3.6 * k, z, z + 0.09, 0.01);
  }
});

// ── Street lamps ────────────────────────────────────────────────────
// The shaft and the glass are open where the blocks above and below close
// them.
function lamp(x, z) {
  square(x, z, 0.2175, 0, 0.54, masonry);
  square(x, z, 0.096, 0.54, 1.56, slate, false, false);
  square(x, z, 0.2475, 1.56, 1.68, bronze);
  unlit(() => square(x, z, 0.129, 1.68, 2.28, glass, false, false));
  pyramid(ring(x, z, 0.3 * Math.SQRT2, 2.28, 4), [x, 2.79, z], slate);
  pyramid(ring(x, z, 0.045, 2.79, 4), [x, 3.09, z], gold);
}

// The rows share one step, chosen to stay clear of the bridges and of the
// canals: along the street, across the squares and down the two side streets.
for (const [x, first, last] of [
  [2.1, 0, 7],
  [5.4, 4, 7],
  [22.74, 0, 10],
  [26, 0, 10],
])
  for (let k = first; k <= last; k++)
    for (const s of [-1, 1]) lamp(s * x, 1.74 + 5.88 * k);

// ── Windows ─────────────────────────────────────────────────────────
// Places a point u to the right of (x, z) and d in front of it, for a surface
// facing out.
const facing =
  (x, z, [ox, oz]) =>
  (u, y, d = 0) => [x - oz * u + ox * d, y, z + ox * u + oz * d];

// Pointed window of half width w and height h, its frame at (x, z) facing out,
// by default towards -Z. The sides rise to 49% of the height, the arch passes
// through fixed points. Glass and mullions lie 3 and 6 mm in front of the
// frame, which lies 1 cm in front of the wall.
function arch(col, place, y, w, h, d = 0) {
  const at = (u, v) => place(u * w, y + v * h, d);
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

function window(x, y, z, w, tone, h = 1.95, out = [0, -1]) {
  const at = facing(x, z, out);
  const bar = (u, y0, y1) =>
    poly(
      dark,
      at(-u, y0, 0.006),
      at(u, y0, 0.006),
      at(u, y1, 0.006),
      at(-u, y1, 0.006),
    );
  arch(dark, at, y, w, h);
  unlit(() => arch(tone, at, y + 0.096, w * 0.74, h - 0.234, 0.003));
  bar(0.0195, y, y + 0.81 * h);
  bar(w, y + 0.42 * h, y + 0.42 * h + 0.033);
}

// Diamond facing -Z.
const diamond = (col, x, y, z, w, h) =>
  poly(col, [x - w, y, z], [x, y - h, z], [x + w, y, z], [x, y + h, z]);

// ── Towers ──────────────────────────────────────────────────────────
// Square tower of half side h from base up to top, with two bronze bands, two
// windows, four turrets and a pyramid roof crowned by a star.
// The roof closes the walls. Where it is as wide as the upper band, it goes
// on from its walls; otherwise the wider of the two closes the other.
function tower(x, z, h, top, tone, banner, base = 0) {
  const eaves = 1.1 * h,
    overhang = eaves - h - 0.15;
  square(x, z, h, base, top, stone, false);
  square(x, z, h + 0.15, top - 2.7, top - 2.4, bronze);
  square(x, z, h + 0.15, top - 0.3, top, bronze, overhang < -1e-9);
  for (const s of [-1, 1]) {
    window(x + s * 0.42 * h, top - 2.4, z - h - 0.01, 0.24 * h, tone);
    for (const t of [-1, 1]) {
      const u = x + s * 0.9 * h,
        v = z + t * 0.9 * h;
      square(u, v, 0.225, top, top + 0.9, masonry, false, false);
      pyramid(
        ring(u, v, 0.282 * Math.SQRT2, top + 0.9, 4),
        [u, top + 2.7, v],
        slate,
      );
    }
  }
  const roof = top + 3.3 * h;
  pyramid(
    ring(x, z, eaves * Math.SQRT2, top, 4),
    [x, roof, z],
    slate,
    overhang > 1e-9,
  );
  pyramid(ring(x, z, 0.15, roof, 4), [x, roof + 1.5, z], gold);
  unlit(() => diamond(warm, x, roof + 0.9, z - 0.12, 0.3, 0.6));
  if (banner) flag(x, z - h - 0.01);
}

// Banner facing -Z at z, its tip at height y. Its layers stay within 1 cm of
// the cloth.
function flag(x, z, y = 1.8, col = 0xaa3042) {
  flatZ(col, x - 0.495, x + 0.495, y + 0.9, y + 3.9, z);
  poly(col, [x + 0.495, y + 0.9, z], [x - 0.495, y + 0.9, z], [x, y, z]);
  for (const u of [-0.444, 0.444])
    flatZ(gold, x + u - 0.018, x + u + 0.018, y + 0.9, y + 3.9, z - 0.003);
  diamond(gold, x, y + 2.4, z - 0.003, 0.3, 0.9);
  diamond(col, x, y + 2.4, z - 0.005, 0.165, 0.6);
  flatZ(warm, x - 0.018, x + 0.018, y + 1.02, y + 3.42, z - 0.007);
}

// ── Bridge and aqueduct across the city at z = 27 ───────────────────
// Each arch half follows the same profile, scaled to the span.
const profile = [
  [1, 0],
  [0.94, 0.6],
  [0.72, 1.2],
  [0.43, 1.8],
  [0, 2.7],
];

// An arch of half span w between two piers, its spandrels up to top, with
// a bronze cornice and merlons every 0.9 m. Each half is a solid open
// at the top, which the cornice closes, its end hidden in the pier; a pier
// shared by two arches is drawn once.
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
        3 + h,
      ]);
      const at = ([u, y], z, lift = 0) => [u, y + lift, z];
      const col = k % 2 ? 0x59495b : 0x50445a;
      poly(col, ...m([at(a, z0), at(b, z0), [b[0], top, z0], [a[0], top, z0]]));
      poly(col, ...m([at(a, z1), [a[0], top, z1], [b[0], top, z1], at(b, z1)]));
      poly(dark, ...m([at(a, z0), at(a, z1), at(b, z1), at(b, z0)]));
      if (k === 0)
        poly(
          col,
          ...m([at(a, z0), [a[0], top, z0], [a[0], top, z1], at(a, z1)]),
        );
      poly(
        gold,
        ...m([
          at(a, z0 - 0.01),
          at(b, z0 - 0.01),
          at(b, z0 - 0.01, 0.168),
          at(a, z0 - 0.01, 0.168),
        ]),
      );

      // The gold band runs on the back too, in front of the wall.
      poly(
        gold,
        ...m([
          at(a, z1 + 0.01),
          at(a, z1 + 0.01, 0.168),
          at(b, z1 + 0.01, 0.168),
          at(b, z1 + 0.01),
        ]),
      );
    }
    const pier = s < 0 ? x - w - 0.9 : x + w,
      key = `${pier} ${z0}`;
    if (!piers.has(key)) box(pier, pier + 0.9, z0, z1, 0, top + 0.9, masonry);
    piers.add(key);
  }

  // The cornice juts out over the ends of the piers as over their sides.
  box(
    x - w - 0.975,
    x + w + 0.975,
    z0 - 0.075,
    z1 + 0.075,
    top,
    top + 0.24,
    bronze,
  );
  const n = Math.floor(w / 0.9);
  for (let k = -n; k <= n; k++)
    box(
      x + 0.9 * k - 0.21,
      x + 0.9 * k + 0.21,
      z0 + 0.15,
      z1 - 0.15,
      top + 0.24,
      top + 0.78,
      masonry,
      true,
      false,
    );
}
span(0, 2.7, 26.4, 27.6, 6.6);
for (const x of [-17.4, -12.6, -7.8, 7.8, 12.6, 17.4])
  span(x, 1.95, 26.7, 27.9, 6);

// Bridges over the canals on both sides of the city, in one row: the middle
// ones end just inside the towers.
for (const s of [-1, 1])
  for (let k = 0; k < 5; k++) {
    const z = 4.5 + 11.4 * k;
    span(s * 24.37, 2.03, z, z + 1.2, 6.3);
  }
tower(-4.2, 27.3, 1.2, 8.4, glass, true);
tower(4.2, 27.3, 1.2, 8.4, glass, true);
tower(-21, 27.3, 1.35, 9, gold);
tower(21, 27.3, 1.35, 9, gold);

// ── Cathedral ───────────────────────────────────────────────────────
// Rose window of radius r: rings of tracery and twelve petals, each layer
// 2 mm in front of the one below.
function rose(x, y, z, r) {
  for (const [f, dz, col] of [
    [1, 0, bronze],
    [0.9, 0.002, dark],
    [0.75, 0.004, 0xae3742],
    [0.66, 0.006, dark],
  ])
    disk(x, y, z - dz, r * f, col, 24);
  unlit(() => {
    for (let k = 0; k < 12; k++) {
      const a = k * 30 * deg,
        at = (d, s) => [
          x + r * (d * Math.cos(a) - s * Math.sin(a)),
          y + r * (d * Math.sin(a) + s * Math.cos(a)),
          z - 0.008,
        ];
      const col = k % 2 ? warm : gold;
      poly(col, at(0.2, 0), at(0.82, 0), at(0.482, 0.08775));
      poly(col, at(0.82, 0), at(0.2, 0), at(0.482, -0.08775));
    }
    disk(x, y, z - 0.008, r * 0.18, warm, 12);
  });
}

// The side walls of the door end inside the towers, under the gable block.
for (const s of [-1, 1])
  box(s < 0 ? -3.9 : 1.95, s < 0 ? -1.95 : 3.9, 49.05, 51.15, 0, 10.8, stone);
box(-3.9, 3.9, 49.05, 51.15, 6, 12, stone);

// The body behind the façade: a high nave and two low aisles, one closed solid
// hollow inside. Its roof goes on from the gable of the façade, and its front
// ends in the towers. Measures of the right half; the left one mirrors it.
const GABLE = 49.05,
  FRONT = 51.15,
  APSE = 59.55,
  BACK = 60.75,
  nave = { x: 4.2, eave: 16.2 - (4.2 * 4.2) / 3.9 },
  aisle = { x: 6.85, eave: 6.6, top: 9.25, inside: 6.55 },
  arm = { x: 8.6, z: 58.65, ridge: 8.4 };
for (const s of [-1, 1]) {
  // Polygons facing outwards, given on the right half.
  const m = (col, ...points) => {
    const mirrored = points.map(([x, y, z]) => [s * x, y, z]);
    poly(col, ...(s < 0 ? mirrored.reverse() : mirrored));
  };
  const front = (col, z, ...points) =>
    m(col, ...points.map(([x, y]) => [x, y, z]));
  const back = (col, z, ...points) => front(col, z, ...points.toReversed());

  // Strip between two points of the section, from z0 to z1.
  const strip = (col, [xa, ya], [xb, yb], z0, z1) =>
    m(col, [xa, ya, z0], [xb, yb, z0], [xb, yb, z1], [xa, ya, z1]);
  const wall = stone[s < 0 ? 3 : 1],
    top = [0, 16.2],
    gable = [3.9, 12],
    eave = [nave.x, nave.eave],
    joint = [nave.x, aisle.top],
    rim = [aisle.x, aisle.eave],
    foot = [aisle.x, 0],
    crown = [0, 8.1],
    spring = [2.1, 6],
    corner = [aisle.inside, 6],
    floor = [aisle.inside, 0];

  // The gable, its roof leaning out over the façade.
  front(0x544858, GABLE, [0, 12], gable, top);
  strip(dark, gable, [0, 12], GABLE, FRONT);
  doubleSided(() => strip(slate[0], top, gable, 48.9, GABLE));
  strip(slate[0], top, gable, GABLE, FRONT);

  // The front, inside the towers and behind the gable.
  front(stone[0], FRONT, crown, spring, [2.1, 12], [0, 12]);
  front(stone[0], FRONT, spring, [nave.x, 6], eave, gable, [2.1, 12]);
  front(stone[0], FRONT, [nave.x, 6], corner, rim, joint);
  front(stone[0], FRONT, floor, foot, rim, corner);

  // Roofs and walls. The roof of the aisle leaves room for that of the arm.
  const ridge = (arm.z + BACK) / 2,
    valley = aisle.x + aisle.eave - arm.ridge;
  strip(slate[0], top, eave, FRONT, BACK);
  strip(wall, eave, joint, FRONT, BACK);
  strip(wall, rim, foot, FRONT, arm.z);
  const lean = slate[s < 0 ? 3 : 1];
  m(
    lean,
    [...joint, FRONT],
    [...rim, FRONT],
    [...rim, arm.z],
    [valley, arm.ridge, ridge],
    [...joint, ridge],
  );
  m(
    lean,
    [...joint, ridge],
    [valley, arm.ridge, ridge],
    [...rim, BACK],
    [...joint, BACK],
  );

  // The arm ends just inside the outer tower.
  const end = [arm.x, aisle.eave];
  front(stone[0], arm.z, foot, [arm.x, 0], end, rim);
  m(
    slate[0],
    [...rim, arm.z],
    [...end, arm.z],
    [arm.x, arm.ridge, ridge],
    [valley, arm.ridge, ridge],
  );
  m(
    slate[2],
    [...end, BACK],
    [...rim, BACK],
    [valley, arm.ridge, ridge],
    [arm.x, arm.ridge, ridge],
  );
  m(
    wall,
    [arm.x, 0, arm.z],
    [arm.x, 0, BACK],
    [...end, BACK],
    [arm.x, arm.ridge, ridge],
    [...end, arm.z],
  );

  // The back.
  back(stone[2], BACK, [0, 0], [arm.x, 0], end, [0, aisle.eave]);
  back(stone[2], BACK, [0, aisle.eave], rim, joint, [0, aisle.top]);
  back(stone[2], BACK, [0, aisle.top], joint, eave, top);

  // Inside: the wall and the ceiling of the aisle, the vault of the nave and
  // the wall of the apse.
  strip(stone[s < 0 ? 1 : 3], floor, corner, FRONT, APSE);
  strip(slate[1], corner, spring, FRONT, APSE);
  strip(slate[1], spring, crown, FRONT, APSE);
  front(stone[0], APSE, [0, 0], floor, corner, [0, 6]);
  front(stone[0], APSE, [0, 6], spring, crown);

  // Windows of the nave, of the aisle on both faces and of the back. The last
  // one of the aisle would open towards the arm: it shows only inside.
  for (const z of [53.1, 55.5, 57.9]) {
    window(s * (nave.x + 0.01), 9.45, z, 0.42, warm, 1.95, [s, 0]);
    window(s * (aisle.inside - 0.01), 1.2, z, 0.42, glass, 4.5, [-s, 0]);
    if (z < 57) window(s * (aisle.x + 0.01), 1.2, z, 0.42, glass, 4.5, [s, 0]);
  }
  window(s * 5.55, 1.2, BACK + 0.01, 0.42, glass, 4.5, [0, 1]);
  window(s * 1.8, 7.2, BACK + 0.01, 0.6, warm, 5.1, [0, 1]);

  // Two towers flank the façade, two rise from the roof of the nave and two
  // close the arms.
  tower(s * 5.1, 50.1, 1.8, 15.9, warm);
  tower(s * 2.7, 57.6, 1.5, 18.9, glass, false, nave.eave);
  tower(s * 9.9, 59.7, 1.35, 11.4, gold);
}
rose(0, 9.3, 49.04, 2.4);

// The windows of the apse; the outer ones end below the ceiling of the aisles.
for (const [x, h] of [
  [1.2, 5.7],
  [2.7, 4.5],
  [5.4, 4.5],
])
  for (const s of [-1, 1]) window(s * x, 1.2, 59.544, 0.42, glass, h);

// The small rose stands in front of the windows' frames.
rose(0, 5.4, 59.542, 0.9);

// The pillars of the nave with their ribs, and the bronze columns of the
// aisles, behind the towers.
[51.9, 54.3, 56.7, 58.8].forEach((z, k) => {
  for (const s of [-1, 1]) {
    const x = s * 1.8;
    square(x, z, 0.195, 0, 6, masonry);
    square(x, z, 0.255, 1.2, 1.365, bronze);
    square(x, z, 0.3, 5.76, 6, gold);
    if (k > 0) prism(s * 4.2, z, 6, 0.3, 0.3, 0, 6, bronze);

    // Both halves of the rib face the same way, as one flat piece.
    const points = [
      [x, 6, z],
      [0, 7.8, z],
      [0, 8.1, z],
      [x, 6.3, z],
    ];
    poly(bronze, ...(s < 0 ? points.reverse() : points));
  }
});
for (const x of [-1.38, 1.38]) lamp(x, 53.7);

// Carpet, over the strips of the street, and altar.
for (let k = 0; k < 6; k++) {
  const z = 51 + 1.2 * k;
  flat(0xaa3042, -0.6, 0.6, z, z + 1.2, 0.008);
}
flat(gold, -0.54, -0.513, 51, 58.2, 0.01);
flat(gold, 0.54, 0.567, 51, 58.2, 0.01);
box(-1.2, 1.2, 57.9, 59.1, 0, 0.165, masonry);
box(-0.9, 0.9, 58.05, 58.95, 0.165, 0.33, masonry, true, false);
box(-0.6, 0.6, 58.2, 58.8, 0.33, 0.495, masonry, true, false);
prism(0, 58.5, 6, 0.45, 0.27, 0.495, 1.395, bronze);
unlit(() =>
  poly(
    glass,
    [-0.33, 1.8, 58.5],
    [0, 2.49, 58.5],
    [0.33, 1.8, 58.5],
    [0, 1.11, 58.5],
  ),
);

// ── Pavilion on the cross canal ─────────────────────────────────────
{
  // Clear of the bridge and of the houses. The columns stand whole on the
  // highest step.
  const x = -15.85,
    z = 39.4;
  [4.35, 4.05, 3.75].forEach((r, k) =>
    prism(x, z, 12, r, r, 0.3 * k, 0.3 * (k + 1), masonry),
  );
  for (let k = 0; k < 12; k++) {
    const a = k * 30 * deg,
      u = x + 3.3 * Math.cos(a),
      v = z + 3.3 * Math.sin(a);
    prism(u, v, 6, 0.3, 0.3, 0.9, 5.7, masonry, false);
    prism(u, v, 6, 0.45, 0.45, 5.7, 6, bronze);
  }

  // The frieze is open below, towards the columns; the bottom of the roof
  // is the ceiling.
  const rimRadius = 3.6;
  doubleSided(() =>
    prism(x, z, 12, 3.9, rimRadius, 6, 6.9, masonry, false, false),
  );
  prism(x, z, 12, rimRadius, 2.88, 6.9, 9, slate, false, false);
  poly(masonry[3], ...ring(x, z, rimRadius, 6.9, 12).toReversed());
  pyramid(ring(x, z, 2.88, 9, 12), [x, 11.1, z], slate, false);
  pyramid(ring(x, z, 0.24, 11.1, 6), [x, 13.5, z], gold);
  disk(x, 3.3, z - 0.3, 1.5, 0x248b94, 24);
  unlit(() => disk(x, 3.3, z - 0.31, 1.38, glass, 24));
}

// ── Sailing boats on the cross canal ────────────────────────────────
// Hexagonal ring stretched along x.
const hull = (x, z, rx, rz, y) =>
  ring(0, 0, 1, y, 6).map(([u, , v]) => [x + rx * u, y, z + rz * v]);
for (const [x, z] of [
  [-7, 39],
  [6.6, 39],
  [12.9, 41],
]) {
  solid(hull(x, z, 2.7, 0.6, 0), hull(x, z, 3.645, 0.81, 0.9), slate);
  square(x, z, 0.0825, 0.9, 7.2, bronze);
  poly(0xe6bc89, [x - 0.12, 6.9, z], [x - 2.4, 2.1, z], [x - 0.12, 2.1, z]);
  poly(0xaa3042, [x + 0.12, 6.9, z], [x + 2.4, 2.1, z], [x + 0.12, 2.1, z]);

  // The mast shows through the cloth, behind the emblem.
  flag(x, z - 0.08, 2.1, 0x742235);
}

// ── Houses ──────────────────────────────────────────────────────────
// A 3.3 m square house with walls up to h, facing -Z: two windows below,
// a door, a gable window, three windows on each side and a chimney.
const facades = [
  masonry,
  [0x625669, 0x373850, 0x3e3149, 0x524458],
  [0x714555, 0x492c44, 0x432d41, 0x4a344b],
];

// A polygon seen from outside along out, whichever way its points turn.
// Turning it keeps the first point, where the fan starts.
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
      ? [a, ...points.slice(1).reverse()]
      : points),
  );
}

function house(x, z0, h, facade) {
  const x0 = x - 1.65,
    x1 = x + 1.65,
    z1 = z0 + 3.3,
    top = h + 2.1;

  // The cornice steps out of the top of the walls, and the roof closes
  // them: walls and roof are one solid, with nothing inside.
  const rings = [
    rect(x0, x1, z0, z1, 0),
    rect(x0, x1, z0, z1, h - 0.18),
    rect(x0 - 0.06, x1 + 0.06, z0 - 0.06, z1 + 0.06, h - 0.18),
    rect(x0 - 0.06, x1 + 0.06, z0 - 0.06, z1 + 0.06, h),
  ];
  [facade, bronze, bronze].forEach((material, k) =>
    solid(rings[k], rings[k + 1], material, false, false),
  );

  // The roof leans out over the cornice at the sides; the gables stand on
  // the cornice at the front and the back.
  const front = z0 - 0.06,
    back = z1 + 0.06,
    eave = h - 0.09;
  for (const s of [-1, 1]) {
    const wall = s < 0 ? x0 - 0.06 : x1 + 0.06,
      edge = s < 0 ? x0 - 0.15 : x1 + 0.15;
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
      [x0 - 0.15, eave, z],
      [x0 - 0.06, h, z],
      [x1 + 0.06, h, z],
      [x1 + 0.15, eave, z],
    );
  }
  for (const s of [-1, 1]) {
    box(
      x + s * 1.545 - 0.0975,
      x + s * 1.545 + 0.0975,
      z0 - 0.09,
      z0,
      0,
      h,
      bronze,
    );
    window(x + s * 0.957, h - 1.8, z0 - 0.01, 0.264, gold, 1.44);
    const u = s < 0 ? x0 - 0.01 : x1 + 0.01;
    [gold, dark, gold].forEach((col, k) => {
      const z = z0 + 0.75 + 0.9 * k,
        [a, b, c, d] = [
          [u, h - 1.5, z - 0.165],
          [u, h - 1.5, z + 0.165],
          [u, h - 0.39, z + 0.165],
          [u, h - 0.39, z - 0.165],
        ];
      const draw = () =>
        s > 0 ? poly(col, a, b, c, d) : poly(col, a, d, c, b);
      if (col === gold) unlit(draw);
      else draw();
    });
  }
  arch(dark, facing(x, z0 - 0.01, [0, -1]), 0, 0.51, 1.74);
  window(x, h + 0.075, z0 - 0.07, 0.216, warm, 1.14);
  square(x + 0.891, z0 + 2.55, 0.225, h + 0.6, h + 2.1, masonry, true, false);
}

// Three houses on each side of the street, in eight rows.
[-2.25, 2.85, 7.95, 13.05, 18.15, 43.95, 49.65, 54.75].forEach((z, row) =>
  [-9.3, -13.5, -17.7, 9.3, 13.5, 17.7].forEach((x, k) => {
    const [h, facade] = case_[(k < 3 ? 0 : 24) + row * 3 + (k % 3)];
    house(x, z, h, facades[facade]);
  }),
);

// Towers along the edges of the city, each of its own height.
[6.6, 10.2, 9.9, 6.6, 5.4, 9.6, 9.6, 9.9, 9.3, 8.7, 6, 10.2, 7.8].forEach(
  (top, k) => tower(-25.2 + 4.2 * k, -5.1, 1.2, top, gold),
);
[11.7, 11.7, 12, 12.3, 6.6, 6.6].forEach((top, k) =>
  tower(-29.1, 3.9 + 9.6 * k, 1.2, top, gold),
);
[11.4, 7.2, 7.5, 9.3, 12.3, 10.5].forEach((top, k) =>
  tower(29.1, 3.9 + 9.6 * k, 1.2, top, gold),
);
[12.9, 16.5, 11.4, 14.4, 12.9, 14.7].forEach((top, k) =>
  tower(-21 + 8.4 * k, 64.5, 1.35, top, gold),
);

save(520);
