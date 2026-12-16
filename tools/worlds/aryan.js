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
  const ring = ([y, radius]) =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i * tau) / sides + Math.PI / 4;
      const r = radius * (flutes && i % 2 ? 0.9 : 1);
      return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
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

// The western retaining wall and the two mirrored flights, 63 plus 48 treads.
block(81, -12, 107, 261, 12, 214, stone, shade, 0xb2a5a0);
block(0, -14, 90, 600, 2, 570, 0x706373, 0x635c71, 0x807681);
block(0, -12.01, -16, 65, 0.07, 27, basalt, shade, 0x979092);
for (const s of [-1, 1]) {
  for (let i = 0; i < 63; i++) {
    const x = s * (5.6 + (i + 0.5) * 0.38),
      y = -12 + (i + 1) * 0.112;
    block(
      x,
      -12,
      -12,
      0.38,
      y + 12,
      6.7,
      stone,
      shade,
      i % 5 === 0 ? ivory : stone,
    );
  }
  block(s * 33.25, -12, -8.63, 7.32, 7.056, 13.44, stone, shade, stone);
  for (let i = 0; i < 48; i++) {
    const x = s * (29.54 - (i + 0.5) * 0.38),
      y = -4.944 + (i + 1) * 0.103;
    block(
      x,
      -12,
      -2.02,
      0.38,
      y + 12,
      6.69,
      stone,
      shade,
      i % 5 === 0 ? ivory : stone,
    );
  }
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
  const coat = [basalt, shade, stone, ivory];
  block(x, y - 0.24, z, 1.55 * size, 0.57, 2 * size, shade, basalt, stone);
  for (const s of [-1, 1]) {
    oval(
      x,
      y + 0.42 * size,
      z + s * 0.52 * size,
      0.62 * size,
      0.43 * size,
      0.71 * size,
      coat,
    );
    oval(
      x,
      y + 0.64 * size,
      z + s * 1.03 * size,
      0.375 * size,
      0.46 * size,
      0.35 * size,
      coat,
    );
    oval(
      x,
      y + 0.47 * size,
      z + s * 1.28 * size,
      0.235 * size,
      0.16 * size,
      0.19 * size,
      coat,
      8,
      4,
    );
    if (lion)
      oval(
        x,
        y + 0.62 * size,
        z + s * 0.91 * size,
        0.44 * size,
        0.41 * size,
        0.31 * size,
        [basalt, shade, stone],
      );
    else
      for (const k of [-1, 1]) {
        oval(
          x + k * 0.25 * size,
          y + 0.99 * size,
          z + s * 1.02 * size,
          0.11 * size,
          0.32 * size,
          0.12 * size,
          [basalt, ochre, ivory],
          7,
          4,
        );
      }
  }
}

function column(x, z, y, h, lion = false, portico = false) {
  if (!portico) {
    block(x, y, z, 2.8, 0.32, 2.8, basalt, shade, stone);
    block(x, y + 0.32, z, 2.48, 0.23, 2.48, stone, shade, stone);
  }
  const r = h * 0.049;
  turning(
    x,
    z,
    [
      [y + 0.015, r * 1.53],
      [y + 0.72, r * 1.68],
      [y + 1.48, r * 1.37],
      [y + 1.72, r * 1.24],
    ],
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

// Guardian figures on the Gate's western jambs. Winged forms face east.
function guardian(x, z, winged = false) {
  const color = [basalt, shade, stone, warm];
  block(x, 0.05, z, 3.55, 0.51, 5.7, shade, basalt);
  oval(x, 3.32, z + 0.55, 1.45, 1.48, 2.41, color, 12, 7);
  for (const dx of [-0.86, 0.86])
    for (const dz of [-0.92, 1.58]) {
      block(x + dx, 0.51, z + dz, 0.68, 2.7, 0.78, stone, shade);
      block(x + dx, 0.49, z + dz - 0.12, 0.83, 0.22, 1.08, shade, basalt);
    }
  oval(x, 4.45, z - 1.27, 0.92, 1.06, 0.8, color, 12, 7);
  oval(x, 4.1, z - 1.91, 0.64, 0.43, 0.48, color, 12, 6);
  oval(x, 5.39, z - 1.27, 0.7, 0.42, 0.63, [shade, ochre, ivory], 10, 5);
  for (const s of [-1, 1]) {
    oval(x + s * 0.55, 5.4, z - 1.14, 0.17, 0.66, 0.21, color, 8, 5);
    oval(x + s * 0.48, 4.71, z - 1.92, 0.17, 0.105, 0.1, [basalt, ivory], 8, 4);
    if (winged)
      for (let j = 0; j < 8; j++)
        oval(
          x + s * (1.17 + j * 0.033),
          3.75 + j * 0.23,
          z + 0.46 + j * 0.18,
          0.2,
          0.32,
          1.32 - j * 0.065,
          color,
          8,
          4,
        );
  }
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
    guardian(x + (x < 0 ? -1 : 1) * 1.1, z - 1.88, z > gateZ);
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

function relief(x, y, z, direction, color) {
  local(x, z, direction, () => {
    const figure = [shade, color, stone, ivory];
    oval(0, y + 1.3, 0, 0.24, 0.34, 0.11, figure, 8, 5);
    oval(0.11, y + 1.74, -0.017, 0.138, 0.2, 0.098, figure, 8, 5);
    oval(0.07, y + 1.86, 0.008, 0.14, 0.12, 0.1, [basalt, bronze, stone], 8, 4);
    oval(
      0.18,
      y + 1.68,
      -0.051,
      0.12,
      0.09,
      0.08,
      [shade, bronze, stone],
      8,
      4,
    );
    block(-0.045, y + 0.35, 0.02, 0.38, 0.84, 0.11, color, shade, stone);
    for (const dx of [-0.12, 0.095]) {
      block(dx, y + 0.16, -0.014, 0.11, 0.36, 0.095, color, shade);
      block(dx + 0.064, y + 0.1, -0.047, 0.18, 0.119, 0.13, shade, basalt);
    }
    oval(0.235, y + 1.24, -0.053, 0.19, 0.085, 0.07, figure, 8, 4);
    oval(
      0.397,
      y + 1.42,
      -0.048,
      0.094,
      0.17,
      0.084,
      [bronze, ochre, ivory],
      7,
      4,
    );
  });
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
      for (let i = 0; i < 11; i++) {
        const x = s * (8.6 + (i + 0.5) * 2.98);
        const height = (s === 1 ? i + 1 : 11 - i) * 0.098;
        const base = 0.014 + i * 0.0003;
        block(
          x,
          base,
          -47.8,
          2.99,
          height + 0.016 - base,
          3.58,
          stone,
          shade,
          ivory,
        );
      }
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
            side === 1 ? 0.04 : -0.04,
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
