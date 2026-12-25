// Run with node tools/worlds/aureval.js [output.TXT]. Architectural coordinates in metres, Y up.
import { createWorld, tau } from "../model.js";
const {
  local,
  poly,
  panel,
  paving,
  disk,
  doubleSided,
  boundary,
  unlit,
  background,
  save,
  ...model
} = createWorld("aureval");
const stone = 0xefcf94,
  ivory = 0xffe8ac,
  white = 0xfff5cf,
  shade = 0xb99877,
  recess = 0x705966,
  deep = 0x302d43,
  glass = 0x49617b,
  lead = 0x53627a,
  gold = 0xffc65a;
const box = (x, y, z, w, h, d, col = stone, side = shade, top = white, open) =>
  model.box(x, y, z, w, h, d, col, side, top, open);

// Flat decorations stand this far off what they lie on, a layer at a time,
// so that a whole stack stays about a centimetre off the wall.
const layer = 0.002;

// A tapered prism. Where two stand one on the other with the same ring,
// the caps between them are left out: base or top false.
function taper(
  x,
  y,
  z,
  r,
  h,
  end,
  col = ivory,
  n = 8,
  { base = true, top = true } = {},
) {
  const pt = (i, b) => [
    x + Math.cos((tau * i) / n) * (b ? end : r),
    y + b * h,
    z + Math.sin((tau * i) / n) * (b ? end : r),
  ];
  for (let i = 0; i < n; i++) {
    const c = [shade, recess, shade, stone, ivory, col, col, shade][
      Math.floor((i * 8) / n)
    ];
    const wall =
      col === lead ? (i < n / 2 ? deep : i < n * 0.75 ? glass : lead) : c;
    poly(
      wall,
      pt(i, 0),
      pt(i + 1, 0),
      pt(i + 1, 1),
      ...(end ? [pt(i, 1)] : []),
    );
  }
  const ring = (b) => Array.from({ length: n }, (_, i) => pt(i, b));
  if (base) poly(shade, ...ring(0).reverse());
  if (end && top) poly(col === lead ? lead : ivory, ...ring(1));
}

function pinnacle(x, y, z, r, h) {
  box(x, y, z, r * 1.4, h * 0.32, r * 1.4, ivory);
  taper(x, y + h * 0.32, z, r * 1.25, h * 0.68, 0, ivory, 4);
}

// The corners of a pointed arch facing -Z, from the springing line y to the
// apex y + h.
function archPoints(x, y, z, w, h, n) {
  const r = w / 2,
    b = y + h - Math.min(w * 0.79, h * 0.65);
  const points = [
    [x - r, y, z],
    [x + r, y, z],
  ];
  for (let i = 0; i <= n; i++) {
    const t = (2 * i) / n - 1;
    points.push([
      x - r * t,
      b + (y + h - b) * Math.sqrt(1 - Math.abs(t) * 0.62 - t * t * 0.38),
      z,
    ]);
  }
  return points;
}

function arch(x, y, z, w, h, col, n = 6) {
  poly(col, ...archPoints(x, y, z, w, h, n));
}

// The sides and the back of a block shaped as a lancet, d deep: the outer
// arch drawn at z closes it.
function archBlock(x, y, z, w, h, d, col, n = 6) {
  const front = archPoints(x, y, z, w, h, n),
    back = archPoints(x, y, z + d, w, h, n);
  front.forEach((p, i) => {
    const j = (i + 1) % front.length;
    poly(col, front[j], p, back[i], back[j]);
  });
  poly(col, back[0], ...back.slice(1).reverse());
}

// Recessed lancets with nested archivolts.
function lancet(x, y, z, w, h, outer = ivory, inner = deep) {
  arch(x, y, z, w, h, outer);
  arch(x, y + 0.08 * w, z - layer, w * 0.79, h - 0.23 * w, recess);
  arch(x, y + 0.11 * w, z - 2 * layer, w * 0.59, h - 0.37 * w, inner);
}

function rose(x, y, z, r) {
  for (const [i, c] of [shade, white, stone, recess, ivory, deep].entries())
    disk(x, y, z - i * layer, r * (1 - i * 0.035), c, 48);
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24;
    const p = (u, v, dz = 0) => [
      x + r * (u * Math.cos(a) - v * Math.sin(a)),
      y + r * (u * Math.sin(a) + v * Math.cos(a)),
      z - 6 * layer - dz,
    ];
    poly(
      i % 2 ? 0x627996 : 0x955c54,
      p(0.23, 0),
      p(0.58, -0.06),
      p(0.76, 0),
      p(0.58, 0.06),
    );

    // The bar, in front of the glass it crosses.
    poly(
      stone,
      p(0.17, -0.014, layer),
      p(0.83, -0.012, layer),
      p(0.83, 0.012, layer),
      p(0.17, 0.014, layer),
    );
    const cx = x + r * 0.715 * Math.cos(a),
      cy = y + r * 0.715 * Math.sin(a);
    disk(cx, cy, z - 8 * layer, r * 0.096, ivory, 10);
    disk(cx, cy, z - 9 * layer, r * 0.067, glass, 10);
  }
  disk(x, y, z - 8 * layer, r * 0.27, ivory);
  disk(x, y, z - 9 * layer, r * 0.215, deep);
  disk(x, y, z - 10 * layer, r * 0.13, gold);
}

function portal(x, w, h) {
  const dw = w * 0.52;
  for (let i = 0; i < 9; i++) {
    const width = w - i * 0.69,
      z = -(i + 2) * layer;
    const color = [
      shade,
      ivory,
      shade,
      stone,
      recess,
      stone,
      recess,
      shade,
      deep,
    ][i];
    arch(x, 5.35, z, width, h - i * 0.56 - 5, color, 12);
    for (const s of [-1, 1]) {
      const edge = (width - dw) / 2;
      if (edge > 0) panel(x + (s * (dw + edge)) / 2, 0.35, z, edge, 5, color);
    }
  }
  for (const s of [-1, 1]) {
    // Heavy oak leaves folded back against the jambs.
    local(x + (s * dw) / 2, 0, -s * 1.31, () => {
      const u = (-s * dw) / 4;
      box(u, 0.4, 0, dw / 2, 4.94, 0.17, 0x53333a, deep);
      for (const v of [1, 2.8, 4.7])
        box(u, v, 0, dw * 0.49, 0.12, 0.24, 0xb58149);
      box(u, 0.5, 0, 0.12, 4.7, 0.23, 0x956147);
    });
    for (let k = 0; k < 4; k++) {
      const u = x + s * (dw / 2 + 0.3 + k * 0.56);
      box(u, 0.35, -0.66, 0.28, 6, 0.32, k % 2 ? stone : ivory);
      pinnacle(u, 6.35, -0.66, 0.28, 1.25);
    }
  }

  // The reliefs of the tympanum, in front of the last arch.
  const relief = -11 * layer;
  box(x, 5.24, -0.4, dw + 0.38, 0.2, 1.1, ivory);
  for (let i = 0; i < 3; i++) {
    const width = dw * (1 - i * 0.22);
    panel(x, 5.46 + i * 1.1, relief, width, 0.17, ivory);
    for (let k = -3 + i; k <= 3 - i; k++)
      arch(x + k * 0.71, 5.67 + i * 1.1, relief, 0.53, 0.85, stone, 4);
  }
}

// West front, gallery of kings and twin belfries.
box(0, 5.4, 0.45, 41, 38.6, 0.9);
for (const s of [-1, 1]) {
  box(s * 6.983, 0, 0.45, 7.466, 5.4, 0.9);

  // A centimetre inside the corner, so as not to meet the front on an edge.
  box(s * 18.437, 0, 0.45, 4.106, 5.4, 0.9);
  box(s * 19.3, 0, 6.45, 2.4, 13.15, 11.1);

  // The tower is one solid from the vault of the aisle to the top of the
  // belfry. It starts low enough to hold the ends of the arcade.
  box(s * 13.65, 13.15, 6.8, 13.7, 55.45, 13.6);
}
box(0, 36, 6, 13.6, 8, 12);
for (let i = 0; i < 4; i++)
  box(
    0,
    i * 0.12,
    -2 + i * 0.47,
    47 - i,
    0.12,
    6 - i * 0.94,
    shade,
    shade,
    ivory,
  );
portal(0, 12.5, 14);
for (const s of [-1, 1]) portal(s * 13.55, 10.9, 12.8);
for (const y of [14.5, 20.6, 36.8, 44]) {
  box(0, y, -0.7, 41.6, 0.64, 1.65, ivory);
  panel(0, y - 0.36, -layer, 41, 0.36, recess);
}
const buttresses = [-19.75, -6.82, 6.82, 19.75];

// Whether a detail of half-width r at x lies wholly inside the buttresses of
// the front where they are w wide.
const inButtress = (x, r, w) =>
  buttresses.some((b) => Math.abs(x - b) + r <= w / 2);
for (let i = 0; i < 28; i++) {
  const x = (i - 13.5) * 1.43;
  lancet(x, 15.25, -2 * layer, 1.43, 5.17);

  // No king stands with his axis inside a buttress, where he would hardly
  // be seen.
  if (inButtress(x, 0, 1.53)) continue;
  box(x, 15.5, -0.49, 0.76, 0.48, 0.76);
  taper(x, 15.98, -0.45, 0.49, 2.5, 0.32, stone, 6, { top: false });
  taper(x, 18.48, -0.45, 0.32, 0.65, 0.27, ivory, 6, { base: false });
  taper(x, 19.13, -0.45, 0.33, 0.35, 0, ivory, 6);
  box(x, 19, -0.65, 0.62, 0.13, 0.48, gold);
  for (const sign of [-1, 1]) {
    box(x + sign * 0.31, 17.07, -0.67, 0.17, 1.16, 0.31, ivory);
    box(x + sign * 0.15, 16.03, -0.86, 0.09, 1.34, 0.09, shade);
    disk(x + sign * 0.095, 18.82, -0.711, 0.049, recess, 6);
  }
  box(x, 18.63, -0.71, 0.085, 0.21, 0.1, ivory);
}
const westRose = (z) => rose(0, 29, z, 5.7);
const transeptRose = (z) => rose(0, 24, z, 7);
westRose(-layer);

// The gallery: a parapet on the cornice, with its panels, and before it an
// arcade of slabs that carries the rail.
box(0, 21.24, -0.22, 41, 1.32, 0.44);
for (let i = -18; i <= 18; i++) {
  const x = i * 1.07;
  panel(x, 21.28, -0.45, 1.04, 1.28, recess);
  for (const dx of [-0.24, 0.24])
    if (!inButtress(x + dx, 0.19, 1.46)) {
      arch(x + dx, 21.24, -0.87, 0.38, 1.21, stone, 4);
      archBlock(x + dx, 21.24, -0.87, 0.38, 1.21, 0.04, shade, 4);
    }
}
box(0, 22.45, -0.9, 40, 0.22, 0.65, white);
for (const s of [-1, 1]) {
  const x = s * 13.65;
  arch(x, 21.6, -layer, 10.6, 14.75, shade);
  for (const d of [-2.15, 2.15]) {
    lancet(x + d, 22, -2 * layer, 4.15, 10, ivory, glass);
    panel(x + d, 22.6, -5 * layer, 0.18, 7.5, stone);
  }
  disk(x, 33, -2 * layer, 1.85, ivory);
  disk(x, 33, -3 * layer, 1.47, deep);
  for (let i = 0; i < 6; i++)
    disk(
      x + Math.cos((tau * i) / 6) * 0.91,
      33 + Math.sin((tau * i) / 6) * 0.91,
      -4 * layer,
      0.44,
      glass,
      8,
    );

  // The belfry is 13.7 m across and 13.6 m deep: on the faces turned a
  // quarter, its walls are five centimetres further out and its corners
  // five centimetres nearer.
  for (let i = 0; i < 4; i++) {
    const [half, depth] = i % 2 ? [6.8, 6.85] : [6.85, 6.8];
    local(x, 6.8, (Math.PI * i) / 2, () =>
      local(0, 6.8 - depth, 0, () => belfryFace(half)),
    );
  }
}

// The tracery of one face of a belfry, facing -Z, 2 × half wide.
function belfryFace(half) {
  for (const u of [-2.63, 2.63]) {
    lancet(u, 46, -6.8 - layer, 5.1, 20.5, stone);
    for (const k of [-0.8, 0.8])
      lancet(u + k, 47, -6.8 - 4 * layer, 1.55, 16.7, shade);
    for (let j = 0; j < 12; j++)
      panel(u, 48 + j * 0.94, -6.8 - 7 * layer, 2.96, 0.13, glass);

    // The mullion, a post sunk into the wall.
    box(u, 47, -6.8, 0.26, 15.9, 0.2, ivory);
  }
  for (const u of [-6, 0, 6]) box(u, 44.5, -7, 0.75, 22, 0.85, ivory);
  box(0, 66.6, -6.95, 14.3, 0.68, 1, ivory);
  for (let j = -7; j <= 7; j++) {
    const a = j * 0.87;
    panel(a, 67.46, -6.8 - layer, 0.54, 0.82, recess);
    disk(a, 67.87, -6.8 - 2 * layer, 0.23, stone, 6);
    disk(a, 67.87, -6.8 - 3 * layer, 0.13, deep, 6);
  }
  for (const k of [-1, 1]) {
    const a = (half - 0.44) * k;

    // A pier as high as the posts, sunk into the wall, and the ledges round it.
    box(a, 45, -6.98, 0.56, 21.5, 0.44, shade);
    for (let j = 0; j < 6; j++)
      box(a, 45 + j * 3.55, -7.32, 0.87, 0.23, 1.03, white);
  }
  box(0, 68.48, -6.9, 14, 0.52, 0.78, white);
}
for (let i = -10; i <= 10; i++) {
  const x = i * 1.88;
  lancet(x, 37.6, -2 * layer, 1.91, 6.15);
  if (!inButtress(x - 0.94, 0.125, 1.17))
    box(x - 0.94, 37.5, -0.76, 0.25, 5, 0.56, white);
}
for (const x of buttresses) {
  for (const [y, h, w] of [
    [0.45, 14, 1.88],
    [15, 5.8, 1.49],
    [21, 16, 1.48],
    [37.4, 7, 1.17],
  ]) {
    // They end inside the wall and inside the cornices, not behind them.
    box(x, y, -1.02, w, h, 2.26, ivory);
    box(x, y + h - 0.36, -1.09, w + 0.4, 0.4, 2.42, white);
    panel(x, y + 0.65, -2.16, w * 0.48, h - 1.47, shade);
  }
}

// Nave, transept and radial chapels.
function roof(x, y, z, w, h, d) {
  const l = [x - w / 2, y, z],
    r = [x + w / 2, y, z],
    t = [x, y + h, z],
    back = ([a, b, c]) => [a, b, c + d];
  poly(lead, l, r, t);
  poly(lead, back(r), back(l), back(t));
  poly(glass, l, t, back(t), back(l));
  poly(lead, t, r, back(r), back(t));
  poly(lead, l, back(l), back(r), r);
  box(x, y + h, z + d / 2, 0.42, 0.44, d, gold);
}

// A polygon seen from outside along out, whichever way its points turn.
// Turned round, it keeps its first point, so the fan starts from it.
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
      ? [points[0], ...points.slice(1).reverse()]
      : points),
  );
}

// A house on the quay, facing -Z, and its roof as one solid: walls up to
// h, eaves half a metre out over the front and the back, and the ridge
// rise above them. Nothing is left inside, between the walls and the roof.
const houseHalfWidth = 7.99;

function house(h, rise, plaster) {
  const x = houseHalfWidth,
    wall = 9,
    eave = 9.5,
    top = h + rise;
  outward(
    shade,
    [0, -1, 0],
    [-x, 0, -wall],
    [x, 0, -wall],
    [x, 0, wall],
    [-x, 0, wall],
  );
  for (const s of [-1, 1]) {
    outward(
      plaster,
      [0, 0, s],
      [-x, 0, s * wall],
      [x, 0, s * wall],
      [x, h, s * wall],
      [-x, h, s * wall],
    );
    outward(
      shade,
      [s, 0, 0],
      [s * x, 0, -wall],
      [s * x, 0, wall],
      [s * x, h, wall],
      [s * x, h, -wall],
    );

    // The gable, on the plane of the side wall.
    outward(
      lead,
      [s, 0, 0],
      [s * x, top, 0],
      [s * x, h, -eave],
      [s * x, h, -wall],
      [s * x, h, wall],
      [s * x, h, eave],
    );

    // Under the eave, and the slope above it.
    outward(
      lead,
      [0, -1, 0],
      [-x, h, s * eave],
      [x, h, s * eave],
      [x, h, s * wall],
      [-x, h, s * wall],
    );
    outward(
      s < 0 ? glass : lead,
      [0, 1, s],
      [-x, h, s * eave],
      [x, h, s * eave],
      [x, top, 0],
      [-x, top, 0],
    );
  }
  box(0, top, 0, 16, 0.44, 0.42, shade, gold);
}

// A dormer on the front slope of a house, from 15 cm past the eave back to
// z. Its floor is cut at the eave: the strip that juts out shows from
// below; the rest lies on the underside of the eave and in the house, lead
// like the eave.
function dormer(x, y, z, plaster) {
  const l = x - 1.275,
    r = x + 1.275,
    t = y + 2.3,
    front = -9.65,
    eave = -9.5;
  poly(plaster, [l, y, front], [r, y, front], [r, t, front], [l, t, front]);
  poly(shade, [r, y, front], [r, y, z], [r, t, z], [r, t, front]);
  poly(plaster, [r, y, z], [l, y, z], [l, t, z], [r, t, z]);
  poly(shade, [l, y, z], [l, y, front], [l, t, front], [l, t, z]);
  poly(white, [l, t, front], [r, t, front], [r, t, z], [l, t, z]);
  poly(shade, [l, y, eave], [r, y, eave], [r, y, front], [l, y, front]);
  poly(lead, [l, y, z], [r, y, z], [r, y, eave], [l, y, eave]);
}

// The walls of the nave and the roofs of the aisles are thin shells, open
// where they meet: drawn on both sides.
doubleSided(() => {
  for (const s of [-1, 1]) {
    local(0, 56, (s * Math.PI) / 2, () => {
      for (const u of [-27, 27]) {
        panel(u, 20, -8, 38, 14, shade);
        panel(u, 14, -13, 38, 6, shade);

        // A centimetre into the transept, behind the inner walls of the
        // aisle that reach as far.
        panel(u - Math.sign(u) * 0.005, 0, -18, 38.01, 14, shade);
      }
    });
    for (const z of [29, 83]) {
      paving(s * 10.5, z, 5, 38, 20, white);
      paving(s * 15.5, z, 5, 38, 14, white);
    }
  }
});

// At the west end too, five centimetres behind the spandrels above the
// first bay, so its gable never shows below the flat ceiling.
roof(0, 34, 12.05, 17, 11, 89.95);

function flying(x, y, z) {
  // Two curved stone ribs bridging the aisle.
  for (const level of [0, 8]) {
    for (let i = 0; i < 8; i++) {
      const p = (k, dh, dz) => [
        x,
        y + level * 0.44 + (10 + level * 0.5) * Math.sqrt(1 - k / 8) + dh,
        z - (13 * k) / 8 + dz,
      ];
      const a = p(i, 0, 0),
        b = p(i + 1, 0, 0),
        c = p(i + 1, 1.18, 0),
        d = p(i, 1.18, 0);
      const shift = (q) => [q[0] + 1.12, q[1], q[2]];
      poly(ivory, a, b, c, d);
      poly(shade, shift(d), shift(c), shift(b), shift(a));
      poly(white, d, c, shift(c), shift(d));
      poly(recess, b, a, shift(a), shift(b));
      if (i === 0) poly(shade, a, d, shift(d), shift(a));
      if (i === 7) poly(shade, b, shift(b), shift(c), c);
    }
  }
}
const bayCenters = [-40, -32, -24, -16, 16, 24, 32, 40];
const bayWindows = [
  [18, 1, 12, 6],
  [13, 14, 5.5, 5],
  [8, 21, 12.5, 6],
];

function bay(x) {
  for (const [z, y, h, w] of bayWindows) {
    lancet(x, y, -z - layer, w, h, ivory, glass);
    for (const d of [-1, 0, 1])
      panel(x + d, y + 0.7, -z - 4 * layer, 0.2, h * 0.62, stone);
  }

  // Two centimetres clear of the wall of the aisle, so that its inner face
  // does not lie on the wall.
  box(x - 3.5, 0, -20.01, 1.8, 15, 3.98, stone);
  for (const y of [1, 8, 14.65, 18.65])
    box(x - 3.5, y, -20, 2.1, 0.36, 4.3, ivory);
  lancet(x - 3.5, 9, -22.01, 1.3, 5, ivory, shade);
  for (const u of [-2, -1, 0, 1, 2]) pinnacle(x + u, 14.3, -18, 0.34, 1.7);
  box(x - 3.5, 15, -20, 1.5, 4.2, 3, ivory);
  pinnacle(x - 3.5, 19.2, -20, 1.08, 6);
  flying(x - 4.06, 14, -8);
}
for (const s of [-1, 1])
  local(0, 56, (s * Math.PI) / 2, () => {
    for (const x of bayCenters) bay(x);

    // The ledges over the windows run unbroken along the four bays on each
    // side of the transept, outside the wall, clear of the aisle inside.
    for (const sign of [-1, 1])
      for (const [z, y, h] of bayWindows)
        box(sign * 28, y + h, -z - 0.1, 32, 0.36, 0.8, ivory);

    // The transept arm, open at both ends, is a shell. The roof covers it
    // and the ground carries it.
    doubleSided(() => {
      for (const u of [-8, 8])
        poly(shade, [u, 0, -24], [u, 0, -18], [u, 34, -18], [u, 34, -24]);
    });
    doubleSided(() => panel(0, 0, -24, 16, 34, stone));
    for (const sign of [-1, 1])
      local(sign * 8, -13, (sign * Math.PI) / 2, () =>
        panel(0, 14, 0, 10, 20, shade),
      );
    roof(0, 34, -24, 16, 11, 24);
    transeptRose(-24 - layer);
    lancet(0, 0.1, -24 - layer, 10, 14);
    for (const u of [-7, 7]) {
      box(u, 0, -24, 1.6, 35, 2.4, ivory);
      pinnacle(u, 35, -24, 1.3, 7);
    }
    for (let i = -5; i <= 5; i++)
      lancet(i * 1.14, 13, -24 - 4 * layer, 1.09, 4);
    for (const sign of [-1, 1])
      local(sign * 8, -18, (sign * Math.PI) / 2, () => {
        for (const u of [-3, 0, 3]) {
          lancet(u, 15, -layer, 2.95, 15, ivory, glass);
          box(u - 1.48, 0, -0.22, 0.4, 34, 0.6, ivory);
        }
      });
    disk(0, 37, -24 - layer, 2.1, ivory);
    disk(0, 37, -24 - 2 * layer, 1.75, deep);
  });
const apseWindows = [
  [18, 0, 14],
  [13, 14, 6],
  [8, 20, 14],
];
for (let i = -4; i <= 4; i++)
  local(0, 102, Math.PI + (i * Math.PI) / 9, () => {
    // The roofs of the ambulatories lean on the next wall in; the last
    // one closes at the middle.
    apseWindows.forEach(([r, y, h], k) => {
      const w = 2 * r * Math.tan(Math.PI / 18),
        rise = r === 8 ? 11 : 4,
        top = y + h;
      lancet(0, y + 1, -r - layer, w * 0.87, h - 1.5, ivory, glass);
      const inner = apseWindows[k + 1]?.[0] ?? 0,
        f = inner / r,
        at = (t) => top + rise * (1 - t);
      doubleSided(() => {
        panel(0, y, -r, w, h, stone);
        poly(
          lead,
          [-w / 2, top, -r],
          [w / 2, top, -r],
          ...(inner
            ? [
                [(f * w) / 2, at(f), -inner],
                [(-f * w) / 2, at(f), -inner],
              ]
            : [[0, top + rise, 0]]),
        );
      });
    });
    box(0, 0, -20, 1.55, 19, 4);
    pinnacle(0, 19, -20, 1, 6);

    // A centimetre clear of the wall, so that its end does not lie on it.
    flying(-0.56, 14, -8.01);
    for (const y of [1, 9, 15, 18.6]) box(0, y, -20, 1.86, 0.35, 4.3, ivory);
    for (const u of [-2.55, 2.55]) pinnacle(u, 14, -18, 0.45, 2.7);
  });
for (const [i, [y, r, h, e]] of [
  [42, 6, 7, 4],
  [49, 4, 9, 3.3],
  [58, 3.3, 6, 2.6],
  [64, 2.6, 29, 0.12],
].entries())
  taper(0, y, 56, r, h, e, lead, 8, { base: !i, top: false });
for (let i = 0; i < 8; i++)
  local(0, 56, (i * tau) / 8, () => {
    for (const [y, r, h] of [
      [46, 5, 12],
      [55, 3.7, 10],
      [62, 2.8, 9],
    ])
      pinnacle(0, y, -r, 0.55, h);
  });

// The cross starts where the spire is wide enough to hold its corners.
box(0, 91.7, 56, 0.3, 4.3, 0.3, gold);
box(0, 94.5, 56, 2.5, 0.28, 0.3, gold);

// Interior, from the western porch to the choir.
const dusk = 0x53475a,
  ash = 0x897077,
  sand = 0xd7ad76,
  brass = 0xe6ad55;

function stained(x, y, z, w, h) {
  lancet(x, y, z, w, h, sand, 0x31538c);
  for (const s of [-1, 1]) {
    const u = x + s * w * 0.145;
    arch(
      u,
      y + w * 0.18,
      z - 3 * layer,
      w * 0.26,
      h - w * 0.77,
      s === 1 ? 0x538abd : 0x804369,
    );

    // In the short windows the lozenges overlap: each one higher up is a
    // little in front of the one below.
    for (let i = 0; i < 4; i++) {
      const v = y + w * 0.31 + (i * (h - w * 0.92)) / 4,
        r = w * 0.1,
        d = z - (4 + i / 2) * layer;
      poly(
        [0xffbb63, 0xd85053, 0x86dbdb, 0xf6dbae][i],
        [u - r, v, d],
        [u, v - r * 1.4, d],
        [u + r, v, d],
        [u, v + r * 1.4, d],
      );
    }
  }
  disk(x, y + h - w * 0.46, z - 4 * layer, w * 0.105, gold, 8);
}

// A rib with a moulded underside and matching faces on both sides.
// Factored so the springing points at t = ±1 are exactly zero.
function vaultProfile(t) {
  const u = Math.abs(t);
  return Math.sqrt((1 - u) * (1 + 0.45 * u));
}

// A curved rib across X. Where two ribs meet end to end, the caps between
// them are left out: start (at -X) or end false.
function rib(width, base, rise, depth, { start = true, end = true } = {}) {
  const p = (i, y, z) => {
    const t = i / 6 - 1;
    return [(t * width) / 2, base + y + rise * vaultProfile(t), z];
  };
  for (let i = 0; i < 12; i++) {
    const a = p(i, 0, -depth),
      b = p(i + 1, 0, -depth),
      c = p(i + 1, 0.55, -depth),
      d = p(i, 0.55, -depth);
    const back = ([x, y]) => [x, y, depth];
    poly(sand, a, b, c, d);
    poly(ash, back(d), back(c), back(b), back(a));
    poly(recess, b, a, back(a), back(b));
    poly(ivory, d, c, back(c), back(d));
    if (i === 0 && start) poly(ash, a, d, back(d), back(a));
    if (i === 11 && end) poly(ash, b, back(b), back(c), c);
  }
}

function pier(x, z) {
  box(x, 0.42, z, 1.94, 0.5, 1.94, ash, dusk, sand);

  // The plinth and the shaft share a ring, as do the capital and the abacus.
  for (const [y, r, h, e, col, caps] of [
    [0.92, 1.04, 0.52, 0.79, sand, { top: false }],
    [1.44, 0.79, 7.4, 0.73, stone, { base: false }],
    [8.84, 0.75, 0.63, 1.09, sand, { top: false }],
    [9.47, 1.09, 0.23, 1.09, ivory, { base: false }],
  ]) {
    taper(x, y, z, r, h, e, col, 12, caps);
  }
  for (const s of [-1, 1])
    box(x + s * 0.43, 9.7, z, 0.28, 12.9, 0.48, sand, ash);
  box(x, 9.7, z, 0.65, 12.9, 0.8, ash, recess);
  box(x, 22.6, z, 1.66, 0.48, 1.6, sand, ash);
}

// The corners of the apse, r from its centre to the middle of its sides.
const apseCorner = (k, r, y) => {
  const a = ((k - 4.5) * Math.PI) / 9,
    d = r / Math.cos(Math.PI / 18);
  return [-d * Math.sin(a), y, 102 + d * Math.cos(a)];
};

// The floor, a slab on the ground under the piers and the inner walls, which
// follows the apse and starts under the steps of the front.
const floorPlan = [
  [-17.95, -0.1],
  [17.95, -0.1],
  [17.95, 102],
  ...Array.from({ length: 10 }, (_, k) => {
    const [x, , z] = apseCorner(k, 17, 0);
    return [x, z];
  }),
  [-17.95, 102],
];
const floorAt = (y) => floorPlan.map(([x, z]) => [x, y, z]);
poly(0x817078, ...floorAt(0.42));
poly(dusk, floorAt(0)[0], ...floorAt(0).slice(1).reverse());
floorPlan.forEach(([x, z], i) => {
  const [u, v] = floorPlan[(i + 1) % floorPlan.length];
  poly(dusk, [x, 0, z], [u, 0, v], [u, 0.42, v], [x, 0.42, z]);
});
paving(0, 49, 3.9, 98, 0.42 + layer, 0x812f41);
for (const s of [-1, 1]) {
  paving(s * 1.8, 49, 0.09, 98, 0.42 + 2 * layer, gold);

  // Blind stone bays inside the bases of the west towers.
  local(s * 17.63, 6.5, (-s * Math.PI) / 2, () => {
    panel(0, 0.4, 0.04, 11, 12.75, ash);
    for (const u of [-2.6, 2.6]) {
      lancet(u, 0.7, 0.04 - layer, 4.95, 11.9, sand, dusk);
      arch(u, 0.95, 0.04 - 4 * layer, 2.45, 9.5, ash);
    }
    for (const u of [-5.2, 0, 5.2]) {
      box(u, 1.12, -0.24, 0.48, 12, 0.53, sand, ash);
      box(u, 0.42, -0.24, 0.82, 0.7, 0.88, ash, recess);
    }
  });
  for (const [start, end] of [
    // The aisles reach the inner walls of the transept, a centimetre past
    // the crossing, so as to leave no slit at the corners. In the west they
    // start inside the wall of the front.
    [0.5, 48.01],
    [63.99, 102],
  ])
    local(0, (start + end) / 2, (-s * Math.PI) / 2, () => {
      const span = end - start,
        r = span / 2;
      doubleSided(() => {
        poly(dusk, [-r, 13.1, 6], [-r, 13.1, 18], [r, 13.1, 18], [r, 13.1, 6]);
        panel(0, 13.1, 6.05, span, 7.6, dusk);
        panel(0, 20.7, 6.49, span, 15.3, dusk);
        poly(
          ash,
          [-r, 20.7, 6.05],
          [-r, 20.7, 6.49],
          [r, 20.7, 6.49],
          [r, 20.7, 6.05],
        );
      });

      // The string courses, in front of the shafts of the piers, above the
      // arches of the arcade, which rise to 14.75 m.
      for (const y of [14.9, 19.7])
        box(0, y, 5.82, span, 0.3, 0.04, ash, ash, ash);

      // Flat against the wall: save() turns it to the side that shows.
      panel(0, 0, 17.68, span, 13.5, dusk);
    });
  local(0, 56, (-s * Math.PI) / 2, () => {
    for (const x of bayCenters)
      for (const [r, y, h, w] of bayWindows) {
        stained(x, y, r === 18 ? 17.67 : r === 13 ? 5.77 : 6.48, w, h);

        // The middle windows are slabs in front of the shafts of the piers,
        // which run unbroken behind them.
        if (r === 13) archBlock(x, y, 5.77, w, h, 0.04, ash);
      }
    poly(dusk, [-8, 33, 6], [-8, 33, 24], [8, 33, 24], [8, 33, 6]);

    // The floor of the arm, a slab from that of the nave to under the wall.
    box(0, 0, 20.9, 15.99, 0.42, 5.9, dusk, dusk, 0x817078);
  });
  local(s * 23.6, 56, (-s * Math.PI) / 2, () => {
    panel(0, 0, 0, 16, 33, dusk);
    transeptRose(-layer);
    lancet(0, 0.1, -layer, 10, 14, ash, deep);
    for (let i = -5; i <= 5; i++)
      lancet(i * 1.14, 13, -4 * layer, 1.09, 4, sand, glass);
  });

  // A centimetre inside the outer walls of the transept.
  local(0, 56 + s * 7.99, s === 1 ? 0 : Math.PI, () => {
    for (const side of [-1, 1]) {
      panel(side * 15, 13.1, 0, 18, 20.9, dusk);
      panel(side * 20.75, 0, 0, 6.2, 13.1, dusk);
    }
  });
  for (const z of [2, 12, 22, 32, 42, 48, 64, 72, 82, 92, 102])
    pier(s * 6.5, z);
  for (let z = 7; z < 102; z += 10) {
    if (z !== 57) {
      const a = z === 67 ? 64 : z - 5,
        b = z === 47 ? 48 : z + 5;

      // The arches of the arcade run from pier to pier in two chains,
      // 2 to 48 and 64 to 102; a rib starts at -X, at b on the right.
      const capA = a === 2 || a === 64,
        capB = b === 48 || b === 102;
      local(s * 6.5, (a + b) / 2, (-s * Math.PI) / 2, () =>
        rib(b - a, 9.55, 4.65, 0.5, {
          start: s === 1 ? capB : capA,
          end: s === 1 ? capA : capB,
        }),
      );
    }
    for (const offset of [-2.3, 2.3]) {
      if ((z > 46 && z < 70) || z > 86) continue;
      const b = z + offset;
      box(s * 3.87, 0.45, b, 3.4, 0.55, 0.68, 0x643f38, 0x362833, 0xae7547);
      box(s * 3.87, 1, b - 0.3, 3.4, 0.59, 0.13, 0x533137, 0x372537, brass);
      box(s * 3.87, 1.54, b - 0.3, 3.5, 0.08, 0.19, brass);
    }
  }
}

// The crossing spans the entire transept. Leave the high west rose clear.
poly(dusk, [-6.1, 33, 48], [-6.1, 33, 64], [6.1, 33, 64], [6.1, 33, 48]);
const vaultEnds = [0.9, 12, 22, 32, 42, 48, 64, 72, 82, 92, 102];

// Fill only the spandrels above the curved vault at changes of ceiling
// height; at the east end, five centimetres inside the gable of the roof.
for (const z of [12, 48, 64, 101.95])
  local(0, z, z === 48 ? Math.PI : 0, () => {
    const edge = (i) => [
      6.8 * (i / 6 - 1),
      23.2 + 8.95 * vaultProfile(i / 6 - 1),
      0,
    ];
    for (let i = 0; i < 12; i++) {
      const a = edge(i),
        b = edge(i + 1);
      poly(dusk, a, b, [b[0], 36, 0], [a[0], 36, 0]);
    }
  });
for (const [index, z] of vaultEnds.entries()) {
  if (index) local(0, z, 0, () => rib(13, 23, 8.6, 0.28));
  if (z === 102 || z === 48) continue;
  const next = vaultEnds[index + 1],
    length = next - z;
  if (!index) {
    poly(
      dusk,
      [-6.7, 35.8, z],
      [-6.7, 35.8, next],
      [6.7, 35.8, next],
      [6.7, 35.8, z],
    );
    continue;
  }
  for (const s of [-1, 1])
    local(0, z + length / 2, s * Math.atan2(length, 13), () =>
      rib(Math.hypot(13, length), 23, 8.6, 0.14),
    );
  for (let i = 0; i < 12; i++) {
    const p = (k, v) => {
      const t = k / 6 - 1;
      return [t * 6.8, 23.2 + 8.95 * vaultProfile(t), v];
    };
    doubleSided(() =>
      poly(
        i % 2 ? 0x635165 : 0x715e69,
        p(i, z),
        p(i, next),
        p(i + 1, next),
        p(i + 1, z),
      ),
    );
  }

  // The boss ends inside the crossing ribs.
  taper(0, 30.95, z + length / 2, 0.52, 0.9, 0.15, gold);
}

// The inner face of the west front, a centimetre off the wall.
local(0, 0.91, Math.PI, () => {
  panel(0, 5.4, 0, 35.9, 30.6, dusk);
  westRose(-layer);
  for (let j = -5; j <= 5; j++) lancet(j * 1.09, 7, -layer, 1, 8, brass, deep);
});
for (let i = -4; i <= 4; i++)
  local(0, 102, (i * Math.PI) / 9, () => {
    const w = 2 * 16.9 * Math.tan(Math.PI / 18);
    panel(0, 0, 16.9, w + 0.03, 14, dusk);
    panel(0, 13, 7.25, 2.59, 20.5, dusk);
    for (const [r, y, h] of apseWindows)
      stained(
        0,
        y + 1,
        r === 18 ? 16.89 : 7.24,
        2 * r * Math.tan(Math.PI / 18) * 0.87,
        h - 1.5,
      );
  });

// The floor of the gallery round the apse, one slab on the half-decagon
// from 7 to 17 m, ending on the line where the choir begins.
for (let k = 0; k < 9; k++) {
  const a = ((k - 4) * Math.PI) / 9,
    out = [-Math.sin(a), 0, Math.cos(a)],
    q = (j, r, y) => apseCorner(k + j, r, y);

  // Top and bottom between the radii, outer and inner edge between the
  // heights.
  const span = (r0, r1, y0, y1) => [
    q(0, r0, y0),
    q(1, r0, y0),
    q(1, r1, y1),
    q(0, r1, y1),
  ];
  outward(white, [0, 1, 0], ...span(7, 17, 13.4, 13.4));
  outward(dusk, [0, -1, 0], ...span(7, 17, 13, 13));
  outward(ash, out, ...span(17, 17, 13, 13.4));
  outward(
    ash,
    out.map((v) => -v),
    ...span(7, 7, 13, 13.4),
  );
}
for (const k of [0, 9])
  outward(
    dusk,
    [0, 0, -1],
    apseCorner(k, 7, 13),
    apseCorner(k, 17, 13),
    apseCorner(k, 17, 13.4),
    apseCorner(k, 7, 13.4),
  );

// The choir ceiling, a slab, follows the half-decagon of the apse walls and
// ends between their two faces.
const apseCeiling = (y) => [
  [-7.6, y, 94],
  [7.6, y, 94],
  ...Array.from({ length: 10 }, (_, k) => {
    const a = ((k - 4.5) * Math.PI) / 9,
      r = 7.6 / Math.cos(Math.PI / 18);
    return [-r * Math.sin(a), y, 102 + r * Math.cos(a)];
  }),
];
{
  const top = apseCeiling(32.7),
    bottom = apseCeiling(32.3);
  poly(dusk, ...top);
  poly(dusk, ...bottom.toReversed());
  bottom.forEach((p, i) => {
    const j = (i + 1) % bottom.length;
    poly(dusk, p, bottom[j], top[j], top[i]);
  });
}
for (let i = 0; i < 3; i++)
  box(0, 0.42 + i * 0.18, 92, 10 - i, 0.18, 8 - i, sand, ash, ivory);
box(0, 0.96, 91, 4.4, 1.14, 1.4, ash, dusk);
box(0, 2.1, 91, 5.3, 0.26, 2, ivory, sand, white);
box(0, 0.54, 97, 0.36, 10, 0.4, gold, brass);
box(0, 7.86, 97, 4.8, 0.35, 0.4, gold, brass);
for (const s of [-1, 1])
  for (const z of [12, 32, 52, 72, 89, 94]) {
    // Clear of the piers that stand beside them.
    const x = s * (z > 80 ? 3 : 4.6);
    taper(x, 0.45, z, 0.52, 1.85, 0.11, brass);
    box(x, 2.26, z, 1.44, 0.11, 0.18, brass);
    for (const u of [-0.55, 0, 0.55]) {
      box(x + u, 2.37, z, 0.13, 0.58, 0.13, white);
      taper(x + u, 2.95, z, 0.12, 0.36, 0, gold, 6);
    }
  }

// The island of the parvis and the quays of the two banks, solid down
// into the river.
box(0, -3.7, 30, 142, 3.7, 248, shade, shade, 0xe3c69c);
for (const s of [-1, 1])
  box(s * 105, -3.7, 24, 25, 3.7, 192, shade, shade, shade);

// Half the side of the squares of river and sky: the sky is a prism of 24
// sides 150 m from its centre at z = 30, its corners about 151.3 m away.
const skyHalf = 152;

// The river, where the walls of the sky begin.
const river = -3.6;

// The flat top of the sky, where its walls end.
const zenith = 125;

// The sun, low in the west, far enough to light the scene as from afar.
const sun = [-87, 85, 104];

// The river, seen only from above, and the zenith, seen only from below: two
// squares wider than the sky and centred on it, which its walls cut.
boundary(() => {
  const square = (y) => [
    [-skyHalf, y, 30 - skyHalf],
    [skyHalf, y, 30 - skyHalf],
    [skyHalf, y, 30 + skyHalf],
    [-skyHalf, y, 30 + skyHalf],
  ];
  poly(0x82a6af, ...square(river));
  unlit(() => poly(0x86abc0, ...square(zenith).reverse()));
});
for (let i = -11; i <= 11; i++) {
  const x = i * 6;
  poly(
    0xc4a884,
    [x, 2 * layer, -93],
    [x + 0.09, 2 * layer, -93],
    [x + 0.09, 2 * layer, -3],
    [x, 2 * layer, -3],
  );
}
for (let i = 1; i < 24; i++) {
  const z = -4 * i;
  poly(
    0xc4a884,
    [-70, 2 * layer, z],
    [70, 2 * layer, z],
    [70, 2 * layer, z + 0.074],
    [-70, 2 * layer, z + 0.074],
  );
}
for (const s of [-1, 1]) {
  box(s * 70, 0, 30, 1, 1.1, 247);
  for (let i = -4; i <= 7; i++) {
    const z = i * 16,
      variant = (i + 6 + (s + 1)) % 4,
      h = [13, 17, 15, 20][variant],
      rise = 5 + variant;
    const plaster = [0xdab486, 0xf4dda9, 0xc79172, 0xeecda0][variant];
    local(s * (104 + variant * 0.55), z, (-s * Math.PI) / 2, () => {
      house(h, rise, plaster);
      box(4, h + 2, 1, 1.42, 6 + variant, 1.6, 0xb67653, recess);
      box(4, h + 7.8 + variant, 1, 1.72, 0.48, 1.9, ivory);

      // The dormer and its roof reach back to where the slope of the
      // house rises to their eaves, so nothing is left between them.
      const back = -9.5 + (2.3 * 9.5) / rise + 0.01;
      for (const x of [-5, 0, 5]) {
        dormer(x, h, back, plaster);
        roof(x, h + 2.3, -9.9, 3.1, 1.72, back + 9.9);
        lancet(x, h + 0.05, -9.66, 1.72, 2, shade, glass);
      }
      for (let y = 0; y < h - 3; y += 4) {
        panel(0, y, -9 - layer, 2 * houseHalfWidth, 0.29, ivory);
        for (const x of [-6, -3, 0, 3, 6]) {
          if (!y) {
            lancet(x, 0.29, -9 - layer, 2.8, 3.66, shade, x ? deep : 0x6c3e3a);
            continue;
          }
          panel(x, y + 0.62, -9 - layer, 1.9, 2.94, ivory);
          panel(x, y + 0.79, -9 - 2 * layer, 1.57, 2.57, glass);
          panel(x, y + 0.79, -9 - 3 * layer, 0.13, 2.57, stone);
          panel(x, y + 2.51, -9 - 3 * layer, 1.57, 0.14, stone);
          panel(x, y + 0.52, -9 - 2 * layer, 2.21, 0.19, stone);
        }
      }
    });
  }

  // The shadows of the lamps point straight away from the sun as it is
  // drawn, each as long as a lamp 9.25 m high casts under the sun's slope
  // seen from the centre of the sky: the shadow of a post as square as its
  // base.
  const length = (9.25 * Math.hypot(sun[0], sun[2] - 30)) / sun[1];
  for (let i = 0; i < 7; i++) {
    const x = s * (32 + i * 3.6),
      z = -9 - i * 12,
      away = Math.hypot(x - sun[0], z - sun[2]),
      [dx, dz] = [
        ((x - sun[0]) * length) / away,
        ((z - sun[2]) * length) / away,
      ];

    // The shadow stops at the edge of the island.
    const end = Math.max(-94, z - 1 + dz);
    box(x, 0, z, 2, 1.2, 2);
    taper(x, 1.2, z, 0.36, 5, 0.19, lead);
    unlit(() => box(x, 6.2, z, 1.1, 1.6, 1.1, gold, stone));
    taper(x, 7.8, z, 1, 1.45, 0, lead, 4);

    outward(
      0xad9587,
      [0, 1, 0],
      [x - 1, 4 * layer, z + 1],
      [x - 1, 4 * layer, z - 1],
      [x - 1 + dx, 4 * layer, end],
      [x + 1 + dx, 4 * layer, end],
      [x + 1 + dx, 4 * layer, z + 1 + dz],
      [x + 1, 4 * layer, z + 1],
    );
  }
}

// Warm horizon, blue zenith and concentric aureole.
const bands = [
  [river, 0xffde95],
  [12, 0xffe59e],
  [24, 0xffdf92],
  [38, 0xffd68b],
  [52, 0xf9cd91],
  [68, 0xebc594],
  [83, 0xd8bf9e],
  [99, 0xbabdaf],
  [113, 0x9eb7b9],
  [zenith, 0x86abc0],
];
boundary(() =>
  unlit(() => {
    for (let i = 0; i < 24; i++)
      local(0, 30, (i * tau) / 24, () => {
        const w = 300 * Math.tan(Math.PI / 24);
        for (let j = 1; j < bands.length; j++)
          panel(
            0,
            bands[j - 1][0],
            150,
            w,
            bands[j][0] - bands[j - 1][0],
            bands[j][1],
          );
      });
  }),
);

background(() => {
  for (const [i, c] of [
    0xffda88, 0xffdf8c, 0xffe698, 0xffedaa, 0xfff4bd, 0xfff9dc, 0xfffff4,
  ].entries())
    disk(sun[0], sun[1], sun[2] - i * 0.1, [23, 18, 14, 11, 8, 6, 4][i], c, 48);

  // A cloud w wide at height y, centred on (x, z) and turned by turn round
  // Y, facing in.
  const cloud = (x, z, turn, y, w) =>
    local(x, z, -turn, () => {
      poly(
        0xffedb2,
        [-w, y, 0],
        [-w * 0.36, y - 1, 0],
        [w, y + 1, 0],
        [0.4 * w, y + 2, 0],
        [0, y + 4, 0],
      );
      poly(0xfff5cf, [-w, y, 0], [0, y + 4, 0], [-w * 0.14, y + 6, 0]);
      poly(0xfff5cf, [0, y + 4, 0], [0.4 * w, y + 2, 0], [-w * 0.14, y + 6, 0]);
    });

  // On the sun's side the clouds stand on a line behind it, those past the
  // walls of the sky left out; on the other side they follow the curve of
  // the sky, just inside its walls, turned towards where they stood on the
  // line.
  for (let i = 0; i < 30; i++) {
    const along = Math.sin(i * 73) * 155,
      y = 26 + ((i * 47) % 98),
      depth = i * 0.22,
      w = 10 + ((i * 31) % 28);
    if (Math.hypot(along + 79, y - 111) < 38) continue;
    if (along < 0) {
      const z = 143 - depth;
      if (Math.hypot(along, z - 30) < 149) cloud(along, z, 0, y, w);
    } else if (i !== 2 && i !== 23) {
      // The highest and the lowest of this side are left out.
      const turn = Math.atan2(along, 113),
        r = 146 - depth;
      cloud(r * Math.sin(turn), 30 + r * Math.cos(turn), turn, y, w);
    }
  }
});
console.log(
  save(
    process.argv[2] ??
      new URL("../../docs/worlds/AUREVAL.TXT", import.meta.url),
    690,
  ),
);
