import { createModel, tau } from "../model.js";

const { background, box, disk, local, paving, poly, save } = createModel();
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

function block(x, y, z, w, h, d, front = stone, side = shade, top = warm) {
  box(x, y, z, w, h, d, front, side, top);
}

// A closed horizontal stack. Alternating radii cut the flutes into the stone.
function turning(x, z, levels, sides, colors, flutes = false) {
  const ring = ([y, radius, square = false]) =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i * tau) / sides + Math.PI / 4;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const r = square
        ? radius / Math.max(Math.abs(c), Math.abs(s))
        : radius * (flutes && i % 2 ? 0.9 : 1);
      return [x + c * r, y, z + s * r];
    });
  const rings = levels.map(ring);
  for (let j = 1; j < rings.length; j++) {
    const a = rings[j - 1],
      b = rings[j];
    for (let i = 0; i < sides; i++) {
      const k = (i + 1) % sides;
      poly(
        levels[j][3] ?? colors[Math.floor((i * colors.length) / sides)],
        a[i],
        a[k],
        b[k],
        b[i],
      );
    }
  }
  if (levels[0][2]) {
    for (let i = 0; i < sides; i++)
      poly(
        colors[0],
        [x, levels[0][0], z],
        rings[0][(i + 1) % sides],
        rings[0][i],
      );
  } else {
    poly(colors[0], ...rings[0].toReversed());
  }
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

// One closed flight, with the risers sharing their edges with both side walls.
function stairFlight(x, z, width, run, base, heights, treadColor) {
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
  for (const edge of [near, far]) {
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

// The western retaining wall and the two mirrored flights, 63 plus 48 treads.
block(81, -12, 107, 261, 12, 214, stone, shade, 0xb2a5a0);
block(0, -14, 90, 600, 2, 570, 0x706373, 0x635c71, 0x807681);
block(0, -12.01, -16, 65, 0.07, 27, basalt, shade, 0x979092);
for (const s of [-1, 1]) {
  const firstFlight = Array.from(
    { length: 63 },
    (_, i) => -12 + (i + 1) * 0.112,
  );
  const secondFlight = Array.from(
    { length: 48 },
    (_, i) => -4.944 + (i + 1) * 0.103,
  );
  stairFlight(
    s === 1 ? 5.6 : -29.54,
    -12,
    6.7,
    0.38,
    -12,
    s === 1 ? firstFlight : firstFlight.toReversed(),
    (i) => ((s === 1 ? i : 62 - i) % 5 === 0 ? ivory : stone),
  );
  block(s * 33.25, -12, -8.63, 7.32, 7.056, 13.44, stone, shade, stone);
  stairFlight(
    s === 1 ? 11.3 : -29.54,
    -2.02,
    6.69,
    0.38,
    -12,
    s === 1 ? secondFlight.toReversed() : secondFlight,
    (i) => ((s === 1 ? 47 - i : i) % 5 === 0 ? ivory : stone),
  );
  block(s * 5.64, -12, -2.02, 11.38, 12.005, 6.8, stone, shade, stone);
}
for (let i = -8; i <= 20; i++) {
  const x = i * 6.95;
  if (Math.abs(x) < 37) continue;
  block(x, -12, 0.006, 6.76, 12.07, 1.1, stone, shade, stone);
  for (let j = 0; j < 3; j++)
    block(
      x,
      0.025 + j * 0.31,
      0.1,
      2.8 - j * 0.68,
      0.31,
      0.91,
      shade,
      basalt,
      stone,
    );
}

// Glazed bands use raised rosettes instead of textures.
function frieze(x, y, z, w, base = indigo) {
  block(x, y, z, w, 1.16, 0.33, base, basalt);
  block(x, y + 0.075, z - 0.14, w - 0.06, 0.12, 0.1, ochre, bronze);
  block(x, y + 0.92, z - 0.14, w - 0.06, 0.13, 0.1, ochre, bronze);
  const count = Math.floor(w / 1.25);
  for (let i = 0; i < count; i++) {
    const u = x + (i - (count - 1) / 2) * 1.25;
    local(u, z - 0.2, 0, () => {
      background(() => {
        disk(0, y + 0.55, -0.014, 0.32, ochre, 12);
        disk(0, y + 0.55, -0.025, 0.24, teal, 12);
        for (let j = 0; j < 8; j++) {
          const a = (j * tau) / 8;
          disk(
            0.13 * Math.cos(a),
            y + 0.55 + 0.13 * Math.sin(a),
            -0.033,
            0.065,
            ivory,
            6,
          );
        }
        disk(0, y + 0.55, -0.043, 0.073, red, 8);
      });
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
  const foot = portico
    ? [[y + 0.015, r * 1.53]]
    : [
        [y, 1.4, true],
        [y + 0.32, 1.4, true, basalt],
        [y + 0.32, 1.24, true, stone],
        [y + 0.55, 1.24, true, shade],
        [y + 0.55, Math.min(r * 1.64, 1.23), false, stone],
      ];
  turning(
    x,
    z,
    [...foot, [y + 0.72, r * 1.68], [y + 1.48, r * 1.37], [y + 1.72, r * 1.24]],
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

// Carve the feet and horns out of the same surface as the body.
function guardian(x, z, winged) {
  const face = 0xb5a595;
  const mane = 0x686875;
  const body = [
    [0.72, 1.03, 2.48, 4.61],
    [1.3, 1.2, 2.48, 4.57],
    [1.88, 1.12, 2.59, 4.28],
    [2.33, 0.98, 2.42, 4.18],
    [2.85, 0.84, 2.43, 4.06],
    [3.11, 0.55, 2.71, 3.85],
  ];
  const head = winged
    ? [
        [-1.44, 0.65, 3.53, 5.86],
        [-1.18, 0.74, 3.44, 5.98],
        [-0.68, 0.73, 3.28, 5.74],
        [-0.14, 0.82, 2.79, 4.96],
      ]
    : [
        [-1.57, 0.39, 3.42, 3.98],
        [-1.44, 0.5, 3.32, 4.16],
        [-1.1, 0.5, 3.48, 4.6],
        [-0.71, 0.63, 3.56, 5.07],
        [-0.32, 0.69, 3.27, 5.11],
        [0.08, 0.83, 2.74, 4.88],
      ];
  const rings = [...head, ...body].map(([depth, width, low, top]) => {
    const height = top - low;
    const wing = winged && depth >= 0.72;
    const shoulder = low + height * 0.69 + (wing ? 0.35 : 0);
    return [
      [0, low],
      [width * 0.71, low],
      [width, low + height * 0.38],
      [width * (wing ? 1.12 : 0.82), shoulder],
      [width * 0.52, top],
      [-width * 0.52, top],
      [-width * (wing ? 1.12 : 0.82), shoulder],
      [-width, low + height * 0.38],
      [-width * 0.71, low],
    ].map(([u, y]) => [u, y, depth]);
  });

  function extrude(from, to, color) {
    for (let i = 0; i < from.length; i++) {
      const j = (i + 1) % from.length;
      poly(color, from[i], from[j], to[j], to[i]);
    }
  }

  function leg(heel, hind) {
    // Each quarter of the belly narrows down to a hoof.
    const middleZ = heel.reduce((sum, p) => sum + p[2], 0) / heel.length;
    const sign = Math.sign(heel.find((p) => p[0] !== 0)[0]);
    const centerX = sign * (hind ? 0.59 : 0.67);
    const ankle = heel.map(([u, , d]) => [
      centerX + (u === 0 ? -sign : sign) * 0.19,
      0.51,
      middleZ + Math.sign(d - middleZ) * 0.23 + (hind ? -0.12 : -0.25),
    ]);
    const soles = ankle.map(([u, , d]) => [
      centerX + (u - centerX) * 1.24,
      0.002,
      d + (d < middleZ - (hind ? 0.12 : 0.25) ? -0.13 : 0.03),
    ]);
    extrude(heel, ankle, shade);
    extrude(ankle, soles, mane);
    poly(basalt, ...soles);
  }

  function horn(root, sign) {
    const neck = root.map(([u, y, d]) => [
      sign * 0.86 + (u - sign * 0.47) * 0.4,
      5.32 + (y - 4.8) * 0.4,
      -0.58 + (d + 0.5) * 0.4,
    ]);
    const tip = [sign * 1.1, 5.73, -0.83];
    extrude(root, neck, warm);
    for (let i = 0; i < neck.length; i++)
      poly(ivory, neck[i], neck[(i + 1) % neck.length], tip);
  }

  function carving(base, detail, a, b, c, width, height) {
    // Inlay a colored triangle in the surface without adding another layer.
    const point = (u, v) =>
      a.map((n, k) => n + u * (b[k] - n) + v * (c[k] - n));
    const p = point(0.17, 0.25);
    const q = point(0.17 + width, 0.25);
    const r = point(0.17, 0.25 + height);
    poly(base, a, b, q, p);
    poly(base, b, c, r, q);
    poly(base, c, a, p, r);
    poly(detail, p, q, r);
  }

  local(x, z, winged ? Math.PI : 0, () => {
    const first = rings[0];
    if (winged) {
      // Brow, nose and beard shape the front of the human face.
      let center = first[0];
      const rows = [
        [8, 1, 0, mane],
        [7, 2, -0.1, mane],
        [6, 3, -0.26, face],
        [5, 4, -0.045, ochre],
      ];
      let left = center;
      let right = center;
      for (const [l, r, depth, color] of rows) {
        const next = [0, first[l][1], first[l][2] + depth];
        if (l === 6) {
          poly(color, left, center, next);
          carving(color, basalt, left, next, first[l], 0.26, 0.16);
          carving(color, basalt, center, right, first[r], 0.26, 0.16);
          poly(color, center, first[r], next);
        } else {
          poly(color, left, center, next, first[l]);
          poly(color, center, right, first[r], next);
        }
        left = first[l];
        right = first[r];
        center = next;
      }
      poly(ochre, left, center, right);
    } else {
      const center = [0, (first[0][1] + first[4][1]) / 2, first[0][2] - 0.06];
      for (let j = 0; j < first.length; j++) {
        const color =
          j === 1 || j === 7 ? basalt : j >= 3 && j <= 5 ? face : shade;
        poly(color, center, first[j], first[(j + 1) % first.length]);
      }
    }

    for (let i = 1; i < rings.length; i++) {
      const a = rings[i - 1];
      const b = rings[i];
      for (let j = 0; j < a.length; j++) {
        const k = (j + 1) % a.length;
        const panel = [a[j], b[j], b[k], a[k]];
        if (
          (j === 0 || j === 8) &&
          (i === head.length + 1 || i === head.length + 4)
        ) {
          leg(panel, i > head.length + 1);
        } else if (!winged && i === 4 && (j === 3 || j === 5)) {
          horn(panel, j === 3 ? 1 : -1);
        } else {
          const feathers = winged && i >= head.length && (j === 2 || j === 6);
          const brow = !winged && i === 3 && (j === 2 || j === 6);
          const color = feathers
            ? [ochre, warm, shade, stone, warm, shade][i - head.length]
            : brow
              ? mane
              : j >= 3 && j <= 5
                ? face
                : shade;
          if (feathers || brow) {
            const [p, q, r, t] = panel;
            carving(color, feathers ? ivory : basalt, p, q, r, 0.51, 0.19);
            poly(color, p, r, t);
          } else {
            poly(color, ...panel);
          }
        }
      }
    }
    const last = rings.at(-1);
    const rump = [0, (last[0][1] + last[4][1]) / 2, last[0][2]];
    for (let j = 0; j < last.length; j++)
      poly(shade, rump, last[(j + 1) % last.length], last[j]);
  });
}

const gateZ = 18.6,
  gateSize = 24.74;

// A terrace-height overlook above the western stair flights.
block(-39.6, -12, 2.2, 19.1, 12.025, 7.35, stone, basalt, stone);
block(-39.6, 0.041, -0.99, 19.05, 0.79, 0.61, stone, shade);
for (let i = 0; i < 7; i++) {
  const x = -47.9 + i * 2.74;
  for (let j = 0; j < 3; j++)
    block(
      x,
      0.85 + j * 0.19,
      -1,
      1.37 - j * 0.32,
      0.19,
      0.62 - j * 0.105,
      stone,
      shade,
      ivory,
    );
}
background(() => {
  local(-30, -190, Math.PI, () => {
    const ridges = [
      [0x98859c, 4, [20, 26, 34, 21, 29, 39, 31, 23, 33, 27, 17]],
      [0x877a92, -3, [11, 20, 17, 27, 18, 16, 26, 27, 15, 21, 15]],
    ];
    for (const [color, z, heights] of ridges)
      for (let i = 0; i < heights.length - 1; i++) {
        const x = -210 + i * 42;
        poly(
          color,
          [x, -11.97, z],
          [x + 42, -11.97, z],
          [x + 42, heights[i + 1], z],
          [x, heights[i], z],
        );
      }
  });
  for (let i = 0; i < 7; i++)
    paving(-47.4 + i * 2.66, 2.51, 0.059, 6.49, 0.042, 0x908992);
  // Low roofs in the plain, viewed from the western edge of the terrace.
  for (let row = 0; row < 3; row++)
    local(-34, -93 - row * 47, Math.PI, () => {
      for (let i = 0; i < 19; i++) {
        const x = (i - 9) * 13.6 + ((i * 11 + row * 17) % 9) - 4;
        const w = 5 + ((i * 7 + row) % 11),
          h = 1.5 + ((i * 13 + row * 3) % 7) * 0.52;
        const z = (i % 4) * 0.23;
        const wall = [0xa18993, 0xa08b9a, 0x9a879b][row];
        poly(
          wall,
          [x - w / 2, -11.92, z],
          [x + w / 2, -11.92, z],
          [x + w / 2, -11.92 + h, z],
          [x - w / 2, -11.92 + h, z],
        );
        poly(
          0xb09aa2,
          [x - w * 0.55, -11.92 + h, z - 0.02],
          [x + w * 0.55, -11.92 + h, z - 0.02],
          [x + w * 0.51, -11.63 + h, z - 0.02],
          [x - w * 0.52, -11.63 + h, z - 0.02],
        );
        if (i % 3 === 0)
          poly(
            0x756a83,
            [x - 0.52, -11.9, z - 0.04],
            [x + 0.52, -11.9, z - 0.04],
            [x + 0.52, -10.39, z - 0.04],
            [x - 0.52, -10.39, z - 0.04],
          );
      }
    });
  for (let i = 0; i < 12; i++) {
    const x = -162 + i * 24,
      z = -68 - (i % 4) * 45;
    paving(x, z, 17.6, 26, -11.93, [0x8c7f89, 0x968482, 0x897e8b][i % 3]);
  }
});
block(-11.75, 0, gateZ, 1.24, 14.45, gateSize, stone, plaster);
for (const x of [-8.35, 8.35]) {
  block(x, 0, gateZ - gateSize / 2, 8.05, 14.42, 1.86, stone, plaster);
  block(x, 0, gateZ + gateSize / 2, 8.05, 14.42, 1.86, stone, plaster);
}
for (const z of [gateZ - gateSize / 2, gateZ + gateSize / 2]) {
  block(0, 10.88, z, 9.2, 3.3, 1.92, stone, shade);
  frieze(0, 13.08, z - 1, 23.9);
  for (const x of [-4.67, 4.67]) {
    block(x, 0.1, z - 1.17, 0.78, 10.72, 0.66, ivory, shade);
    const eastern = z > gateZ;
    guardian(x + Math.sign(x) * 1.22, z + (eastern ? 4.13 : -4.13), eastern);
  }
}
for (const delta of [-7.32, 7.32])
  block(11.72, 0, gateZ + delta, 1.31, 14.4, 9.95, stone, plaster);
block(11.7, 10.91, gateZ, 1.37, 3.5, 5.48, stone, shade);
for (const x of [-5.45, 5.45])
  for (const z of [13.35, 23.85]) column(x, z, 0, 12.9);
block(0, 14.48, gateZ, 25.23, 0.91, 25.61, stone, shade);
block(0, 14.18, gateZ, 23.26, 0.35, 23.12, cedar, cedar);
for (const z of [9.9, 13.5, 17.1, 20.7, 24.3, 27.9])
  block(0, 13.99, z, 22.9, 0.19, 0.27, bronze, cedar);
for (const x of [-9.48, -6.69, 6.69, 9.48]) {
  block(x, 8.88, 5.19, 1.63, 3.49, 0.26, indigo, basalt);
  block(x, 8.98, 5.013, 1.44, 0.13, 0.17, ochre, bronze);
  block(x, 12.11, 5.012, 1.42, 0.13, 0.17, ochre, bronze);
  for (let j = 0; j < 3; j++)
    background(() =>
      disk(x, 9.72 + j * 0.85, 4.968, 0.34, j % 2 ? ochre : teal, 12),
    );
}

// The Apadana follows the Gate to the south, with the north porch in alignment.
const hallFloor = 1.1;
const hallColumnHeight = 19.5;
const hallX = 84,
  hallZ = 43;
const columnGrid = [-24, -14.4, -4.8, 4.8, 14.4, 24];

function hallWall(z, width, openings) {
  const height = 19.47;
  const depth = 5.32;
  const edge = width / 2;

  function pier(left, right) {
    block(
      (left + right) / 2,
      hallFloor,
      z,
      right - left,
      height,
      depth,
      plaster,
      shade,
    );
  }

  let start = -edge;
  for (const [center, openingWidth, openingHeight] of openings) {
    const left = center - openingWidth / 2,
      right = center + openingWidth / 2;
    pier(start, left);
    block(
      center,
      hallFloor + openingHeight + 0.011,
      z,
      openingWidth,
      height - openingHeight,
      depth,
      plaster,
      shade,
    );
    start = right;
  }
  pier(start, edge);
}

// A bas-relief is one shallow carving with a flat back against the parapet.
function relief(x, y, z, color) {
  const profile = [
    [0.09, -0.19, 0.24, 0.08, basalt],
    [0.23, -0.17, 0.16, 0.09, shade],
    [0.35, -0.14, 0.12, 0.075, color],
    [0.53, -0.22, 0.17, 0.092, color],
    [1.08, -0.19, 0.19, 0.11, color],
    [1.2, -0.22, 0.4, 0.13, color],
    [1.32, -0.21, 0.5, 0.165, stone],
    [1.48, -0.14, 0.47, 0.125, color],
    [1.55, -0.02, 0.19, 0.115, shade],
    [1.66, -0.025, 0.29, 0.14, shade],
    [1.78, -0.025, 0.25, 0.14, stone],
    [1.88, -0.06, 0.22, 0.121, bronze],
    [1.97, 0.015, 0.17, 0.075, basalt],
  ];
  const rings = profile.map(([height, left, right, depth]) => {
    const bevel = (right - left) * 0.21;
    return [
      [left, -depth * 0.52],
      [left + bevel, -depth],
      [right - bevel, -depth * 0.82],
      [right, -depth * 0.45],
      [right, 0],
      [left, 0],
    ].map(([dx, dz]) => [x + dx, y + height, z + dz]);
  });
  poly(shade, ...rings[0].toReversed());
  poly(stone, ...rings.at(-1));
  for (let i = 1; i < rings.length; i++) {
    const a = rings[i - 1];
    const b = rings[i];
    const color = profile[i][4];
    const colors = [shade, color, stone, shade, shade, shade];
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length;
      poly(colors[j], a[j], a[k], b[k], b[j]);
    }
  }
}

function brazier(x, y, z) {
  // Pools of warm light on the flagstones.
  background(() => {
    for (const [radius, height, color] of [
      [2.96, 0.006, 0x9a8f85],
      [2.23, 0.01, 0xb59d82],
      [1.48, 0.014, 0xc3a483],
    ]) {
      const ring = Array.from({ length: 14 }, (_, i) => {
        const a = (i * tau) / 14;
        return [x + radius * Math.cos(a), y + height, z + radius * Math.sin(a)];
      });
      poly(color, ...ring);
    }
  });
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
  for (const [dx, dz, h, c] of [
    [-0.19, 0.13, 0.51, red],
    [0.14, -0.1, 0.66, 0xffb966],
    [0.02, 0.01, 0.81, 0xffde9b],
  ])
    oval(
      x + dx,
      y + 1.36 + h * 0.2,
      z + dz,
      0.13,
      h * 0.53,
      0.15,
      [0xd47c50, c, 0xffe6ad],
      7,
      4,
    );
}

local(hallX, hallZ, -Math.PI / 2, () => {
  block(0, 0.006, 0, 93, 1.074, 92, stone, basalt, 0x929596);
  for (const x of columnGrid)
    for (const z of columnGrid) column(x, z, hallFloor, hallColumnHeight);
  for (const a of [0, -Math.PI / 2, Math.PI / 2]) {
    local(0, 0, a, () => {
      for (const x of columnGrid)
        for (const z of [-43, -35.8])
          column(x, z, hallFloor, hallColumnHeight, a === -Math.PI / 2, true);
      frieze(0, hallFloor + 18.77, -45.8, 60.3, indigo);
    });
  }
  hallWall(-29.85, 59.96, [
    [-14.4, 5.65, 14.9],
    [14.4, 5.65, 14.9],
  ]);
  for (const s of [-1, 1])
    local(0, 0, (s * Math.PI) / 2, () => {
      hallWall(-29.85, 49.25, [[0, 5.4, 14.9]]);
    });
  hallWall(29.85, 59.96, [
    [-13.95, 3.8, 8.8],
    [13.95, 3.8, 8.8],
  ]);
  for (const x of [-32.4, 32.4])
    for (const z of [-30.2, 30.2]) {
      block(x, hallFloor, z, 10.5, 22.5, 10.3, plaster, shade);
      block(x, 23.65, z, 10.8, 0.59, 10.62, basalt, shade);
      local(x, z - 5.25, 0, () => frieze(0, 20.63, 0, 10.43, indigo));
    }
  for (const [cx, cz, w, d] of [
    [0, 0, 62.9, 63.1],
    [0, -39.55, 60.2, 16],
    [39.63, 0, 16.2, 60.2],
    [-39.63, 0, 16.2, 60.2],
  ]) {
    block(cx, 20.81, cz, w, 1.06, d, plaster, shade);
    block(cx, 20.5, cz, w - 0.35, 0.29, d - 0.31, cedar, cedar);
  }
  for (const z of columnGrid) block(0, 19.9, z, 59.1, 0.56, 0.42, cedar, cedar);
  for (const x of [-18, -9, 0, 9, 18])
    block(x, 20.17, 0, 0.33, 0.33, 59.1, cedar, cedar);
  for (const s of [-1, 1])
    local(0, 0, s === 1 ? 0 : -Math.PI / 2, () => {
      stairFlight(
        s === 1 ? 8.595 : -41.385,
        -47.8,
        3.58,
        2.98,
        0.014,
        Array.from({ length: 11 }, (_, i) => (i + 1) * 0.098 + 0.016),
        () => ivory,
      );
      block(0, 0.014, -46.94, 16, 1.066, 2.12, stone, basalt);
      // The procession is carved into the outboard parapets.
      for (const side of [-1, 1]) {
        block(
          side * 23.45,
          0.021,
          -49.67,
          30.45,
          2.31,
          0.48,
          stone,
          shade,
          ivory,
        );
        block(side * 23.45, 2.33, -49.67, 30.55, 0.13, 0.57, ivory, shade);
        for (let i = 0; i < 13; i++)
          relief(
            side * (9.1 + i * 2.4),
            0.14,
            -49.93,
            [stone, 0xc7ae96, 0x95a8a1, 0xb78b84][i % 4],
          );
      }
    });
  for (const x of [-19.35, 19.35])
    for (const z of [-18.25, 1.19, 19.12]) brazier(x, hallFloor, z);
  for (const x of [-22, 22]) brazier(x, hallFloor, -39);
  background(() => {
    paving(0, 1.11, 6.56, 49.31, hallFloor + 0.008, 0x7b5566);
    for (const s of [-1, 1]) {
      paving(s * 2.97, 1.11, 0.18, 48.8, hallFloor + 0.012, ochre);
      paving(s * 2.67, 1.11, 0.082, 48.98, hallFloor + 0.013, 0xbb8b79);
    }
    for (let i = 0; i < 12; i++) {
      const z = -20.1 + i * 3.82,
        y = hallFloor + 0.016;
      poly(
        0xc99880,
        [0, y, z - 0.64],
        [0.83, y, z],
        [0, y, z + 0.64],
        [-0.83, y, z],
      );
      poly(
        indigo,
        [0, y + 0.003, z - 0.36],
        [0.43, y + 0.003, z],
        [0, y + 0.003, z + 0.36],
        [-0.43, y + 0.003, z],
      );
    }
  });
  for (const x of [-12.77, 12.77]) {
    block(x, hallFloor, -27.02, 1.25, 0.35, 1.82, shade, basalt);
    block(x, 1.47, -27.02, 0.24, 7.5, 1.38, ochre, bronze);
  }
});

// Joints in the terrace slabs and warm silhouettes cast by the western jambs.
background(() => {
  for (let z = 1.8; z < 39; z += 2.98)
    for (let i = -7; i <= 7; i++) {
      const x = i * 3.42 + (Math.floor(z / 2.98) % 2) * 1.71;
      paving(x, z, 3.36, 0.055, 0.01, 0x98909a);
      paving(x - 1.67, z + 1.46, 0.055, 2.92, 0.01, 0xa39aa0);
    }
  for (const s of [-1, 1]) {
    const x = s * 6.35;
    poly(
      0x988895,
      [x - 1, 0.017, -4.95],
      [x + 1, 0.017, -4.95],
      [x + 3.6, 0.017, 4.75],
      [x + 1.9, 0.017, 4.75],
    );
  }
});

// Inward sky, with the eastern slopes of Kuh-e Rahmat behind the terrace.
const bands = [
  [-34, 0x9e7884],
  [1, 0xbb8791],
  [17, 0xca9e9d],
  [33, 0x9c8aaa],
  [57, 0x67739a],
  [94, 0x465b85],
  [135, 0x354974],
  [192, 0x2d3d64],
];
const skyRing = (y) => [
  [-238, y, -206],
  [371, y, -206],
  [371, y, 393],
  [-238, y, 393],
];
for (let i = 0; i + 1 < bands.length; i++) {
  const a = skyRing(bands[i][0]),
    b = skyRing(bands[i + 1][0]);
  for (let j = 0; j < 4; j++) {
    const k = (j + 1) % 4;
    poly(bands[i][1], a[j], b[j], b[k], a[k]);
  }
}
poly(0x2d3d64, ...skyRing(192).reverse());
poly(0x9e7884, ...skyRing(-34));
background(() => {
  for (const [x, z, y, w, h, c] of [
    [-125, 291, -14, 150, 58, 0x7780a0],
    [-38, 246, -14, 110, 69, 0x6a6989],
    [90, 245, -14, 120, 64, 0x6d6685],
    [199, 229, -14, 120, 72, 0x5e5b7c],
    [-87, 210, -14, 112, 43, 0x77708b],
    [52, 217, -14, 98, 48, 0x69627d],
    [165, 219, -14, 96, 54, 0x655d79],
    [256, 221, -14, 108, 59, 0x746783],
  ])
    poly(
      c,
      [x - w, y, z],
      [x + w, y, z],
      [x + w * 0.64, y + h * 0.58, z],
      [x + w * 0.19, y + h * 0.84, z],
      [x - w * 0.12, y + h, z],
      [x - w * 0.53, y + h * 0.76, z],
    );
  for (const [r, z, c] of [
    [10, 284, 0x8495b0],
    [6.75, 283.9, 0xaeb9c5],
    [4.9, 283.8, 0xf4dfbe],
  ])
    disk(-93, 95, z, r, c, 36);
  for (let i = 0; i < 67; i++) {
    const x = -175 + ((i * 119) % 470),
      y = 57 + ((i * 101) % 120);
    const z = 323 + i * 0.11,
      r = 0.17 + (i % 5) * 0.066;
    poly(
      i % 4 === 0 ? 0xe4c7b1 : 0xabb4c9,
      [x - r, y, z],
      [x, y - r, z],
      [x + r, y, z],
      [x, y + r, z],
    );
  }
});

console.log(
  save(
    process.argv[2] ?? new URL("../../docs/models/ARYAN.TXT", import.meta.url),
    555,
  ),
);
