import { createWorld, tau } from "../model.js";

const { boundary, unlit, background, box, disk, local, paving, poly, save } =
  createWorld("aryan", {
    shadePolygon: (color, points) => shadeStone(color, points, carvedNormal),
  });
const stone = 0xbeb1a5;
const warm = 0xd8b791;
const shade = 0x807b8d;
const basalt = 0x555468;
const plaster = 0xaba2a7;
const indigo = 0x30436d;
const teal = 0x458d92;
const ochre = 0xd7a167;
const red = 0x964c58;
const bronze = 0x826351;
const cedar = 0x685054;
const ivory = 0xe0caae;

// How far each kind of decoration stands off its wall, the same everywhere.
const layer = {
  stone: 0.002,
  panel: 0.004,
  field: 0.006,
  figure: 0.008,
  detail: 0.01,
  top: 0.012,
};

let carvedNormal;
const moon = [-76, 79.5, 166];
const hallX = 35.6,
  hallZ = 27.5;
const fires = [-1, 1].flatMap((side) =>
  [-11.72, 8.36].map((z) => [(side * (3.75 + 10.4)) / 2, z]),
);
const columnX = [-10.4, -3.75, 3.75, 10.4];
const columnZ = [-9.45, -2.15, 5.35, 11.38];
let lighting = false;

function normal(a, b, c) {
  const u = b.map((v, i) => v - a[i]),
    v = c.map((n, i) => n - a[i]);
  const n = [
    v[1] * u[2] - v[2] * u[1],
    v[2] * u[0] - v[0] * u[2],
    v[0] * u[1] - v[1] * u[0],
  ];
  const length = Math.hypot(...n) || 1;
  return n.map((value) => value / length);
}

// Keep the original paving palette.
function floorLayer(draw) {
  const previous = lighting;
  lighting = false;
  try {
    draw();
  } finally {
    lighting = previous;
  }
}

function shadeStone(color, points, customNormal) {
  if (!lighting) return color;
  const [x, y, z] = [0, 1, 2].map(
    (i) => points.reduce((sum, p) => sum + p[i], 0) / points.length,
  );
  const [nx, ny, nz] =
    customNormal ?? normal(points[0], points[1], points.at(-1));
  const u = x - hallX,
    v = z - hallZ;
  const inside = Math.abs(u) < 14 && v > -14.03 && v < 14.03 && y < 20.28;
  const dx = moon[0] - x,
    dy = moon[1] - y,
    dz = moon[2] - z;
  const facing = (nx * dx + ny * dy + nz * dz) / (Math.hypot(dx, dy, dz) || 1);

  // Blend indoor and outdoor light across both halves of the jamb.
  const shelter =
    y < 19.93 && Math.abs(x) < 12.361
      ? Math.max(
          0,
          Math.min(1, (z - gateFront + 0.25) / 3, (gateRear - z + 0.25) / 3),
        )
      : 0;
  const occlusion = inside ? 1 : shelter;
  const direct = (1 - occlusion) * Math.max(0, facing);
  const ambient =
    0.86 +
    (customNormal ? 0.245 : 0.105) * ny -
    0.115 * occlusion +
    (customNormal ? 0.09 * facing : 0);
  let fire = 0;
  if (inside) {
    for (const [fx, fz] of fires) {
      const a = fx - u,
        b = 7.29 - y,
        c = fz - v;
      const distance = Math.hypot(a, b, c);
      if (distance > 8) continue;
      if (distance < 0.66 && y > 6.81) return color;
      const incidence = Math.max(
        0,
        (a * nx + b * ny + c * nz) / (distance || 1),
      );
      fire += (0.21 + 0.79 * incidence) * (1 - distance / 8) ** 2;
    }
  }
  const channel = (value, sky, beam, heat) =>
    Math.min(
      255,
      Math.max(
        0,
        Math.round(value * (ambient + sky + direct * beam) + fire * heat),
      ),
    );
  return (
    (channel(color >> 16, -0.045, 0.36, 186) << 16) |
    (channel((color >> 8) & 255, -0.015, 0.35, 98) << 8) |
    channel(color & 255, 0.075, 0.34, 29)
  );
}

function block(x, y, z, w, h, d, front = stone, side = shade, top = warm) {
  box(x, y, z, w, h, d, front, side, top);
}

// The joints reveal the wall behind the stone faces.
function masonry(x, y, z, width, height, course, colors) {
  const face = z - layer.stone;
  const rows = Math.ceil(height / course);
  const rise = height / rows;
  const pitch = course * 2.45;
  const edge = width / 2;
  for (let row = 0; row < rows; row++) {
    const bottom = y + row * rise + 0.023;
    const top = bottom + rise - 0.046;
    for (let col = 0; col * pitch < width + pitch / 2; col++) {
      const from = col * pitch - ((row % 2) * pitch) / 2;
      const left = x - edge + Math.max(0, from) + 0.027;
      const right = x - edge + Math.min(width, from + pitch) - 0.027;
      if (right - left < 0.05) continue;
      const color =
        colors[(row * 11 + col * 17 + ((row * col) % 7)) % colors.length];
      poly(
        color,
        [left, bottom, face],
        [right, bottom, face],
        [right, top, face],
        [left, top, face],
      );
    }
  }
}

// A horizontal stack, closed unless its ends rest inside the neighbouring
// stacks. Alternating radii cut the flutes into the stone.
function turning(x, z, levels, sides, colors, flutes = false, open = false) {
  const ring = ([y, radius]) =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i * tau) / sides + Math.PI / 4;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const r = radius * (flutes && i % 2 ? 0.9 : 1);
      return [x + c * r, y, z + s * r];
    });
  const rings = levels.map(ring);
  for (let j = 1; j < rings.length; j++) {
    const a = rings[j - 1],
      b = rings[j];
    for (let i = 0; i < sides; i++) {
      const k = (i + 1) % sides;
      poly(
        colors[Math.floor((i * colors.length) / sides)],
        a[i],
        a[k],
        b[k],
        b[i],
      );
    }
  }
  if (open) return;
  poly(colors[0], ...rings[0].toReversed());
  poly(colors.at(-1), ...rings.at(-1));
}

// Closed convex stone shapes for animal capitals and carved figures.
function oval(x, y, z, rx, ry, rz, colors, slices = 10, rows = 5) {
  const at = (i, j) => {
    const a = (i * tau) / slices,
      h = (j / rows - 0.5) * Math.PI;
    return [
      x + rx * Math.sin(a) * Math.cos(h),
      y + ry * Math.sin(h),
      z + rz * Math.cos(a) * Math.cos(h),
    ];
  };
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < slices; i++) {
      const a = at(i, j),
        b = at(i + 1, j),
        c = at(i + 1, j + 1),
        d = at(i, j + 1);
      const color =
        colors[
          Math.min(
            colors.length - 1,
            Math.floor(
              ((j * 0.72) / rows +
                0.28 * (0.5 + 0.5 * Math.cos((i * tau) / slices + 2))) *
                colors.length,
            ),
          )
        ];
      if (j > 0) poly(color, a, c, b);
      if (j + 1 < rows) poly(color, a, d, c);
    }
}

// One flight, with the risers sharing their edges with both side walls. A
// wall can close its far side.
function stairFlight(
  x,
  z,
  width,
  run,
  base,
  heights,
  treadColor,
  against = false,
) {
  const near = z - width / 2;
  const far = z + width / 2;
  for (let i = 0; i < heights.length; i++) {
    const left = x + i * run;
    const right = x + (i + 1) * run;
    const top = heights[i];
    const previous = heights[i - 1] ?? base;
    const next = heights[i + 1] ?? base;
    poly(
      treadColor(i),
      [left, top, near],
      [right, top, near],
      [right, top, far],
      [left, top, far],
    );
    if (top > previous)
      poly(
        shade,
        [left, previous, far],
        [left, previous, near],
        [left, top, near],
        [left, top, far],
      );
    if (top > next)
      poly(
        shade,
        [right, next, near],
        [right, next, far],
        [right, top, far],
        [right, top, near],
      );
  }
  const end = x + heights.length * run;
  poly(
    shade,
    [x, base, far],
    [end, base, far],
    [end, base, near],
    [x, base, near],
  );
  for (const edge of against ? [near] : [near, far]) {
    const outline = [
      [x, base, edge],
      [end, base, edge],
    ];
    for (let i = heights.length - 1; i >= 0; i--)
      outline.push(
        [x + (i + 1) * run, heights[i], edge],
        [x + i * run, heights[i], edge],
      );

    // The bottom corner below the tallest tread sees the entire stepped side.
    const anchor = heights[0] > heights.at(-1) ? 0 : 1;
    const fan = outline.slice(anchor).concat(outline.slice(0, anchor));
    if (edge === far) fan.splice(1, fan.length - 1, ...fan.slice(1).reverse());
    for (let i = 2; i < fan.length; i++)
      poly(stone, fan[0], fan[i - 1], fan[i]);
  }
}

// Glazed bands use raised rosettes instead of textures.
function frieze(x, y, z, w, base = indigo) {
  block(x, y, z, w, 1.16, 0.33, base, basalt);
  block(x, y + 0.075, z - 0.14, w - 0.06, 0.12, 0.1, ochre, bronze);
  block(x, y + 0.92, z - 0.14, w - 0.06, 0.13, 0.1, ochre, bronze);
  const count = Math.floor(w / 1.25);
  for (let i = 0; i < count; i++) {
    const u = x + (i - (count - 1) / 2) * 1.25;
    local(u, z - 0.165, 0, () => {
      disk(0, y + 0.55, -layer.panel, 0.32, ochre, 12);
      disk(0, y + 0.55, -layer.field, 0.24, teal, 12);

      // Neighbouring petals overlap, so they alternate between two layers.
      for (let j = 0; j < 8; j++) {
        const a = (j * tau) / 8;
        disk(
          0.13 * Math.cos(a),
          y + 0.55 + 0.13 * Math.sin(a),
          -(j % 2 ? layer.detail : layer.figure),
          0.065,
          ivory,
          6,
        );
      }
      disk(0, y + 0.55, -layer.top, 0.073, red, 8);
    });
  }
}

function capital(x, y, z, size, lion = false) {
  // The two animals share a saddle and necks in one stone carving.
  const half = [
    [0, 0.62, 0.45, 0],
    [0.38, 0.62, 0.77, 0],
    [0.76, 0.49, 0.87, 0.06],
    [1.02, lion ? 0.43 : 0.37, 1.07, lion ? 0 : 0.3],
    [1.2, 0.34, 0.99, 0.04],
    [1.32, 0.25, 0.63, 0],
    [1.47, 0.19, 0.56, 0],
  ];
  const base = 0.33;
  const profile = [
    ...half
      .slice(1)
      .toReversed()
      .map(([depth, ...shape]) => [-depth, ...shape]),
    ...half,
  ];
  const rings = profile.map(([depth, width, crest, horns]) => {
    const shoulder = base + (crest - base) * 0.52;
    return [
      [-0.69 * width, base],
      [0.69 * width, base],
      [width, shoulder],
      [0.63 * width, crest + horns],
      [0, crest],
      [-0.63 * width, crest + horns],
      [-width, shoulder],
    ].map(([dx, height]) => [
      x + dx * size,
      y + height * size,
      z + depth * size,
    ]);
  });
  const first = rings[0];
  const last = rings.at(-1);
  const colors = [basalt, shade, stone, ivory, ivory, stone, shade];
  poly(shade, ...first);
  poly(shade, ...last.toReversed());
  for (let i = 1; i < rings.length; i++) {
    const a = rings[i - 1];
    const b = rings[i];
    for (let j = 1; j < colors.length; j++) {
      const k = (j + 1) % colors.length;
      poly(colors[j], a[j], b[j], b[k], a[k]);
    }
  }

  // The saddle and its base are one solid. Match the long edges of the carving.
  const bottom = (p) => [p[0], y - 0.24 * size, p[2]];
  for (let i = 1; i < rings.length; i++) {
    const [a, b] = rings[i - 1];
    const [c, d] = rings[i];
    poly(basalt, a, c, bottom(c), bottom(a));
    poly(shade, b, bottom(b), bottom(d), d);
    poly(basalt, bottom(a), bottom(c), bottom(d), bottom(b));
  }
  const [a, b] = first;
  const [c, d] = last;
  poly(shade, bottom(a), bottom(b), b, a);
  poly(shade, bottom(d), bottom(c), c, d);
}

function column(x, z, y, h, lion = false, portico = false) {
  const r = h * 0.049;
  if (!portico) {
    box(x, y, z, 2.8, 0.32, 2.8, basalt, basalt, stone);
    box(x, y + 0.32, z, 2.48, 0.23, 2.48, shade, shade, stone);
  }
  const foot = portico
    ? [y + 0.015, r * 1.53]
    : [y + 0.553, Math.min(r * 1.64, 1.23)];
  turning(
    x,
    z,
    [foot, [y + 0.72, r * 1.68], [y + 1.48, r * 1.37], [y + 1.72, r * 1.24]],
    20,
    [shade, stone, ivory, warm, shade],
  );
  turning(
    x,
    z,
    [
      [y + 1.72, r * 1.02],
      [y + h - 3.12, r * 0.8],
    ],
    24,
    [basalt, shade, stone, ivory, warm, shade],
    true,
    true,
  );
  turning(
    x,
    z,
    [
      [y + h - 3.13, r * 1.04],
      [y + h - 2.78, r * 1.11],
      [y + h - 2.49, r * 0.87],
      [y + h - 1.61, r * 1.19],
      [y + h - 1.37, r * 1.17],
    ],
    16,
    [indigo, teal, stone, ochre, shade],
  );
  capital(x, y + h - 1.35, z, h / 19.5, lion);
}

// Each jamb is a plain box. A separate open carving wraps its inner corner.
function guardianJamb(edge, front, side, inward, human) {
  const width = 8.05;
  const depth = 4.8;
  const height = 14.42;
  const stoneBase = 0xbeb0a2;
  block(
    edge + (side * width) / 2,
    deck.height,
    front + (inward * depth) / 2,
    width,
    height,
    depth,
    stoneBase,
    stoneBase,
    stoneBase,
  );
  guardianRelief(edge, front, side, inward, human, depth, stoneBase);
}

function guardianRelief(edge, front, side, inward, human, depth, stoneBase) {
  const center = 0.6;
  const halfSteps = 18;
  const frontEnd = 2 * halfSteps;
  const revealSteps = 40;
  const alongReveal = Array.from(
    { length: revealSteps + 1 },
    (_, i) => (depth * i) / revealSteps,
  );
  const levels = [
    0,
    0.018,
    ...Array.from({ length: 31 }, (_, i) => (i + 1) * 0.13),
    ...Array.from({ length: 59 }, (_, i) => 4.16 + i * 0.065),
    8.12,
  ];

  // A rounded cross-section with a short bevel keeps the relief legible in profile.
  function dome(u, v) {
    const d = Math.max(0, 1 - u * u - v * v);
    return d * (1.8 - 0.8 * d);
  }

  // Slim the forelegs below the knee, blending back into the original shoulders.
  function forelegWeight(y) {
    const t = Math.max(0, Math.min(1, (y - 1.52) / 1.08));
    return 1 - t * t * (3 - 2 * t);
  }

  // Widen continuously from the fetlock to the shoulder.
  function taper(y) {
    return Math.max(0, Math.min(1, (y - 0.63) / 1.97));
  }

  function frontal(x, y) {
    if (x >= center + 1.2 || y === 0) return 0;
    const u = Math.abs(x - center);
    const shape = (cx, cy, w, h) => dome((u - cx) / w, (y - cy) / h);
    const ankle = Math.max(0, 1 - Math.abs(y - 0.54) / 0.23);
    const knee = Math.max(0, 1 - Math.abs(y - 1.58) / 0.26);
    const muscle = taper(y);
    const radius =
      0.189 + 0.025 * knee + 0.185 * muscle ** 1.45 + 0.024 * ankle;
    const leg = dome((u - 0.48) / radius, Math.max(0, y - 2.4) / 0.69);
    const hoof = dome((u - 0.48) / 0.285, Math.max(0, y - 0.23) / 0.29);
    const shoulder = shape(0.53, 3.04, 0.54, 1.39);
    const chest = shape(0, 3.71, 1.12, 1.51);
    const body = Math.max(
      (0.308 + 0.04 * knee + 0.382 * muscle ** 1.55 + 0.045 * ankle) * leg,
      (0.545 - 0.21 * y) * hoof - 0.12 * shape(0.48, 0.12, 0.066, 0.25),
      0.78 * shoulder,
      0.93 * chest,
      0.73 * shape(0, 4.95, 0.96, 1.37),
    );
    if (human) {
      const curls = Math.cos(32 * u) * Math.cos(37 * y);
      const beard = Math.max(0, 1 - (u / 0.59) ** 4 - ((y - 4.73) / 1.04) ** 8);
      const locks = shape(0.77, 5.71, 0.31, 0.9);
      const face = 1.12 * shape(0, 5.98, 0.91, 1.09);
      const brow = shape(0.35, 6.23 - 0.55 * (u - 0.33) ** 2, 0.31, 0.11);
      const eyes = shape(0.35, 6.075, 0.235, 0.099);
      const cheeks = shape(0.39, 5.89, 0.32, 0.21);
      const nose = shape(0, 5.94, 0.165, 0.39);
      const tip = shape(0, 5.76, 0.25, 0.13);
      const moustache = shape(0.21, 5.58 - 0.18 * u, 0.29, 0.115);
      const band = Math.cos((y + 0.32 * u * u) * 24);
      const crown = Math.max(0, 1 - (u / 0.88) ** 4 - ((y - 7.04) / 0.7) ** 8);
      return Math.max(
        body,
        locks * (0.89 + 0.056 * curls),
        beard * (1.16 + 0.027 * curls + 0.033 * Math.cos(14 * y)),
        face +
          0.17 * brow -
          0.134 * eyes +
          0.11 * cheeks +
          0.24 * nose +
          0.16 * tip +
          0.34 * moustache,
        crown *
          (1.03 + 0.037 * band + (y > 7.46 ? 0.035 * Math.cos(36 * u) : 0)),
      );
    }

    const hornHeight = Math.max(0, Math.min(1, (y - 5.74) / 1.28));
    const horns = shape(
      0.61 + 0.32 * Math.sin(hornHeight * 2),
      6.32,
      0.32 - 0.235 * hornHeight,
      0.72,
    );
    const skull = 1.05 * shape(0, 5.57, 0.84, 0.86);
    const bridge = 1.19 * shape(0, 5.28, 0.49, 0.83);
    const eyes = shape(0.47, 5.61, 0.14, 0.105);
    const muzzle = shape(0, 4.8, 0.65, 0.45);
    const nostrils = shape(0.32, 4.88, 0.126, 0.106);
    return Math.max(
      body,
      0.87 * horns,
      0.78 * shape(0.85, 5.69, 0.34, 0.21),
      skull + 0.18 * shape(0.45, 5.78, 0.29, 0.14) - 0.17 * eyes,
      bridge,
      1.45 * muzzle - 0.27 * nostrils - 0.12 * shape(0, 4.64, 0.52, 0.052),
    );
  }

  function profile(z, y) {
    const shape = (cz, cy, w, h) => dome((z - cz) / w, (y - cy) / h);
    if (y === 0) return 0;
    const hock = 3.92 - Math.max(0, y - 1.21) * 0.24;
    const hind = dome((z - hock) / 0.35, Math.max(0, y - 1.95) / 0.79);
    const hoof = dome((z - 3.82) / 0.48, Math.max(0, y - 0.21) / 0.32);
    const flank = shape(2.22, 3.45, 2.26, 1.38);
    const thigh = shape(3.54, 3.05, 0.91, 1.32);
    const shoulder = shape(0.67, 3.18, 0.86, 1.35);
    const neck = shape(0.31, 4.83, 1.15, human ? 2.39 : 1.67);
    const body = Math.max(
      0.46 * hind,
      0.57 * hoof,
      0.61 * flank,
      0.85 * thigh,
      0.82 * shoulder,
      0.72 * neck,
    );
    if (!human) return body;
    const sweep = y - 3.57 - 0.34 * z - 0.118 * z * z;
    const wing = dome((z - 2.27) / 2.03, sweep / 1.13);
    const feathers = Math.cos(14 * sweep + 0.51 * Math.sin(13 * z));
    return Math.max(body, wing * (0.98 + 0.049 * feathers));
  }

  const world = ([x, y, z]) => [
    edge + side * x,
    deck.height + y,
    front + inward * z,
  ];

  // Locate the contour on each crossed edge from the raised end. Both
  // incident triangles then compute the same point, regardless of winding.
  function contour(raised, flat, face, lower, upper) {
    const axis = face ? 2 : 0;

    // Keep the shared edge of the first sample next to the corner intact.
    // Its other triangle wraps around the jamb and is split at the arris.
    if (face && raised[0] < (center - Math.min(lower[0], upper[0])) / halfSteps)
      return flat;
    if (flat[1] === 0 || (flat[0] === 0 && flat[2] === 0)) return flat;
    const point = (t) => raised.map((v, i) => v + t * (flat[i] - v));
    let lo = 0,
      hi = 1;
    for (let n = 0; n < 18; n++) {
      const mid = (lo + hi) / 2;
      const [x, y, z] = point(mid);
      const progress = (y - lower[1]) / (upper[1] - lower[1]);
      const rim = lower[0] + progress * (upper[0] - lower[0]);
      const height = face ? frontal(x, y) : sideDepth(rim, y, z);
      if (height > 0) lo = mid;
      else hi = mid;
    }
    const cut = point(hi);
    cut[axis] = 0;
    return cut;
  }

  function sideDepth(rim, y, z) {
    const reach = 0.3 + 0.54 * taper(y) ** 2;
    const blend = Math.min(1, z / reach);
    return -rim * (1 - blend) + 0.48 * profile(z, y) * blend;
  }

  // Discard flat triangles individually, including the flat half of a quad.
  // Keep the winding and diagonal of the original carving on both jambs.
  function emit(color, face, lower, upper, ...points) {
    if (side * inward < 0) points.reverse();
    const draw = (...outline) => poly(color, ...outline.map(world));
    for (let i = 2; i < points.length; i++) {
      const triangle = [points[0], points[i - 1], points[i]];
      const axis = face ? 2 : 0;
      if (!face || triangle.every(([x]) => x >= 0)) {
        const visible = triangle.filter((p) => p[axis] < 0);
        if (!visible.length) continue;
        if (visible.length < 3) {
          const outline = [];
          for (let j = 0; j < 3; j++) {
            const a = triangle[j],
              b = triangle[(j + 1) % 3];
            const raisedA = a[axis] < 0,
              raisedB = b[axis] < 0;
            if (raisedA) outline.push(a);
            if (raisedA !== raisedB)
              outline.push(
                raisedA
                  ? contour(a, b, face, lower, upper)
                  : contour(b, a, face, lower, upper),
              );
          }
          draw(...outline);
          continue;
        }
      }

      // Split both incident triangles at the arris. Only the portion outside
      // the front wall is visible when a flat facet wraps around the corner.
      const flat = triangle.every(([, , z]) => z === 0);
      if (flat && triangle.every(([x]) => x >= 0)) continue;
      const rim = [];
      for (let j = 0; j < 3; j++) {
        const a = triangle[j],
          b = triangle[(j + 1) % 3];
        if (!flat || a[0] <= 0) rim.push(a);
        if (a[2] === 0 && b[2] === 0 && a[0] * b[0] < 0) {
          const cut = [0, a[1] + ((b[1] - a[1]) * a[0]) / (a[0] - b[0]), 0];
          if (!flat) {
            const c = triangle[(j + 2) % 3];
            draw(c, a, cut);
            draw(c, cut, b);
            rim.length = 0;
            break;
          }
          rim.push(cut);
        }
      }
      if (rim.length >= 3) draw(...rim);
    }
  }

  const rings = levels.map((y) => {
    // Follow the outside silhouette of the carving, leaving bare stone at x = 0.
    let rim = 0;
    for (let i = 60; i > 0; i--) {
      if (frontal(-i / 100, y) > 0) {
        rim = -(i + 1) / 100;
        break;
      }
    }

    // Reflect the same samples and diagonals about the figure's own axis.
    const face = [];
    for (let i = -halfSteps; i <= halfSteps; i++) {
      const offset = (Math.abs(i) * (center - rim)) / halfSteps;
      face.push([
        center + Math.sign(i) * offset,
        y,
        -frontal(center + offset, y) * 1.2,
      ]);
    }

    const reveal = alongReveal
      .slice(1)
      .reverse()
      .map((z) => [-sideDepth(rim, y, z), y, z]);
    return [...face, ...reveal];
  });

  for (let i = 1; i < rings.length; i++) {
    const a = rings[i - 1];
    const b = rings[i];
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length;
      const face = j < frontEnd;
      if (j === frontEnd) continue;
      let tint = stoneBase;

      // Average across the shared contour only where the relief projects.
      const at = (index) =>
        normal(
          world(a[index]),
          world(a[(index + 1) % a.length]),
          world(b[index]),
        ).map((n) => n * side * inward);
      const n = at(j);
      const distance = Math.min(j, a.length - 1 - j);
      const leg = forelegWeight((a[j][1] + b[j][1]) / 2);
      const relief = Math.max(-a[0][0], -b[0][0], -a[1][2], -b[1][2]);
      if (distance < 5 && relief > 0.001) {
        const opposite = at(a.length - 1 - j);
        const weight = 0.5 * (1 - distance / 5) ** (2 - leg);
        carvedNormal = n.map(
          (value, i) => value * (1 - weight) + opposite[i] * weight,
        );
      } else carvedNormal = n;

      // Soften the directional highlight around the ankle and knee.
      if (leg && (face || distance < 7)) {
        carvedNormal = carvedNormal.map((value) => value * (1 - 0.36 * leg));
      }
      if (face) {
        const u = Math.abs((a[j][0] + a[k][0]) / 2 - center);
        const y = (a[j][1] + b[j][1]) / 2;
        const eye = human
          ? dome((u - 0.35) / 0.22, (y - 6.075) / 0.083)
          : dome((u - 0.47) / 0.14, (y - 5.61) / 0.105);
        const groove = human
          ? dome(u / 0.32, (y - 5.39) / 0.062)
          : dome((u - 0.32) / 0.12, (y - 4.88) / 0.094);
        tint = mixColor(tint, 0x59483e, Math.max(eye, groove) * 0.86);
      }
      if (j >= halfSteps && j < 2 * halfSteps)
        emit(tint, face, a[0], b[0], a[k], b[k], b[j], a[j]);
      else emit(tint, face, a[0], b[0], a[j], a[k], b[k], b[j]);
      carvedNormal = undefined;
    }
  }
}

// Shallow polychrome panels use the motifs of Achaemenid carved stone.
function wingedEmblem(x, y, z, scale, carved) {
  const relief = carved ? 0.057 * scale : 0;
  const mark = (color, points, step = layer.figure, raised = false) => {
    const depth = z - step - (raised ? relief : 0);
    const rim = points.map(([u, v]) => [x + u * scale, y + v * scale, depth]);
    if (!carved) {
      poly(color, ...rim);
      return;
    }

    // Bevel each inset element toward a raised face in the same limestone.
    const cx = rim.reduce((sum, point) => sum + point[0], 0) / rim.length;
    const cy = rim.reduce((sum, point) => sum + point[1], 0) / rim.length;
    const crown = rim.map(([u, v]) => [
      u + (cx - u) * 0.18,
      v + (cy - v) * 0.18,
      depth - relief,
    ]);
    poly(mixColor(0xc5b3a2, color, 0.23), ...crown);
    poly(0xa78e7d, rim[0], ...rim.slice(1).toReversed());
    for (let i = 0; i < rim.length; i++) {
      const next = (i + 1) % rim.length;
      poly(
        i % 2 ? 0x9b8a82 : 0xb7a390,
        rim[i],
        rim[next],
        crown[next],
        crown[i],
      );
    }
  };
  for (const side of [-1, 1]) {
    const wing = (color, points, step) =>
      mark(
        color,
        side === 1 ? points : points.map(([u, v]) => [-u, v]).reverse(),
        step,
      );
    for (let i = 0; i < 13; i++) {
      const u = 0.41 + i * 0.197;
      const t = i / 12;
      const rise = 0.79 * t ** 3;
      const top = 0.4 + rise + 0.14 * Math.sin(t * Math.PI);
      const low = -0.25 + rise * 0.71;
      const taper = 0.04 * t;
      wing(i % 2 ? ochre : warm, [
        [u, low],
        [u + 0.174, low + 0.022],
        [u + 0.182 - taper, top],
        [u + taper, top - (0.032 + 0.052 * t)],
      ]);
      wing(0xc38752, [
        [u + 0.03, low - 0.13],
        [u + 0.165, low - (0.102 + 0.055 * (1 - t))],
        [u + 0.158, low - 0.028],
        [u + 0.03, low - 0.052],
      ]);
    }

    // Wound like the other marks, so the streamer faces out of the panel.
    wing(
      warm,
      [
        [0.23, -0.28],
        [0.62, -0.62],
        [0.75, -0.59],
        [0.36, -0.24],
      ],
      layer.detail,
    );
  }
  mark(
    ochre,
    [
      [-0.17, -0.35],
      [0.17, -0.35],
      [0.41, -0.87],
      [-0.41, -0.87],
    ].reverse(),
    layer.detail,
  );
  for (let i = 0; i < 18; i++) {
    const a = (i * tau) / 18;
    const b = ((i + (carved ? 0.987 : 1)) * tau) / 18;
    const point = (angle, r) => [Math.cos(angle) * r, Math.sin(angle) * r];
    mark(
      i % 2 ? warm : ochre,
      [point(a, 0.25), point(a, 0.38), point(b, 0.38), point(b, 0.25)],
      layer.top,
    );
  }
  mark(ivory, [
    [-0.14, 0.38],
    [0.15, 0.38],
    [0.09, 0.81],
    [-0.11, 0.81],
  ]);
  mark(warm, [
    [-0.09, 0.84],
    [0.16, 0.84],
    [0.12, 1.05],
    [-0.09, 1.08],
  ]);
  mark(ochre, [
    [-0.11, 1.1],
    [0.14, 1.07],
    [0.11, 1.24],
    [-0.12, 1.27],
  ]);
  for (let i = 0; i < 4; i++) {
    const u = -0.108 + i * 0.061;
    mark(
      i % 2 ? warm : ivory,
      [
        [u, 1.132],
        [u + 0.034, 1.125],
        [u + 0.029, 1.244],
        [u, 1.249],
      ],
      layer.detail,
      true,
    );
  }
  mark(
    bronze,
    [
      [-0.08, 0.802],
      [0.085, 0.802],
      [0.1, 0.873],
      [-0.08, 0.871],
    ],
    layer.detail,
    true,
  );
  mark(
    shade,
    [
      [0.065, 0.962],
      [0.119, 0.959],
      [0.119, 0.985],
      [0.065, 0.988],
    ],
    layer.detail,
    true,
  );

  // The fan starts from the corner that sees the whole concave outline.
  mark(ivory, [
    [0.48, 0.72],
    [0.66, 1.03],
    [0.53, 1.0],
    [0.38, 0.82],
    [0.14, 0.73],
    [0.14, 0.61],
  ]);
}

function ceremonialPanel(x, y, z, scale, carved = false) {
  const plate = (w, h, depth, color) =>
    poly(
      color,
      [x - w, y - h, depth],
      [x + w, y - h, depth],
      [x + w, y + h, depth],
      [x - w, y + h, depth],
    );
  plate(3.46 * scale, 1.46 * scale, z - layer.panel, carved ? 0xa78e7d : ochre);
  plate(3.38 * scale, 1.38 * scale, z - layer.field, carved ? stone : indigo);
  wingedEmblem(x, y - 0.09 * scale, z, scale, carved);
  for (const side of [-1, 1])
    disk(
      x + side * 3.08 * scale,
      y + 0.98 * scale,
      z - layer.detail,
      0.16 * scale,
      teal,
      10,
    );
}

function lotusPanel(x, y, z, size) {
  const mark = (color, points, depth = layer.figure) =>
    poly(
      color,
      ...points.map(([u, v]) => [x + u * size, y + v * size, z - depth]),
    );
  mark(
    ochre,
    [
      [-0.83, -1],
      [0.83, -1],
      [0.83, 1],
      [-0.83, 1],
    ],
    layer.panel,
  );
  mark(
    indigo,
    [
      [-0.77, -0.94],
      [0.77, -0.94],
      [0.77, 0.94],
      [-0.77, 0.94],
    ],
    layer.field,
  );
  mark(teal, [
    [-0.045, -0.73],
    [0.045, -0.73],
    [0.045, -0.12],
    [-0.045, -0.12],
  ]);
  for (const side of [-1, 1]) {
    const petal = (color, points) =>
      mark(
        color,
        side === 1 ? points : points.map(([u, v]) => [-u, v]).reverse(),
      );
    petal(
      teal,
      [
        [0.05, -0.53],
        [0.25, -0.31],
        [0.52, -0.28],
        [0.39, -0.46],
        [0.19, -0.54],
      ].reverse(),
    );
    petal(warm, [
      [0.05, -0.12],
      [0.31, -0.075],
      [0.63, 0.31],
      [0.37, 0.21],
      [0.18, 0.04],
    ]);
    petal(ochre, [
      [0.1, 0.05],
      [0.3, 0.23],
      [0.46, 0.57],
      [0.26, 0.45],
    ]);
  }
  mark(ivory, [
    [-0.075, 0.02],
    [0.075, 0.02],
    [0.22, 0.42],
    [0, 0.73],
    [-0.22, 0.42],
  ]);
}

function tiledFloor(left, right, front, back, y, size, colors) {
  floorLayer(() => {
    const columns = Math.ceil((right - left) / size);
    const rows = Math.ceil((back - front) / size);
    const w = (right - left) / columns;
    const d = (back - front) / rows;
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < columns; col++) {
        const shade = (col * 13 + row * 11 + ((row * col) % 5)) % colors.length;
        paving(
          left + (col + 0.5) * w,
          front + (row + 0.5) * d,
          w - 0.045,
          d - 0.045,
          y,
          colors[shade],
        );
      }
  });
}

// A bas-relief is one shallow carving with a flat back against the parapet.
function relief(x, y, z, color) {
  const back = z - layer.panel;
  const profile = [
    [0.09, -0.19, 0.24, 0.08, basalt],
    [0.23, -0.17, 0.16, 0.09, shade],
    [0.35, -0.14, 0.12, 0.075, color],
    [0.48, -0.22, 0.17, 0.088, shade],
    [0.53, -0.22, 0.17, 0.092, color],
    [0.82, -0.2, 0.18, 0.097, color],
    [1.08, -0.19, 0.19, 0.11, color],
    [1.2, -0.22, 0.4, 0.13, color],
    [1.32, -0.21, 0.5, 0.165, stone],
    [1.48, -0.14, 0.47, 0.125, color],
    [1.55, -0.02, 0.19, 0.115, shade],
    [1.66, -0.025, 0.29, 0.14, shade],
    [1.71, -0.043, 0.22, 0.14, stone],
    [1.75, -0.02, 0.285, 0.17, warm],
    [1.78, -0.025, 0.25, 0.14, stone],
    [1.82, -0.034, 0.228, 0.117, shade],
    [1.88, -0.06, 0.22, 0.121, bronze],
    [1.97, 0.015, 0.17, 0.075, basalt],
  ];
  const rings = profile.map(([height, left, right, depth]) => {
    const bevel = (right - left) * 0.21;
    return [
      [left, -depth * 0.52],
      [left + bevel, -depth],
      [left + (right - left) * 0.42, -depth * 0.87],
      [left + (right - left) * 0.55, -depth * 0.97],
      [right - bevel, -depth * 0.82],
      [right, -depth * 0.45],
      [right, 0],
      [left, 0],
    ].map(([dx, dz]) => [x + dx, y + height, back + dz]);
  });
  for (const i of [0, rings.length - 1]) {
    const [height, left, right, depth] = profile[i];
    const center = [x + (left + right) / 2, y + height, back - depth * 0.36];
    const rim = i === 0 ? rings[i].toReversed() : rings[i];
    for (let j = 0; j < rim.length; j++)
      poly(shade, center, rim[j], rim[(j + 1) % rim.length]);
  }
  for (let i = 1; i < rings.length; i++) {
    const a = rings[i - 1];
    const b = rings[i];
    const color = profile[i][4];
    const fold = profile[i][0] < 1.2 ? shade : color;
    const colors = [shade, color, fold, color, stone, shade, shade, shade];
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length;
      poly(colors[j], a[j], a[k], b[k], b[j]);
    }
  }
}

function brazier(x, y, z, poolRadius) {
  // Pools of warm light on the flagstones.
  for (const [radius, height, color] of [
    [poolRadius, -0.005, 0x9a8f85],
    [poolRadius * 0.75, -0.003, 0xb59d82],
    [poolRadius * 0.5, -0.001, 0xc3a483],
  ]) {
    const ring = Array.from({ length: 14 }, (_, i) => {
      const a = (i * tau) / 14;
      return [x + radius * Math.cos(a), y + height, z + radius * Math.sin(a)];
    });
    poly(color, ...ring);
  }
  turning(
    x,
    z,
    [
      [y, 0.64],
      [y + 0.14, 0.64],
      [y + 0.44, 0.29],
      [y + 1.0, 0.26],
      [y + 1.08, 0.62],
      [y + 1.31, 0.73],
    ],
    8,
    [basalt, bronze, ochre, bronze],
  );
  unlit(() => {
    for (const [dx, dz, h, c] of [
      [-0.24, 0.1, 0.51, red],
      [0.24, -0.06, 0.66, 0xffb966],
      [0.0, 0.03, 0.81, 0xffde9b],
    ])
      oval(
        x + dx,
        y + 1.315 + h * 0.53,
        z + dz,
        0.105,
        h * 0.53,
        0.15,
        [0xd47c50, c, 0xffe6ad],
        7,
        4,
      );
  });
}

function gardenFountain(x, z) {
  turning(
    x,
    z,
    [
      [5.518, 2.15],
      [5.67, 2.15],
      [5.73, 1.94],
      [6.17, 1.94],
      [6.25, 1.82],
      [6.25, 1.59],
      [5.79, 1.59],
    ],
    12,
    [shade, stone, warm],
  );
  turning(
    x,
    z,
    [
      [5.798, 0.32],
      [6.32, 0.32],
      [6.47, 0.39],
      [6.56, 0.73],
      [6.88, 0.75],
      [6.94, 0.67],
      [6.94, 0.56],
      [6.68, 0.56],
    ],
    10,
    [shade, warm, stone],
  );
  for (const [inner, outer, y, sides] of [
    [0.326, 1.58, 6.08, 12],
    [0.0, 0.55, 6.88, 10],
  ]) {
    const point = (i, r) => {
      const a = (i * tau) / sides + Math.PI / 4;
      return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    };
    for (let i = 0; i < sides; i++)
      poly(
        i % 2 ? 0x729eaa : 0x85acb7,
        point(i, inner),
        point(i, outer),
        point(i + 1, outer),
        point(i + 1, inner),
      );
  }
  for (const [dx, dz, h] of [
    [0, 0, 0.88],
    [-0.22, 0.08, 0.55],
    [0.16, 0.14, 0.64],
  ])
    turning(
      x + dx,
      z + dz,
      [
        [6.89, 0.065],
        [6.89 + h * 0.67, 0.053],
        [6.89 + h, 0.018],
      ],
      5,
      [0x98bdc6, 0xb2cdd4, 0xd5e2db],
    );
}

function gardenTree(x, z, height) {
  turning(
    x,
    z,
    [
      [5.508, 0.19],
      [6.62, 0.14],
    ],
    7,
    [0x755e52, 0x8b7263],
  );
  turning(
    x,
    z,
    [
      [6.627, 0.22],
      [7, 0.69],
      [7.65, 0.83],
      [deck.height + height * 0.83, 0.41],
      [deck.height + height, 0.11],
    ],
    8,
    [0x526963, 0x6b826d, 0x687764, 0x738877],
  );
}

// The portrait, wings and legs share the same carved stone mesh.
function sculptLamassu() {
  const base = 0.86;
  const scale = 0.015;
  const lengthAt = (pixel) => (342 - pixel) * scale;
  const heightAt = (pixel) => base + (558 - pixel) * scale;

  // These side profiles follow the reference at its original 664 × 558 pixels.
  const torso = [
    [128, 406],
    [131, 393],
    [143, 377],
    [172, 354],
    [208, 344],
    [241, 337],
    [270, 321],
    [304, 302],
    [339, 281],
    [371, 260],
    [408, 240],
    [439, 222],
    [467, 208],
    [497, 201],
    [527, 207],
    [553, 227],
    [569, 255],
    [579, 289],
    [577, 320],
    [563, 350],
    [537, 377],
    [507, 395],
    [485, 406],
    [469, 438],
    [440, 466],
    [411, 485],
    [371, 500],
    [330, 508],
    [280, 509],
    [218, 503],
    [174, 486],
    [149, 458],
    [137, 442],
    [130, 425],
  ];
  const face = [
    [508, 26],
    [523, 18],
    [547, 15],
    [574, 16],
    [598, 21],
    [612, 28],
    [618, 40],
    [615, 65],
    [614, 86],
    [617, 107],
    [620, 128],
    [620, 142],
    [624, 153],
    [633, 169],
    [630, 178],
    [624, 181],
    [624, 189],
    [621, 195],
    [622, 203],
    [620, 213],
    [623, 224],
    [624, 245],
    [626, 268],
    [629, 282],
    [621, 291],
    [597, 289],
    [578, 280],
    [569, 264],
    [559, 239],
    [549, 228],
    [526, 222],
    [504, 220],
    [480, 215],
    [463, 202],
    [459, 184],
    [465, 169],
    [477, 154],
    [492, 144],
    [499, 126],
    [501, 100],
    [501, 80],
    [498, 58],
    [489, 43],
    [490, 35],
  ];
  const frontLeg = [
    [467, 347],
    [514, 340],
    [550, 360],
    [557, 389],
    [567, 414],
    [576, 438],
    [587, 458],
    [608, 481],
    [625, 495],
    [644, 504],
    [657, 516],
    [661, 525],
    [659, 552],
    [654, 561],
    [607, 561],
    [588, 543],
    [574, 525],
    [559, 505],
    [546, 482],
    [529, 457],
    [508, 435],
    [482, 413],
    [462, 389],
    [456, 367],
  ];
  const rearLeg = [
    [137, 379],
    [160, 352],
    [198, 342],
    [237, 350],
    [263, 379],
    [289, 411],
    [286, 438],
    [273, 462],
    [252, 484],
    [226, 511],
    [237, 526],
    [271, 530],
    [303, 530],
    [324, 538],
    [332, 550],
    [323, 557],
    [161, 558],
    [150, 550],
    [145, 538],
    [151, 514],
    [156, 491],
    [146, 473],
    [135, 449],
    [129, 435],
    [126, 420],
  ];
  const wing = [
    [552, 350],
    [527, 369],
    [491, 391],
    [454, 397],
    [421, 381],
    [397, 360],
    [379, 337],
    [351, 318],
    [321, 300],
    [290, 278],
    [266, 252],
    [248, 228],
    [236, 205],
    [224, 174],
    [220, 150],
    [222, 118],
    [230, 89],
    [244, 69],
    [266, 51],
    [290, 39],
    [321, 34],
    [347, 38],
    [372, 47],
    [394, 66],
    [407, 86],
    [413, 106],
    [408, 116],
    [393, 118],
    [385, 130],
    [384, 145],
    [391, 163],
    [404, 178],
    [429, 192],
    [456, 202],
    [484, 214],
    [510, 228],
    [532, 249],
    [546, 273],
    [556, 295],
    [560, 322],
  ];
  const tail = [
    [151, 433],
    [131, 440],
    [109, 440],
    [87, 431],
    [66, 413],
    [56, 392],
    [51, 367],
    [51, 341],
    [60, 315],
    [74, 288],
    [95, 259],
    [113, 235],
    [126, 213],
    [128, 200],
    [121, 190],
    [110, 187],
    [96, 190],
    [83, 198],
    [72, 209],
    [66, 224],
    [65, 241],
    [62, 257],
    [54, 273],
    [42, 280],
    [35, 272],
    [32, 260],
    [35, 245],
    [46, 225],
    [51, 208],
    [59, 192],
    [72, 181],
    [89, 174],
    [111, 172],
    [130, 178],
    [143, 188],
    [150, 203],
    [150, 219],
    [145, 235],
    [134, 253],
    [118, 275],
    [104, 296],
    [91, 318],
    [83, 340],
    [80, 361],
    [83, 383],
    [92, 398],
    [107, 407],
    [124, 411],
    [148, 405],
  ];

  function profile(outline, width, rounding) {
    const edges = outline.map(([p, q], i) => {
      const next = outline[(i + 1) % outline.length];
      const a = lengthAt(p);
      const b = heightAt(q);
      const dz = lengthAt(next[0]) - a;
      const dy = heightAt(next[1]) - b;
      return [a, b, dz, dy, 1 / (dz * dz + dy * dy)];
    });
    const depths = outline.map(([p]) => lengthAt(p));
    const heights = outline.map(([, q]) => heightAt(q));
    const minDepth = Math.min(...depths) - 0.22;
    const maxDepth = Math.max(...depths) + 0.22;
    const minHeight = Math.min(...heights) - 0.22;
    const maxHeight = Math.max(...heights) + 0.22;
    return (dx, y, z, halfWidth = width, bevelRadius = rounding) => {
      if (
        z < minDepth ||
        z > maxDepth ||
        y < minHeight ||
        y > maxHeight ||
        dx > halfWidth + 0.28
      )
        return 1;
      let inside = false;
      let nearest = Infinity;
      for (const [a, b, dz, dy, inv] of edges) {
        const u = z - a;
        const v = y - b;
        const t = Math.max(0, Math.min(1, (u * dz + v * dy) * inv));
        nearest = Math.min(nearest, (u - dz * t) ** 2 + (v - dy * t) ** 2);
        if (v < 0 !== v < dy && u < (v * dz) / dy) inside = !inside;
      }
      const d = (inside ? -1 : 1) * Math.sqrt(nearest);
      const bevel = Math.max(0, (d + bevelRadius) / bevelRadius);
      return (Math.hypot(bevel, dx / halfWidth) - 1) * bevelRadius;
    };
  }

  const bodyField = profile(torso, 1.12, 0.86);
  const headField = profile(face, 0.83, 0.49);
  const frontField = profile(frontLeg, 0.35, 0.3);
  const rearField = profile(rearLeg, 0.48, 0.42);
  const wingField = profile(wing, 0.38, 0.31);
  const tailField = profile(tail, 0.13, 0.17);

  // Sweep the ribs from the shoulder to the rounded outer tips.
  const ribs = [
    [
      [242, 73],
      [272, 154],
      [343, 217],
      [511, 270],
    ],
    [
      [226, 106],
      [259, 183],
      [330, 244],
      [515, 290],
    ],
    [
      [220, 140],
      [250, 207],
      [318, 268],
      [512, 312],
    ],
    [
      [225, 174],
      [249, 228],
      [319, 288],
      [503, 337],
    ],
    [
      [237, 207],
      [265, 254],
      [326, 308],
      [492, 358],
    ],
    [
      [254, 235],
      [284, 276],
      [336, 327],
      [475, 377],
    ],
    [
      [279, 264],
      [306, 296],
      [355, 346],
      [455, 389],
    ],
    [
      [307, 290],
      [331, 318],
      [381, 368],
      [438, 390],
    ],
    [
      [268, 49],
      [293, 134],
      [352, 198],
      [506, 256],
    ],
    [
      [296, 38],
      [312, 122],
      [360, 181],
      [488, 239],
    ],
    [
      [326, 35],
      [334, 107],
      [370, 161],
      [466, 226],
    ],
    [
      [357, 41],
      [355, 104],
      [376, 144],
      [445, 211],
    ],
    [
      [385, 55],
      [374, 102],
      [382, 128],
      [411, 189],
    ],
  ].flatMap((curve) => {
    const [a, b, c, d] = curve.map(([p, q]) => [lengthAt(p), heightAt(q)]);
    let previous = a;
    return Array.from({ length: 11 }, (_, i) => {
      const t = (i + 1) / 11;
      const u = 1 - t;
      const current = a.map(
        (n, j) =>
          u ** 3 * n +
          3 * u * u * t * b[j] +
          3 * u * t * t * c[j] +
          t ** 3 * d[j],
      );
      const [z, y] = previous;
      const dz = current[0] - z;
      const dy = current[1] - y;
      previous = current;
      return [z, y, dz, dy, 1 / (dz * dz + dy * dy)];
    });
  });

  function featherGroove(y, z) {
    let distance = 0.09 ** 2;
    for (const [a, b, dz, dy, inv] of ribs) {
      const u = z - a;
      const v = y - b;
      const t = Math.max(0, Math.min(1, (u * dz + v * dy) * inv));
      distance = Math.min(distance, (u - dz * t) ** 2 + (v - dy * t) ** 2);
    }
    return 1 - Math.sqrt(distance) / 0.09;
  }

  function join(a, b, radius) {
    const overlap = Math.max(0, radius - Math.abs(a - b)) / radius;
    return Math.min(a, b) - (overlap * overlap * radius) / 4;
  }

  function ellipsoid(x, y, z, cx, cy, cz, rx, ry, rz) {
    return (
      (Math.hypot((x - cx) / rx, (y - cy) / ry, (z - cz) / rz) - 1) *
      Math.min(rx, ry, rz)
    );
  }

  function sculpt(x, y, z) {
    const lateral = Math.abs(x);
    const chest = bodyField(lateral, y, z, 1.01 + 0.21 * Math.cos(z * 0.46));
    const noseHeight = heightAt(170);
    const beardHeight = heightAt(244);
    const beard =
      0.66 + 0.16 * Math.max(0, 1 - Math.abs((y - beardHeight) / 1.1));
    const forehead = y > heightAt(111) ? 0.83 : beard;
    const bridge =
      Math.max(0, 1 - Math.abs(y - noseHeight) / 0.57) *
      Math.max(0, Math.min(1, (lengthAt(601) - z) / 0.4));
    const head = headField(lateral, y, z, forehead * (1 - 0.64 * bridge));
    let figure = join(chest, head, 0.36);

    const cheek = ellipsoid(
      lateral,
      y,
      z,
      0.39,
      heightAt(184),
      lengthAt(602),
      0.39,
      0.36,
      0.31,
    );
    figure = join(figure, cheek, 0.15);
    const browHeight =
      heightAt(140) + 0.077 * Math.max(0, 1 - ((lateral - 0.42) / 0.27) ** 2);
    const brow = ellipsoid(
      lateral,
      y,
      z,
      0.4,
      browHeight,
      lengthAt(611),
      0.35,
      0.14,
      0.25,
    );
    figure = join(figure, brow, 0.11);
    const socket = ellipsoid(
      lateral,
      y,
      z,
      0.39,
      heightAt(154),
      lengthAt(618),
      0.27,
      0.142,
      0.3,
    );
    figure = Math.max(figure, -socket);
    const lid = ellipsoid(
      lateral,
      y,
      z,
      0.39,
      heightAt(158),
      lengthAt(609),
      0.23,
      0.082,
      0.22,
    );
    figure = join(figure, lid, 0.11);
    const nose = ellipsoid(
      lateral,
      y,
      z,
      0,
      heightAt(160),
      lengthAt(620),
      0.14,
      0.38,
      0.24,
    );
    const noseTip = ellipsoid(
      lateral,
      y,
      z,
      0,
      noseHeight,
      lengthAt(627),
      0.235,
      0.145,
      0.255,
    );
    figure = join(figure, join(nose, noseTip, 0.12), 0.12);
    const nostril = ellipsoid(
      lateral,
      y,
      z,
      0.145,
      heightAt(180),
      lengthAt(632),
      0.093,
      0.074,
      0.126,
    );
    figure = Math.max(figure, -nostril);

    const moustacheHeight = heightAt(194) - lateral * 0.15;
    const moustache = ellipsoid(
      lateral,
      y,
      z,
      0.26,
      moustacheHeight,
      lengthAt(622),
      0.29,
      0.103,
      0.19,
    );
    figure = join(figure, moustache, 0.092);
    const mouth = ellipsoid(
      lateral,
      y,
      z,
      0,
      heightAt(205),
      lengthAt(629),
      0.43,
      0.068,
      0.23,
    );
    figure = Math.max(figure, -mouth);

    // Broaden the buried roots and taper toward the visible wrists and hocks.
    const shoulder = Math.max(0, Math.min(1, (y - heightAt(459)) / 1.4));
    const foot = Math.max(0, Math.min(1, (heightAt(522) - y) / 0.45));
    const foreleg = frontField(
      Math.abs(lateral - 0.77),
      y,
      z + (x > 0 ? 0 : -0.12),
      0.35 + 0.29 * shoulder,
      0.3 - 0.19 * foot,
    );
    const thigh = Math.max(0, Math.min(1, (y - heightAt(485)) / 1.25));

    // Shape both thighs along one arch centered on the spine, fading above the hocks.
    const haunch = Math.max(0, Math.min(1, (y - heightAt(471)) / 1.15));
    const hindleg = rearField(
      Math.abs(lateral - 1.11),
      y + 0.17 * haunch * lateral ** 2,
      z + (x > 0 ? 0 : 0.16),
      0.58 + 0.17 * thigh,
      0.42 + 0.33 * haunch,
    );
    figure = join(figure, foreleg, 0.32 + 0.16 * shoulder);
    figure = join(figure, hindleg, 0.38 + 0.09 * thigh);
    figure = join(figure, tailField(Math.abs(x + 0.14), y, z), 0.14);

    const wingCenter = 0.97 + 0.15 * (y - 3.7);
    const wingOffset = Math.abs(lateral - wingCenter);
    let plume = wingField(wingOffset, y, z);
    if (Math.abs(plume) < 0.2 && lateral > wingCenter) {
      plume += 0.064 * featherGroove(y, z);
    }
    figure = join(figure, plume, 0.25);
    return Math.max(figure, base - y);
  }

  // Adjacent cells share a vertex, so the entire sculpture has a closed skin.
  const spacing = 0.125;
  const origin = [-2.9, base - spacing * 0.56, -5.26];
  const [nx, ny, nz] = [48, 74, 84];
  const strides = [1, nx, nx * ny];
  const limits = [nx, ny, nz];
  const values = new Float32Array(nx * ny * nz);
  const cells = Array(values.length);
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        values[i + nx * j + nx * ny * k] = sculpt(
          origin[0] + spacing * i,
          origin[1] + spacing * j,
          origin[2] + spacing * k,
        );
      }
    }
  }

  // Resolve alternating signs before joining the four cells around an edge.
  // Filling the closest outside corner prevents two sheets sharing that edge.
  let changed;
  do {
    changed = false;
    for (let k = 0; k < nz - 1; k++) {
      for (let j = 0; j < ny - 1; j++) {
        for (let i = 0; i < nx - 1; i++) {
          const a = i + nx * j + nx * ny * k;
          for (let axis = 0; axis < 3; axis++) {
            const u = strides[(axis + 1) % 3];
            const v = strides[(axis + 2) % 3];
            const b = a + u;
            const c = a + v;
            const d = a + u + v;
            const inside = values[a] < 0;
            if (
              inside !== values[d] < 0 ||
              inside === values[b] < 0 ||
              inside === values[c] < 0
            )
              continue;
            const [first, second] = inside ? [b, c] : [a, d];
            values[values[first] < values[second] ? first : second] = -0.006;
            changed = true;
          }
        }
      }
    }
  } while (changed);

  const corners = Array.from({ length: 8 }, (_, mask) =>
    strides.reduce(
      (offset, stride, axis) => offset + ((mask >> axis) & 1) * stride,
      0,
    ),
  );
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const index = i + nx * j + nx * ny * k;
        const samples = corners.map((offset) => values[index + offset]);
        if (samples.every((v) => v < 0) || samples.every((v) => v >= 0))
          continue;
        const point = [0, 0, 0];
        let crossings = 0;
        for (let a = 0; a < 8; a++) {
          for (let axis = 0; axis < 3; axis++) {
            if ((a >> axis) & 1) continue;
            const b = a | (1 << axis);
            const inside = samples[a] < 0;
            if (inside === samples[b] < 0) continue;
            const t = samples[a] / (samples[a] - samples[b]);
            for (let c = 0; c < 3; c++)
              point[c] += ((a >> c) & 1) + (c === axis ? t : 0);
            crossings++;
          }
        }
        cells[index] = [i, j, k].map(
          (n, axis) => origin[axis] + spacing * (n + point[axis] / crossings),
        );
      }
    }
  }

  function finish([x, y, z]) {
    const [px, py] = [342 - z / scale, 558 - (y - base) / scale];
    const step = 0.105;
    const dx = sculpt(x + step, y, z) - sculpt(x - step, y, z);
    const dy = sculpt(x, y + step, z) - sculpt(x, y - step, z);
    const dz = sculpt(x, y, z + step) - sculpt(x, y, z - step);
    const sideShade =
      (-0.22 * dx + 0.51 * dy + 0.13 * dz) / (Math.hypot(dx, dy, dz) || 1);
    const crown = px > 495 && py < 126;
    const feather =
      py > 39 &&
      py < 392 &&
      px < 552 &&
      Math.abs(x) >= 1.14 &&
      Math.abs(x) > 0.97 + 0.15 * (y - 3.7);
    const beard = px > 568 && py > 208 && py < 286;
    const eyelid = Math.max(
      0,
      1 - ((Math.abs(x) - 0.39) / 0.22) ** 2 - ((py - 155) / 6.6) ** 2,
    );
    const lips = Math.max(0, 1 - (x / 0.43) ** 2 - ((py - 205) / 5.9) ** 2);
    let tone = 0xcbb59a;
    let pattern = 0;
    if (crown) {
      tone = 0xc7ad8e;
      pattern = 0.13 * Math.cos(py * 0.26);
    } else if (feather) {
      tone = 0xd3b795;
      pattern = -0.5 * featherGroove(y, z);
    } else if (beard) {
      tone = 0xbea487;
      pattern = 0.16 * Math.cos(y * 37) * Math.cos(x * 31);
    }
    if (px > 607) pattern -= 0.46 * eyelid + 0.46 * lips;
    const light = sideShade + pattern;
    return mixColor(
      tone,
      light > 0 ? ivory : 0x8e7666,
      Math.min(1, Math.abs(light)),
    );
  }

  const surface = [];
  for (let index = 0; index < cells.length; index++) {
    const point = cells[index];
    if (!point) continue;
    const grid = [
      index % nx,
      Math.floor(index / nx) % ny,
      Math.floor(index / strides[2]),
    ];
    for (let axis = 0; axis < 3; axis++) {
      const u = (axis + 1) % 3;
      const v = (axis + 2) % 3;
      if (!grid[u] || !grid[v] || grid[axis] >= limits[axis] - 1) continue;
      const inside = values[index] < 0;
      if (inside === values[index + strides[axis]] < 0) continue;
      const face = [
        point,
        cells[index - strides[u]],
        cells[index - strides[u] - strides[v]],
        cells[index - strides[v]],
      ];
      surface.push([finish(point), ...(inside ? face.reverse() : face)]);
    }
  }
  return surface;
}

const plinthDepth = 10.95;
const plinthOffset = -0.06;

function lamassu(surface, x, z, angle) {
  local(x, z, angle, () => {
    block(0, 5.515, plinthOffset, 6.3, 0.26, plinthDepth, basalt, shade, shade);
    block(0, 5.779, plinthOffset, 5.94, 0.47, 10.61, stone, shade, warm);
    block(0, 6.253, plinthOffset, 6.1, 0.103, 10.77, stone, shade, ivory);
    for (const [color, ...face] of surface)
      poly(color, ...face.map(([u, y, v]) => [u, deck.height + y, v]));
  });
}

// One compact terrace frames the approach, the Gate and the audience hall.
const gateFront = 11.1;
const gateRear = 33.9;
const gateHalfOpening = 4.325;
const gardenWidth = 14.1;
const deck = { west: -35, east: 52, front: -14, back: 54, height: 5.5 };
const courtStone = 0xb8a99b;

// Two opposed lower flights turn back at their landings and meet at the Gate axis.
function monumentalStairs(front) {
  const mid = 2.73;
  const lower = Array.from({ length: 63 }, (_, i) => (mid * (i + 1)) / 63);
  const upper = Array.from(
    { length: 48 },
    (_, i) => mid + ((deck.height - mid) * (i + 1)) / 48,
  );
  const tread = (i) => (i % 6 === 0 ? ivory : stone);
  const turnX = 24.115;
  const center = turnX - 48 * 0.3;
  for (const side of [-1, 1]) {
    stairFlight(
      side > 0 ? 4.9 : -turnX,
      front - 10,
      5.5,
      0.305,
      0,
      side > 0 ? lower : lower.toReversed(),
      tread,
    );
    stairFlight(
      side > 0 ? center : -turnX,
      front - 2.875,
      5.75,
      0.3,
      0,
      side > 0 ? upper.toReversed() : upper,
      tread,
      true,
    );
    block(
      side * (turnX + 3.13),
      0,
      front - 6.375,
      6.29,
      mid,
      12.75,
      stone,
      shade,
    );
    block(
      side * (turnX + 6.0),
      mid + 0.004,
      front - 6.375,
      0.48,
      0.73,
      12.31,
      stone,
      shade,
      warm,
    );
  }

  // Match both upper flights so their shared end faces cancel exactly.
  block(
    0,
    0,
    front - 2.875,
    2 * center,
    deck.height,
    5.75,
    stone,
    shade,
    courtStone,
  );
  block(0, 0, front - 15.605, 61, 0.042, 5.71, stone, shade, courtStone);
  tiledFloor(
    -30.45,
    30.45,
    front - 18.41,
    front - 12.78,
    0.049,
    3.03,
    [0xb0a194, 0xb9aa9d, 0xaea095, 0xb5a79a],
  );
}

function terrace() {
  const { west, east, front, back, height } = deck;
  const width = east - west;
  const depth = back - front;
  const x = (west + east) / 2;
  const z = (front + back) / 2;
  block(x, 0, z, width, height, depth, 0xa49487, 0x9d8d84, courtStone);
  for (const [cx, cz, angle, span] of [
    [x, front, 0, width],
    [east, z, Math.PI / 2, depth],
    [x, back, Math.PI, width],
    [west, z, -Math.PI / 2, depth],
  ]) {
    local(cx, cz, angle, () =>
      masonry(
        0,
        0,
        0,
        span,
        height,
        0.94,
        [0xafa18d, 0xb7aa97, 0xa9998b, 0xb1a095],
      ),
    );
  }

  monumentalStairs(front);

  // Matching end faces let the model builder weld the four corners.
  const inset = 0.05;
  const rail = 0.6;
  const end = inset + rail;
  for (const side of [-1, 1]) {
    const outer = side === 1 ? east - end : west + end;
    const inner = side * 9.94;
    block(
      (outer + inner) / 2,
      5.505,
      front + inset + rail / 2,
      Math.abs(outer - inner),
      0.83,
      rail,
      stone,
      shade,
      warm,
    );
  }
  block(
    x,
    5.505,
    back - inset - rail / 2,
    width - 2 * end,
    0.83,
    rail,
    stone,
    shade,
    warm,
  );
  for (const edge of [west + inset + rail / 2, east - inset - rail / 2]) {
    block(edge, 5.505, z, rail, 0.83, depth - 2 * end, stone, shade, warm);
    for (const corner of [front + inset + rail / 2, back - inset - rail / 2])
      block(edge, 5.505, corner, rail, 0.83, rail, stone, shade, warm);
    for (let pos = front + 2.2; pos < back - 1.9; pos += 5.4)
      for (let j = 0; j < 3; j++)
        block(
          edge,
          6.339 + j * 0.141,
          pos,
          0.54 - j * 0.105,
          0.139,
          1.28 - j * 0.28,
          stone,
          shade,
          ivory,
        );
  }

  // One stone palette ties the arrival court, garden walks and the gate floor together.
  tiledFloor(
    west + 0.72,
    east - 0.72,
    front + 0.77,
    back - 0.72,
    5.51,
    3.35,
    [0xb7a89b, 0xbcae9f, 0xb2a398, 0xc0b0a2],
  );

  // The two buildings share a straight, contrasting crosswalk.
  paving(16, 22.5, 10.9, 4.75, 5.512, 0x937d7c);
  for (const side of [-1, 1])
    paving(16, 22.5 + side * 2.17, 10.9, 0.17, 5.514, warm);
}

function gate() {
  const sides = [-1, 1];
  const middle = (gateFront + gateRear) / 2;
  for (const [z, direction] of [
    [gateFront, 1],
    [gateRear, -1],
  ]) {
    for (const side of sides) {
      guardianJamb(side * gateHalfOpening, z, side, direction, direction < 0);
      local(side * 9.55, z, direction > 0 ? 0 : Math.PI, () => {
        masonry(0, 5.61, 0, 5.43, 12.66, 1.26, [0xc0b1a2, 0xb7a998, 0xc7b6a5]);
        lotusPanel(0, 14.3, 0, 0.93);
      });
    }
    block(0, 16.38, z + direction * 1.47, 8.65, 3.42, 2.94, stone, shade);
    local(0, z - direction * 0.176, direction > 0 ? 0 : Math.PI, () => {
      frieze(0, 18.64, 0, 24.56);
      ceremonialPanel(0, 17.54, 0.176, 0.65, direction < 0);
    });
  }
  const near = gateFront + 4.81;
  const far = gateRear - 4.81;
  block(-11.69, 5.504, middle, 1.34, 14.41, far - near, plaster, stone);
  for (const [a, b] of [
    [near, middle - 2.82],
    [middle + 2.82, far],
  ])
    block(11.69, 5.504, (a + b) / 2, 1.34, 14.41, b - a, plaster, stone);
  block(11.69, 15.31, middle, 1.34, 4.61, 5.638, stone, shade);
  for (const side of sides)
    for (const z of [18.32, 26.68])
      column(side * 5.86, z, 5.515, 13.55, false, true);
  block(0, 19.93, middle, 25.34, 0.61, 23.39, cedar, cedar, shade);
  block(0, 20.544, middle, 25.91, 0.49, 24.04, stone, shade, warm);
  for (const z of [16.83, 19.67, 22.5, 25.33, 28.17])
    block(0, 19.66, z, 21.84, 0.26, 0.28, cedar, cedar);

  local(-11.02, middle, Math.PI / 2, () => {
    masonry(0, 5.58, 0, 12.95, 12.9, 1.37, [plaster, 0xb6a9a0, 0xbdb0a1]);
    ceremonialPanel(0, 12.6, 0, 1.36, true);
    for (const x of [-5.5, -3.3, -1.1, 1.1, 3.3, 5.5]) relief(x, 6.81, 0, warm);
  });
  local(-12.36, middle, -Math.PI / 2, () => {
    masonry(0, 5.58, 0, 12.94, 13.95, 1.43, [stone, 0xbcac9d, 0xb6a396]);
    frieze(0, 18.41, -0.2, 12.77);
    for (const x of [-4, 0, 4]) lotusPanel(x, 13.75, 0, 0.92);
  });
  for (const x of [-8, 8]) {
    paving(x, middle, 0.105, 10.2, 5.512, warm);
  }

  // Carry the Gate inlay across the threshold in one uninterrupted strip.
  const start = deck.front + 0.85;
  const end = gateRear - 0.65;
  const mid = (start + end) / 2;
  paving(0, mid, 7.04, end - start, 5.512, 0x8e8281);
  for (const side of sides)
    paving(side * 3.26, mid, 0.17, end - start, 5.514, ochre);
  for (let z = -11.3; z < 32; z += 2.8)
    poly(
      teal,
      [-1.15, 5.514, z],
      [0, 5.514, z - 0.78],
      [1.15, 5.514, z],
      [0, 5.514, z + 0.78],
    );
}

// The portico opens directly onto the Gate's crosswalk.
function audienceHall() {
  local(hallX, hallZ, 0, () => {
    const roof = 20.26;
    const wallX = 14.52;
    const wallZ = 14.6;
    const sideWidth = 1.08;
    const endWidth = 1.15;
    const insideX = wallX - sideWidth / 2;
    const insideZ = wallZ - endWidth / 2;
    const outsideZ = wallZ + endWidth / 2;
    const ceiling = roof + 0.015;
    const entry = 4.08;
    const sideSpans = (side) =>
      side < 0
        ? [
            [-insideZ, -7.45],
            [-2.55, insideZ],
          ]
        : [[-insideZ, insideZ]];

    // Matching courses across both lintels and all corners give each joint
    // identical end faces, removed in pairs when the model is assembled.
    const levels = [5.504, 15.27, 15.94, ceiling];
    for (let i = 1; i < levels.length; i++) {
      const y = levels[i - 1];
      const h = levels[i] - y;
      for (const side of [-1, 1]) {
        for (const z of [-wallZ, wallZ]) {
          block(side * wallX, y, z, sideWidth, h, endWidth, plaster, plaster);
          block(
            (side * (insideX + entry)) / 2,
            y,
            z,
            insideX - entry,
            h,
            endWidth,
            plaster,
            shade,
          );
        }
        block(
          side * wallX,
          y,
          -(18.805 + outsideZ) / 2,
          sideWidth,
          h,
          18.805 - outsideZ,
          stone,
          shade,
        );
        for (const [left, right] of sideSpans(side))
          block(
            side * wallX,
            y,
            (left + right) / 2,
            sideWidth,
            h,
            right - left,
            shade,
            plaster,
          );
      }
      block(0, y, wallZ, entry * 2, h, endWidth, plaster, shade);
      if (y >= 15.94) block(0, y, -wallZ, entry * 2, h, endWidth, stone, shade);
      if (y >= 15.27) block(-wallX, y, -5, sideWidth, h, 4.9, shade, plaster);
    }

    for (const z of [-wallZ, wallZ]) {
      local(0, z, 0, () => {
        for (const side of [-1, 1]) {
          masonry(
            side * 9.28,
            5.61,
            -endWidth / 2,
            10.27,
            roof - 5.82,
            1.25,
            [0xb9ab9d, 0xbcb0a7, 0xb2a49d],
          );
        }
        if (z < 0) {
          ceremonialPanel(0, 17.53, -endWidth / 2, 0.76);
        } else {
          ceremonialPanel(0, 12.68, -endWidth / 2, 1.05, true);
          for (const side of [-1, 1])
            lotusPanel(side * 8.44, 12.68, -endWidth / 2, 1.27);
        }
      });
    }

    for (const side of [-1, 1])
      local(side * wallX, 0, (-side * Math.PI) / 2, () => {
        for (const [left, right] of sideSpans(side)) {
          const u = (left + right) / 2;
          masonry(u, 5.59, -sideWidth / 2, right - left - 0.09, 13.63, 1.43, [
            plaster,
            0xb3a5a0,
            0xbcafa3,
          ]);
          if (right - left > 4) {
            lotusPanel(u, 13.3, -sideWidth / 2, 1.04);
            for (let x = left + 1.14; x < right - 1.05; x += 2.1)
              relief(x, 6.76, -sideWidth / 2, Math.round(x) % 2 ? warm : stone);
          }
        }
        if (side < 0) {
          ceremonialPanel(-5, 16.18, -sideWidth / 2, 0.56);
          local(-5, sideWidth / 2, Math.PI, () =>
            ceremonialPanel(0, 16.18, 0, 0.56, true),
          );
        }
        frieze(0, 18.15, -0.728, 26.9);
      });

    local(-wallX - sideWidth / 2, 0, -Math.PI / 2, () => {
      for (const [left, right] of [
        [-14, 2.55],
        [7.45, 14],
      ]) {
        const x = (left + right) / 2;
        masonry(
          x,
          5.59,
          0,
          right - left - 0.09,
          13.61,
          1.32,
          [0xb7a899, 0xbeb0a1, 0xb4a598, 0xc0b2a4],
        );
        for (let i = left + 1.18; i < right - 0.93; i += 2.47)
          relief(i, 6.54, 0, warm);
        lotusPanel(x, 12.85, 0, 1.12);
      }
      frieze(0, 18.18, -0.201, 27.9);
    });

    for (const x of columnX) {
      column(x, -18.15, 5.517, roof - 6.27, false, true);
      for (const z of columnZ) column(x, z, 5.517, roof - 6.27);
    }

    block(0, ceiling, -2.12, 31.77, 0.51, 35.45, cedar, cedar);
    block(0, ceiling + 0.51, -2.12, 32.31, 0.69, 36.01, stone, shade);
    local(0, -19.95, 0, () => frieze(0, roof + 0.05, -0.17, 31.8));
    for (const z of [-17.8, -12.2, -6.6, -1, 4.6, 10.2])
      block(0, roof - 0.257, z, 27.76, 0.26, 0.32, cedar, cedar);

    tiledFloor(
      -13.94,
      -2.38,
      -19.15,
      13.98,
      5.512,
      2.24,
      [0x9e9891, 0xa9a095, 0xa29890, 0xa69e96],
    );
    tiledFloor(
      2.38,
      13.94,
      -19.15,
      13.98,
      5.512,
      2.24,
      [0x9e9891, 0xa9a095, 0xa29890, 0xa69e96],
    );
    paving(0, -2.57, 4.6, 33.13, 5.514, 0x836071);
    for (const side of [-1, 1])
      paving(side * 2.11, -2.57, 0.105, 33.1, 5.516, warm);
    for (let z = -17.6; z < 13; z += 3.7)
      poly(
        ochre,
        [-0.97, 5.516, z],
        [0, 5.516, z - 0.59],
        [0.97, 5.516, z],
        [0, 5.516, z + 0.59],
      );
    const y = ceiling - 0.01;
    for (const x of [-9.8, 0, 9.8])
      for (const z of [-9.45, -3.68, 2.1, 7.7, 11.95]) {
        poly(
          indigo,
          [x - 2.34, y, z + 1.97],
          [x + 2.34, y, z + 1.97],
          [x + 2.34, y, z - 1.97],
          [x - 2.34, y, z - 1.97],
        );
        poly(
          ochre,
          [x - 1.48, y - 0.002, z],
          [x, y - 0.002, z + 0.95],
          [x + 1.48, y - 0.002, z],
          [x, y - 0.002, z - 0.95],
        );
      }

    for (const [x, z] of fires) brazier(x, 5.519, z, z < 0 ? 2 : 2.32);
  });
}

function garden(x, z) {
  paving(x, z, gardenWidth, 11.5, 5.512, 0x938079);
  paving(x, z, 13.72, 11.12, 5.514, 0xbcae9b);
  gardenFountain(x, z);
  for (const side of [-1, 1]) {
    gardenTree(x + side * 5.31, z + 3.33, 4.95 + side * 0.37);
    gardenTree(x + side * 5.31, z - 3.44, 4.63 - side * 0.2);
    block(x, 5.525, z + side * 4.93, 7.19, 0.16, 1.15, basalt, shade, 0x827966);
    for (let i = 0; i < 14; i++) {
      const fx = x - 3.19 + i * 0.49;
      const fz = z + side * 4.93 + (i % 2 ? 0.18 : -0.12);
      const h = 5.97 + (i % 3) * 0.084;
      turning(
        fx,
        fz,
        [
          [5.69, 0.041],
          [h, 0.031],
        ],
        5,
        [0x5b755c, 0x7f9168],
      );
      const petal = [0xc97a87, 0xe8c384, 0xa691b6, 0xc76479][i % 4];
      turning(
        fx,
        fz,
        [
          [h + 0.004, 0.041],
          [h + 0.11, 0.148],
          [h + 0.16, 0.122],
        ],
        5,
        [petal, warm, petal],
      );
    }
  }
  for (const side of [-1, 1])
    local(x + side * 3.47, z, Math.PI / 2, () => {
      for (const end of [-1.03, 1.03])
        block(end, 5.526, 0, 0.51, 0.43, 0.68, shade, basalt);
      block(0, 5.959, 0, 2.91, 0.19, 0.95, stone, shade, warm);
    });
}

// Two rings of distant mountains frame the plain: at each angle the foot,
// the slope and the top.
const facets = 52;
const crest = (angle, valley, radius, phase) =>
  radius +
  18 * valley +
  7 * Math.sin(angle * 5 + phase) +
  5 * Math.cos(angle * 3);
const nearRadius = 149;
const nearPhase = 0.35;
const mountains = [
  [184, 31.5, 29, 0x797596, 0x8b829f, 1.9],
  [nearRadius, 13.5, 19, 0x6c647e, 0x83748a, nearPhase],
].map(([radius, baseHeight, range, shadow, light, phase]) => {
  const points = Array.from({ length: facets }, (_, i) => {
    const angle = (i * tau) / facets;
    const valley = Math.max(0, -Math.cos(angle)) ** 6;
    const r = crest(angle, valley, radius, phase);
    const elevation = Math.max(
      0,
      Math.sin(angle * 5 + phase) * 0.44 +
        Math.cos(angle * 9 - phase) * 0.31 +
        Math.sin(angle * 17) * 0.17 +
        0.64,
    );

    // The outer foothills start beyond the inner skyline at every shared angle.
    const foot =
      radius === nearRadius
        ? r - 48 + 12 * valley - 13 * Math.sin(angle * 7 + phase)
        : crest(angle, valley, nearRadius, nearPhase) + 5;
    const h = baseHeight + range * elevation;
    const point = (distance, y) => [
      10 + Math.sin(angle) * distance,
      y,
      19 + Math.cos(angle) * distance,
    ];
    return [
      point(foot, -0.2),
      point((foot + r) * 0.5, h * (0.37 + 0.11 * Math.cos(angle * 6 + phase))),
      point(r, h),
    ];
  });
  return { points, shadow, light };
});

// The part of a flat polygon on the side of the line from a to b where the
// point inside lies.
function cut(polygon, a, b, inside) {
  const side = (p) =>
    (b[0] - a[0]) * (p[2] - a[2]) - (b[2] - a[2]) * (p[0] - a[0]);
  const sign = Math.sign(side(inside));
  return polygon.flatMap((p, i) => {
    const q = polygon[(i + 1) % polygon.length],
      [s, t] = [sign * side(p), sign * side(q)],
      kept = s >= 0 ? [p] : [];
    if (s * t < 0) kept.push(p.map((v, k) => v + (s / (s - t)) * (q[k] - v)));
    return kept;
  });
}

const area = (polygon) =>
  Math.abs(
    polygon.reduce((sum, [x, , z], i) => {
      const [u, , v] = polygon[(i + 1) % polygon.length];
      return sum + (x * v - u * z) / 2;
    }, 0),
  );

// A field of the plain ends where the nearer mountains rise out of it: there
// it is drawn in slices, one for each of their facets it reaches.
function field(color, corners) {
  const y = corners[0][1],
    middle = [10, y, 19];
  const { points } = mountains.at(-1);
  const rise = (foot, slope) => {
    const t = (y - foot[1]) / (slope[1] - foot[1]);
    return foot.map((v, k) => v + t * (slope[k] - v));
  };
  const edge = points.flatMap(([foot, slope], i) => [
    rise(foot, slope),
    rise(foot, points[(i + 1) % facets][1]),
  ]);
  const slices = edge
    .map((a, i) => {
      const b = edge[(i + 1) % edge.length];
      return [
        [middle, a, b],
        [a, b, middle],
        [b, middle, a],
      ].reduce((part, side) => cut(part, ...side), corners);
    })
    .filter((part) => area(part) > 0.01);
  const whole =
    area(corners) - slices.reduce((sum, part) => sum + area(part), 0) < 1e-6;
  for (const part of whole ? [corners] : slices) poly(color, ...part);
}

function plain() {
  for (const direction of [0, 1, -1]) {
    const y = direction === 0 ? 0.01 : 0.012;
    for (let row = 0; row < 3; row++) {
      const z = 57 + row * 15;
      for (let col = -3; col <= 3; col++) {
        const x = col * 21 + (row % 2) * 5.8;
        if (direction !== 0 && Math.abs(x) < 24 && z < 69) continue;
        const w = (14.5 + ((col + 3) % 3)) / 2,
          d = 11.8 / 2;
        const corners = [
          [x - w, z - d],
          [x + w, z - d],
          [x + w, z + d],
          [x - w, z + d],
        ].map(([u, v]) =>
          direction === 0
            ? [10 + u, y, 16 + v]
            : [10 - direction * v, y, 16 + direction * u],
        );
        field(
          [0x8e8872, 0x958775, 0x878674, 0x9a8c7e][(row * 3 + col + 4) % 4],
          corners,
        );
      }
    }
  }
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 6; col++) {
      const x = -24 + col * 7.6 + row * 1.7;
      const z = -53 - row * 8.8 + (col % 3) * 0.86;
      if (Math.hypot(Math.abs(x - 10) + 3.4, Math.abs(z - 19) + 3.1) > 97)
        continue;
      const w = 4.2 + (col % 3) * 0.69;
      const d = 4.5 + (row % 2) * 0.63;
      const h = 2.18 + ((row * 3 + col) % 4) * 0.42;
      const color = [0xb2a095, 0xa9968c, 0xb6a899, 0xaa9c92][(row + col) % 4];
      local(x, z, Math.PI, () => {
        block(0, 0.004, 0, w + 0.22, 0.19, d + 0.21, shade, shade, stone);
        block(0, 0.198, 0, w, h, d, color, 0x9b8a82, stone);
        block(
          0,
          h + 0.202,
          0,
          w + 0.19,
          0.21,
          d + 0.18,
          0xbeb0a0,
          0xb5a597,
          0xc0b1a2,
        );
        for (const side of [-1, 1])
          block(
            side * (w / 2 - 0.15),
            h + 0.416,
            0,
            0.24,
            0.28,
            d - 0.13,
            color,
            shade,
          );
        if ((row + col) % 3 === 0)
          block(
            w * 0.16,
            h + 0.416,
            d * 0.18,
            0.58,
            0.71,
            0.53,
            0x9e8a7c,
            shade,
          );
        const front = -d / 2 - 0.01;
        const y = 0.222;
        const door = col % 2 ? -w * 0.12 : w * 0.15;
        poly(
          cedar,
          [door - 0.34, y, front],
          [door + 0.34, y, front],
          [door + 0.34, y + 1.26, front],
          [door - 0.34, y + 1.26, front],
        );
        const window = col % 2 ? w * 0.26 : -w * 0.22;
        poly(
          0x72636a,
          [window - 0.26, y + 1.06, front],
          [window + 0.26, y + 1.06, front],
          [window + 0.26, y + 1.55, front],
          [window - 0.26, y + 1.55, front],
        );
        paving(0, -d / 2 - 0.72, w + 1.06, 1.4, 0.01, 0xa79788);
      });
    }
  }

  // The nearby houses share a well in the open space between the lanes.
  turning(
    -13.5,
    -57.2,
    [
      [0.008, 0.96],
      [0.83, 0.96],
      [0.9, 0.79],
      [0.9, 0.65],
      [0.34, 0.65],
    ],
    10,
    [shade, stone, warm],
  );
  for (const side of [-1, 1])
    turning(
      -13.5 + side * 1.18,
      -57.2,
      [
        [0.008, 0.12],
        [2.05, 0.1],
      ],
      6,
      [cedar, bronze],
    );
  block(-13.5, 2.09, -57.2, 2.94, 0.19, 1.18, cedar, shade, warm);
}

const guardianAxes = [27, 44.2];
const plinths = [
  [-22.1, gateFront + plinthDepth / 2 - plinthOffset],
  ...guardianAxes.map((x) => [x, 2.4]),
];
plain();
lighting = true;
terrace();
gate();
audienceHall();
const lamassuSurface = sculptLamassu();
for (const [x, z] of plinths) lamassu(lamassuSurface, x, z, 0);
for (const x of guardianAxes) {
  const z = -5.65;
  block(x, 5.518, z, 3.72, 0.47, 1.43, stone, basalt, 0x807c64);
  for (let i = 0; i < 7; i++) {
    const fx = x - 1.42 + i * 0.474;
    const h = 6.29 + (i % 3) * 0.077;
    turning(
      fx,
      z,
      [
        [5.991, 0.046],
        [h, 0.031],
      ],
      5,
      [0x60815f, 0x7c936a],
    );
    turning(
      fx,
      z,
      [
        [h + 0.004, 0.045],
        [h + 0.13, 0.168],
        [h + 0.18, 0.128],
      ],
      5,
      [[0xcc7185, 0xe0bc82, 0xaf9abc][i % 3], ivory],
    );
  }
}
const gardenAxis = (gateRear + deck.back) / 2;
const gardenOffset = gateHalfOpening + gardenWidth / 2;
for (const x of [-gardenOffset, gardenOffset]) garden(x, gardenAxis);

lighting = false;

// The open plain is framed by two rings of distant mountain silhouettes.
const skyColors = [
  [0, 0x9f7d8a],
  [6.5, 0xf2b58d],
  [23.5, 0xd89ea6],
  [45.5, 0x9275a0],
  [70.5, 0x576694],
  [106.5, 0x394a7d],
  [150.5, 0x27375e],
  [197.5, 0x202c52],
];

function mixColor(a, b, t) {
  const blend = (bits) =>
    Math.round((1 - t) * ((a >> bits) & 255) + t * ((b >> bits) & 255));
  return (blend(16) << 16) | (blend(8) << 8) | blend(0);
}

const bands = skyColors.slice(0, -1).flatMap(([y, color], i) => {
  const [top, next] = skyColors[i + 1];
  return Array.from({ length: 5 }, (_, j) => [
    y + ((top - y) * j) / 5,
    mixColor(color, next, (j + 0.5) / 5),
  ]);
});
bands.push(skyColors.at(-1));
const skySides = 72;
const skyPoint = (angle, y, radius) => [
  10 + Math.sin(angle) * radius,
  y,
  19 + Math.cos(angle) * radius,
];
const skyRing = (y) =>
  Array.from({ length: skySides }, (_, i) =>
    skyPoint((-i * tau) / skySides, y, 228),
  );
boundary(() => {
  unlit(() => {
    for (let i = 0; i + 1 < bands.length; i++) {
      const a = skyRing(bands[i][0]);
      const b = skyRing(bands[i + 1][0]);
      for (let j = 0; j < skySides; j++) {
        const k = (j + 1) % skySides;
        poly(bands[i][1], a[j], b[j], b[k], a[k]);
      }
    }
    poly(0x202c52, ...skyRing(197.5).reverse());
  });
  poly(0x887b79, ...skyRing(0));
});
background(() => {
  // Each layer follows the azimuth of the same cylinder, across every heading.
  for (let i = 0; i < 20; i++) {
    const azimuth = (i * tau) / 20 + 0.048 * Math.sin(i * 7.1);
    const y = 94.5 + ((i * 23) % 74);
    const radius = 164 + (i % 4) * 2.3;
    const width = 0.16 + ((i * 17) % 11) * 0.019;
    const height = 6.4 + (i % 5) * 1.42;
    const color = [0xb5849b, 0x9e799e, 0xb98ca2, 0x8480a6, 0x7074a0][i % 5];
    const rim = Array.from({ length: 19 }, (_, j) => {
      const t = j / 18;
      const a = azimuth + (2 * t - 1) * width;
      const envelope = j === 18 ? 0 : Math.sin(Math.PI * t);
      const base = y + (t - 0.5) * height * 0.13;
      const low = base - envelope * height * 0.14;
      const high =
        base + envelope * height * (0.81 + 0.14 * Math.sin(j * 0.63 + i));
      return [
        skyPoint(a, low, radius),
        skyPoint(a, low + (high - low) * 0.35, radius),
        skyPoint(a, high, radius),
      ];
    });
    for (let j = 1; j < rim.length; j++) {
      const [a, b, c] = rim[j - 1];
      const [d, e, f] = rim[j];
      poly(mixColor(color, 0xd9a0ad, 0.28), a, d, e, b);
      poly(color, b, e, f, c);
    }
  }
  for (let i = 0; i < 151; i++) {
    const a = i * 2.399963;
    const y = 69.5 + ((i * 71) % 119);
    const r = i % 9 === 0 ? 0.49 : 0.24 + (i % 4) * 0.042;
    const distance = 195 + (i % 7) * 0.075;
    poly(
      i % 4 === 0 ? 0xe6c8c4 : 0xbfc4db,
      skyPoint(a - r / distance, y, distance),
      skyPoint(a, y - r, distance),
      skyPoint(a + r / distance, y, distance),
      skyPoint(a, y + r, distance),
    );
  }
  for (const { points, shadow, light } of mountains)
    points.forEach(([footA, slopeA, topA], i) => {
      const [footB, slopeB, topB] = points[(i + 1) % facets];
      const tint = Math.max(
        0.06,
        Math.min(0.94, 0.5 + (topA[1] - topB[1]) / 43),
      );
      const foothill = mixColor(shadow, 0x8b8186, 0.34 + tint * 0.46);
      poly(foothill, footA, footB, slopeB, slopeA);
      poly(mixColor(shadow, light, tint), slopeA, slopeB, topB, topA);
    });
  for (const [r, z, c] of [
    [9, 166, 0x8495b0],
    [6, 165.9, 0xaeb9c5],
    [4.4, 165.8, 0xf4dfbe],
  ])
    disk(moon[0], moon[1], z, r, c, 36);
});

console.log(
  save(
    process.argv[2] ?? new URL("../../docs/worlds/ARYAN.TXT", import.meta.url),
    520,
  ),
);
