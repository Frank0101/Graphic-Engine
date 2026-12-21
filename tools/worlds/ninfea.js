import { createWorld, tau } from "../model.js";

const { boundary, background, disk, doubleSided, local, poly, save } =
  createWorld("ninfea");
const segments = 64;
const poolZ = 18;
const waterY = -0.36;

function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const pick = (r, colors) => colors[Math.floor(r() * colors.length)];

function poolPoint(i, radius, y) {
  const a = (i / segments) * tau;
  const edge = 1 + 0.055 * Math.sin(3 * a) + 0.035 * Math.cos(5 * a);
  return [
    14.6 * Math.cos(a) * radius * edge,
    y,
    poolZ + 18 * Math.sin(a) * radius * edge,
  ];
}

const floor = [0x182f32, 0x203a37, 0x263d39, 0x2d4540, 0x354941, 0x30423d];

function lakeColor(i, radius) {
  const a = (i * tau) / segments;
  const light =
    0.5 +
    0.24 * Math.sin(a + 0.62) * radius +
    0.11 * Math.sin(a * 4 + 0.8) * radius;
  const r = Math.round(15 + light * 11),
    g = Math.round(64 + light * 23),
    b = Math.round(71 + light * 17);
  return (r << 16) | (g << 8) | b;
}

function ground() {
  const r = random(67);
  const contours = [
    [1, waterY],
    [1.04, -0.16],
    [1.13, -0.04],
    [1.28, 0],
    [1.53, 0.09],
    [1.9, 0.25],
    [2.5, 0.49],
    [3.18, 0.6],
    [4.1, 0.5],
  ];
  boundary(() => {
    for (let i = 0; i < segments; i++) {
      for (let j = 0; j + 1 < contours.length; j++) {
        const a = poolPoint(i, ...contours[j]);
        const b = poolPoint(i, ...contours[j + 1]);
        const c = poolPoint(i + 1, ...contours[j + 1]);
        const d = poolPoint(i + 1, ...contours[j]);
        poly(pick(r, floor), a, b, c);
        poly(pick(r, floor), a, c, d);
      }
    }

    // Connect the outer contour to all four sides of the forest.
    const edgePoint = (i) => {
      const a = (i * tau) / segments,
        x = Math.cos(a),
        z = Math.sin(a),
        r = 85 / Math.max(Math.abs(x), Math.abs(z));
      return [x * r, 0.5, poolZ + z * r];
    };
    for (let i = 0; i < segments; i++)
      poly(
        floor[i % floor.length],
        poolPoint(i, 4.1, 0.5),
        edgePoint(i),
        edgePoint(i + 1),
        poolPoint(i + 1, 4.1, 0.5),
      );
    const radii = [0.14, 0.35, 0.57, 0.76, 0.9, 1];
    for (let i = 0; i < segments; i++) {
      poly(
        lakeColor(i, 0.07),
        [0, waterY, poolZ],
        poolPoint(i, radii[0], waterY),
        poolPoint(i + 1, radii[0], waterY),
      );
      for (let j = 0; j + 1 < radii.length; j++) {
        poly(
          lakeColor(i, (radii[j] + radii[j + 1]) * 0.5),
          poolPoint(i, radii[j], waterY),
          poolPoint(i, radii[j + 1], waterY),
          poolPoint(i + 1, radii[j + 1], waterY),
          poolPoint(i + 1, radii[j], waterY),
        );
      }
    }
  });
}

// Ellipsoids are closed. Flat colors give the forms a carved appearance.
function oval([x, y, z], [rx, ry, rz], colors, sides = 9, rows = 5, phase = 0) {
  const at = (i, j) => {
    const a = (i / sides) * tau + phase;
    const h = (j / rows - 0.5) * Math.PI;
    return [
      x + rx * Math.sin(a) * Math.cos(h),
      y + ry * Math.sin(h),
      z + rz * Math.cos(a) * Math.cos(h),
    ];
  };
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < sides; i++) {
      const a = at(i, j),
        b = at(i + 1, j),
        c = at(i + 1, j + 1),
        d = at(i, j + 1);
      const light = Math.max(
        0,
        Math.min(
          colors.length - 1,
          Math.floor(
            ((j / rows) * 0.69 +
              0.31 * (0.5 + 0.5 * Math.cos((i * tau) / sides + 1))) *
              colors.length,
          ),
        ),
      );
      const color = colors[light];
      if (j > 0) poly(color, a, c, b);
      if (j + 1 < rows) poly(color, a, d, c);
    }
}

function lily(x, z, radius, angle, bloom, hue) {
  const y = waterY + 0.041;
  const palettes = [
    [0x44704b, 0x628e53, 0x719d5d, 0x4d8157],
    [0x366950, 0x528665, 0x60976c, 0x4c805a],
    [0x506d44, 0x758e51, 0x829d58, 0x657d50],
  ];
  local(x, z, angle, () => {
    // Leave a wedge open at the stem, with a raised rim on the opposite side.
    const rim = (i) => {
      const a = 0.29 + (i * (tau - 0.58)) / 14;
      return [
        radius * Math.cos(a),
        y + 0.034 + 0.027 * Math.sin(a),
        radius * Math.sin(a) * 0.87,
      ];
    };
    const hub = [-0.1 * radius, y, 0];
    background(() => {
      for (let i = 0; i < 14; i++) {
        const a = rim(i),
          b = rim(i + 1);
        poly(palettes[hue][i % 4], hub, a, b);
        if (i % 2 === 0) {
          const tip = a.map((v, k) => hub[k] + 0.85 * (v - hub[k]));
          poly(
            0x94aa6b,
            [hub[0], y + 0.008, 0],
            [tip[0], tip[1] + 0.008, tip[2]],
            [tip[0] + 0.023 * Math.sin(i), tip[1] + 0.008, tip[2] - 0.025],
          );
        }
      }
    });
    if (!bloom) return;
    oval([0, y + 0.14, 0], [0.13, 0.19, 0.13], [0x69804d, 0xbfc476], 7, 4);
    doubleSided(() => {
      for (const [n, length, height, outer, inner] of [
        [9, 0.49, 0.25, 0xaba8d1, 0xf5dae3],
        [7, 0.34, 0.42, 0xe0c7e1, 0xffebdf],
      ])
        for (let i = 0; i < n; i++) {
          const a = ((i + 0.31) * tau) / n;
          const p = (d, h, w) => [
            Math.cos(a) * d - Math.sin(a) * w,
            y + h,
            Math.sin(a) * d + Math.cos(a) * w,
          ];
          const base = p(0.05, 0.12, 0),
            tip = p(length, height, 0),
            spine = p(length * 0.59, height * 0.68 + 0.04, 0);

          // The inner half covers the spine, so the outer one ends at the tip.
          poly(
            outer,
            base,
            p(length * 0.55, height * 0.61, -length * 0.28),
            tip,
          );
          poly(
            inner,
            base,
            spine,
            tip,
            p(length * 0.55, height * 0.61, length * 0.28),
          );
        }
    });
    oval(
      [0, y + 0.265, 0],
      [0.14, 0.08, 0.14],
      [0xa96647, 0xffca72, 0xffdf93],
      8,
      4,
    );
  });
}

const skin = [0x306447, 0x458356, 0x649c58, 0x83b865, 0xadd980];
const toes = [0x468554, 0x76ad62, 0x9dc975];

function frog(x, z, y, size, angle) {
  local(x, z, angle, () => {
    const part = (a, h, b, rx, ry, rz, palette, sides = 9, rows = 5) =>
      oval(
        [a * size, y + h * size, b * size],
        [rx * size, ry * size, rz * size],
        palette,
        sides,
        rows,
      );
    part(0, 0.36, 0.2, 0.455, 0.34, 0.57, skin, 13, 7);
    part(0, 0.46, -0.25, 0.52, 0.345, 0.43, skin, 12, 7);
    part(
      0,
      0.3,
      -0.415,
      0.369,
      0.169,
      0.274,
      [0x87a368, 0xbec983, 0xe5deaa],
      11,
      6,
    );
    background(() => {
      const at = (i, edge) => {
        const t = i / 5 - 1;
        const x = 0.281 * t,
          h = 0.385 + 0.102 * t * t;
        const z =
          -0.25 -
          0.43 * Math.sqrt(1 - (x / 0.52) ** 2 - ((h - 0.46) / 0.345) ** 2);
        return [
          x * size,
          y + (h + edge * (0.014 - 0.008 * Math.abs(t))) * size,
          (z - 0.019) * size,
        ];
      };
      for (let i = 0; i < 10; i++)
        poly(0x284735, at(i, -1), at(i + 1, -1), at(i + 1, 1), at(i, 1));
    });
    for (const s of [-1, 1]) {
      part(s * 0.45, 0.24, 0.32, 0.25, 0.25, 0.4, skin);
      part(s * 0.56, 0.095, 0.06, 0.15, 0.095, 0.33, toes);
      part(s * 0.35, 0.16, -0.405, 0.11, 0.15, 0.25, toes);
      for (let i = 0; i < 3; i++)
        part(
          s * (0.23 + i * 0.102),
          0.072,
          -0.62 + i * 0.032,
          0.039,
          0.052,
          0.143,
          toes,
          7,
          4,
        );
      part(s * 0.313, 0.734, -0.378, 0.213, 0.225, 0.23, skin, 10, 6);
      part(
        s * 0.327,
        0.755,
        -0.52,
        0.151,
        0.163,
        0.113,
        [0xb68b53, 0xe6b868, 0xffdfa0],
        10,
        6,
      );
      part(
        s * 0.312,
        0.757,
        -0.597,
        0.111,
        0.126,
        0.064,
        [0x182733, 0x253341],
        10,
        6,
      );
      part(
        s * 0.312 - 0.029,
        0.802,
        -0.651,
        0.034,
        0.037,
        0.019,
        [0xfff9e3],
        8,
        5,
      );
      part(
        s * 0.312 + 0.039,
        0.724,
        -0.653,
        0.015,
        0.017,
        0.013,
        [0xe0e8c5],
        7,
        4,
      );
      part(
        s * 0.341,
        0.459,
        -0.561,
        0.095,
        0.047,
        0.023,
        [0xd5a58a, 0xe7b99a],
        9,
        5,
      );
    }
  });
}

ground();
lily(-1.83, 2.15, 1.03, 0.66, false, 0);
frog(-1.83, 2.08, waterY + 0.09, 0.93, -0.14);
lily(1.74, 2.8, 1.26, 2.72, true, 1);
lily(3.56, 5.03, 0.91, 3.6, false, 2);
lily(-3.04, 5.7, 0.85, 1.96, true, 1);

// Leave out a cap that always ends inside another solid, which closes the tube.
function tube(rings, sides, colors, { start = true, end = true } = {}) {
  const at = ([x, y, z, r], i) => {
    const a = (i * tau) / sides;
    return [x + r * Math.cos(a), y, z + r * Math.sin(a)];
  };
  for (let j = 0; j + 1 < rings.length; j++)
    for (let i = 0; i < sides; i++) {
      const a = at(rings[j], i),
        b = at(rings[j], i + 1);
      const c = at(rings[j + 1], i + 1),
        d = at(rings[j + 1], i);
      const color = colors[(i + Math.floor(j / 2)) % colors.length];
      poly(color, a, b, c);
      poly(color, a, c, d);
    }
  const cap = (ring) => Array.from({ length: sides }, (_, i) => at(ring, i));
  if (start) poly(colors[0], ...cap(rings[0]).reverse());
  if (end) poly(colors.at(-1), ...cap(rings.at(-1)));
}

const bark = [
  0x332e39, 0x3c3945, 0x4b4551, 0x514b58, 0x3a4948, 0x2b373c, 0x293237,
  0x2e333d,
];
const canopy = [
  [0x142f36, 0x1b4243, 0x235451, 0x2b625d],
  [0x1d3341, 0x273d4b, 0x324d58, 0x3d6067],
  [0x223145, 0x2d3d55, 0x364a64, 0x495e72],
];

function willow(x, z, h, width, r, far = false) {
  const y = -0.27;
  const lean = (r() - 0.5) * h * 0.24;
  const twist = (r() - 0.5) * h * 0.27;
  const timber = far ? [0x263b50, 0x2a4057, 0x364b63, 0x394e65] : bark;
  tube(
    [
      [x, y, z, width * 1.61],
      [x, y + h * 0.095, z, width],
      [x + lean * 0.2, y + h * 0.39, z + twist * 0.19, width * 0.68],
      [x + lean * 0.55, y + h * 0.7, z + twist * 0.62, width * 0.41],
      [x + lean, y + h, z + twist, width * 0.14],
    ],
    far ? 7 : 8,
    timber,
    { start: !far },
  );
  const count = far ? 2 : 4;
  for (let i = 0; i < count; i++) {
    const a = (i * tau) / count + r() * 0.58,
      reach = h * (0.19 + r() * 0.12);
    const dx = Math.cos(a) * reach,
      dz = Math.sin(a) * reach;
    const cx = x + lean * 0.6 + dx,
      cz = z + twist * 0.6 + dz;
    const cy = y + h * (0.77 + r() * 0.2);
    tube(
      [
        [
          x + lean * 0.28 + Math.cos(a) * width * 0.17,
          y + h * (0.46 + i * 0.018),
          z + twist * 0.26 + Math.sin(a) * width * 0.17,
          width * 0.49,
        ],
        [(x + cx) / 2, y + h * 0.66, (z + cz) / 2, width * 0.3],
        [cx, cy, cz, width * 0.078],
      ],
      5,
      timber,
      { end: false },
    );
    const color = far ? canopy[2] : pick(r, canopy);
    oval(
      [cx, cy + 0.65, cz],
      [h * 0.24, h * 0.14, h * 0.23],
      color,
      far ? 7 : 9,
      far ? 3 : 4,
      r() * tau,
    );
    if (!far)
      oval(
        [cx + dx * 0.38, cy - 0.1, cz + dz * 0.32],
        [h * 0.145, h * 0.104, h * 0.13],
        color,
        7,
        4,
        r() * tau,
      );
  }
  if (!far)
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4 + r() * 0.5;
      const dx = Math.cos(a) * width,
        dz = Math.sin(a) * width;
      tube(
        [
          [x + dx * 2.35, -0.24, z + dz * 2.35, width * 0.1],
          [x + dx * 1.31, 0.1, z + dz * 1.31, width * 0.27],
          [x + dx * 0.59, 0.68, z + dz * 0.59, width * 0.36],
        ],
        5,
        timber,
        { end: false },
      );
    }
}

const grove = random(0x5f17);

// Tall trees frame the inlet. Keep the skyline in the middle open.
for (const [x, z, h, w] of [
  [-6.1, 1, 13.5, 0.73],
  [6.4, 3.1, 15.3, 0.88],
  [-9.4, 4.8, 17.8, 0.96],
  [9.5, 6.6, 16.2, 0.83],
  [-4.7, -7, 14.4, 0.84],
  [5.8, -9, 13.9, 0.77],
  [-13.7, 11, 15, 0.88],
  [14.6, 12.5, 17, 0.92],
  [-15.9, 21, 18, 0.96],
  [15.8, 22, 18.2, 0.74],
  [-13, 32, 17.2, 0.92],
  [12, 34, 17, 0.81],
  [-7.5, 38, 18.6, 0.99],
  [10, 42, 20, 0.85],
])
  willow(x, z, h, w, grove);
for (let i = 0; i < 54; i++) {
  const a = (i / 54) * tau + (grove() - 0.5) * 0.09;
  const r = 1.27 + grove() * 1.35;
  const x = 18 * r * Math.cos(a),
    z = poolZ + 22 * r * Math.sin(a);
  willow(x, z, 11 + grove() * 13, 0.33 + grove() * 0.61, grove, true);
}

function vine(x, y, z, length, phase) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const t = i / 9;
    return [
      x + 0.49 * Math.sin(t * 3.8 + phase) * t,
      y - length * t,
      z + 0.44 * Math.sin(t * 4 + phase + 0.9) * t,
    ];
  });
  tube(
    points
      .toReversed()
      .map(([x, y, z], i) => [x, y, z, 0.017 + (0.046 * i) / 9]),
    5,
    [0x23483f, 0x3a6753, 0x526f52, 0x315747, 0x294b44],
  );
  doubleSided(() => {
    for (let i = 1; i < points.length; i++) {
      const [x, y, z] = points[i],
        sign = i % 2 === 0 ? 1 : -1;
      const tip = [x + sign * (0.3 + 0.12 * Math.sin(i)), y - 0.3, z - 0.1];
      const fold = [x + 0.17 * sign, y - 0.14, z - 0.12];

      // The lighter half covers the fold, so the darker one ends at the tip.
      poly(0x396752, [x, y, z], [x + 0.29 * sign, y - 0.06, z + 0.05], tip);
      poly(0x589167, [x, y, z], fold, tip, [
        x + 0.085 * sign,
        y - 0.22,
        z - 0.09,
      ]);
    }
  });
}
for (const [x, y, z, l, s] of [
  [-5.6, 9.8, 1.1, 7.2, 0.8],
  [-4.8, 9.6, 2.9, 6.3, 2],
  [-6.8, 11.1, 2.8, 8.2, 3],
  [5.9, 10.9, 3.1, 8, 1],
  [4.85, 10.8, 4, 6.5, 2.4],
  [7.4, 12, 6.1, 8, 3.1],
  [-8, 11.4, 8.5, 6.6, 0.5],
  [10, 12.7, 8.8, 7.9, 2],
  [-14.7, 12.2, 22, 8.6, 2.2],
  [14.1, 12, 26, 7.6, 3.4],
  [-8.4, 13.8, 37, 9.2, 0.9],
  [8.8, 14, 40, 9.8, 1.8],
])
  vine(x, y, z, l, s);

const shore = random(0x88fd);
const stones = [0x373c50, 0x48505b, 0x52605f, 0x66816d, 0x82927a];
for (let i = 0; i < 66; i++) {
  const [x, , z] = poolPoint(
    Math.floor(shore() * segments),
    1.025 + shore() * 0.12,
    0,
  );
  const s = 0.18 + shore() ** 2 * 1.03;

  // Jitter repeated angular samples to keep neighboring meshes distinct.
  oval(
    [x + shore() * 0.68, -0.2 + s * 0.13, z + shore() * 0.69],
    [s, s * 0.55, s * 0.67],
    stones,
    7,
    4,
    shore() * tau,
  );
}
oval([3.7, 0.035, 0.46], [1.17, 0.48, 0.83], stones, 9, 5, 0.48);
frog(3.7, 0.44, 0.47, 0.51, -0.48);
oval([-6.8, -0.04, 6.9], [1.31, 0.52, 0.88], stones, 9, 5, 1.8);
frog(-6.8, 6.84, 0.445, 0.52, 1);

function fern(x, z, size, phase) {
  // A point of frond j, t along it and w across.
  const frond = (j) => {
    const a = phase + (j * tau) / 6,
      c = Math.cos(a),
      s = Math.sin(a);
    return (t, w) => [
      x + size * (c * t - s * w),
      -0.08 + size * (1.75 * t - 1.28 * t * t),
      z + size * (s * t + c * w),
    ];
  };
  doubleSided(() => {
    for (let j = 0; j < 6; j++) {
      const at = frond(j);
      for (let k = 1; k < 5; k++) {
        const t = k / 5;
        for (const dir of [-1, 1]) {
          const width = dir * 0.2 * Math.sin(Math.PI * t);
          poly(
            dir === 1 ? 0x608750 : 0x3c694b,
            at(t - 0.14, 0),
            at(t + 0.08, width),
            at(t + 0.15, 0),
          );
        }
      }
    }
  });

  // The tip of each frond is flat: save() turns it to the side that shows.
  for (let j = 0; j < 6; j++) {
    const at = frond(j);
    poly(0x789457, at(0.73, -0.042), at(1, 0), at(0.73, 0.042));
  }
}
for (const [x, z, r, a] of [
  [-2.75, -0.67, 1.05, 0],
  [2.69, -0.69, 1.14, 1],
  [-6, -0.59, 1.4, 1.7],
  [5.6, 1.3, 1.1, 1.2],
  [-3, -2.9, 0.64, 0.6],
])
  fern(x, z, r, a);
for (let i = 0; i < 30; i++) {
  const [x, , z] = poolPoint(shore() * segments, 1.1 + shore() * 0.3, 0);
  fern(x, z, 0.48 + shore() * 0.86, shore() * tau);
}

const pads = random(0x1ab4);
for (let i = 0; i < 23; i++) {
  const a = 18 + i * 1.85 + pads() * 1.25;
  const [x, , z] = poolPoint(a, 0.68 + 0.24 * pads(), 0);
  if (z < 6) continue;
  const radius = 0.36 + pads() * 0.66;
  lily(x, z, radius, pads() * tau, i % 4 === 0, i % 3);
  if (i === 10 || i === 17) frog(x, z, waterY + 0.085, 0.53, pads() * tau);
}

// Painted silver highlights follow the lake, broken by short dark intervals.
const ripple = random(0x87bf);
background(() => {
  for (let i = 0; i < 156; i++) {
    const t = ripple(),
      z = 3 + t * 31;
    const moonPath = 0.55 + 0.135 * z;
    const x =
      i < 75
        ? moonPath + (ripple() - 0.5) * (1.2 + 3 * t)
        : (ripple() - 0.5) * 22;
    if ((x / 13.7) ** 2 + ((z - poolZ) / 17) ** 2 > 0.91) continue;
    const w = 0.12 + ripple() ** 2 * (i < 75 ? 2.1 : 1.5),
      d = 0.03 + ripple() * 0.13;
    const y = waterY + 0.013 + i * 0.00004;
    const color =
      i < 75
        ? pick(ripple, [0x53888a, 0x72a39d, 0x9bc0ad, 0x376e73])
        : pick(ripple, [0x286269, 0x2e6970, 0x34747a]);
    poly(
      color,
      [x - w, y, z],
      [x + w * 0.45, y, z - d],
      [x + w, y, z],
      [x - w * 0.61, y, z + d],
    );
  }
});

function sky() {
  const edge = 85,
    z = poolZ,
    levels = [
      [0.5, 0x344967],
      [8, 0x334967],
      [19, 0x3b5072],
      [33, 0x2d3d62],
      [48, 0x282f54],
      [67, 0x232749],
      [88, 0x1e2442],
    ];
  const ring = (y) => [
    [-edge, y, z - edge],
    [edge, y, z - edge],
    [edge, y, z + edge],
    [-edge, y, z + edge],
  ];
  for (let j = 0; j + 1 < levels.length; j++) {
    const a = ring(levels[j][0]),
      b = ring(levels[j + 1][0]);
    for (let i = 0; i < 4; i++) {
      const k = (i + 1) % 4;
      poly(levels[j][1], a[i], b[i], b[k], a[k]);
    }
  }
  poly(0x1e2442, ...ring(88).reverse());
}
boundary(sky);

background(() => {
  for (const [radius, z, color] of [
    [9.9, 79, 0x3f5275],
    [7.45, 78.9, 0x516a88],
    [5.5, 78.8, 0x728ca0],
    [4.35, 78.7, 0xadc3c4],
    [3.75, 78.6, 0xf0f1d7],
  ])
    disk(9.2, 44.3, z, radius, color, 44);
  disk(8.32, 45.1, 78.52, 0.73, 0xe2e6d4, 15);
  disk(10.63, 44.02, 78.5, 0.64, 0xe5e9d6, 15);
  disk(8.8, 42.51, 78.49, 0.5, 0xe5e9d6, 13);
});

for (const [x, z, h] of [
  [-1.71, -0.91, 0.43],
  [-1.35, -0.82, 0.27],
  [-1.92, -0.65, 0.29],
  [1.47, -1.94, 0.43],
  [1.28, -1.88, 0.25],
  [1.58, -2.02, 0.31],
]) {
  tube(
    [
      [x, -0.12, z, h * 0.11],
      [x + 0.03, h * 0.69, z, h * 0.083],
    ],
    6,
    [0x827190, 0xab8faa, 0xceabc1],
    { end: false },
  );
  oval(
    [x + 0.03, h * 0.7, z],
    [h * 0.54, h * 0.245, h * 0.48],
    [0x644965, 0x8e5b82, 0xb8759a, 0xd59db3],
    9,
    4,
    x,
  );
  oval(
    [x + 0.09, h * 0.891, z - 0.031],
    [h * 0.085, h * 0.023, h * 0.088],
    [0xffd3d2],
    6,
    3,
  );
}

const fireflies = random(0x55da);
const motes = [0xd5ae67, 0xfade96, 0xece9b8, 0xcbeeae];
for (let i = 0; i < 102; i++) {
  const a = fireflies() * tau;
  const reach = 0.35 + fireflies() * 0.82;
  const x = 15 * Math.cos(a) * reach;
  const z = 9 + 19 * Math.sin(a) * reach;
  if (z < -2) continue;
  const y = 0.13 + fireflies() ** 1.4 * 4.15;
  const r = 0.022 + fireflies() ** 3 * 0.055;
  oval([x, y, z], [r, r * 0.84, r], [pick(fireflies, motes)], 4, 2, 0.4);
}
background(() => {
  for (const [x, y, z, r] of [
    [-2.6, 1.22, 4.1, 0.18],
    [0.94, 0.88, 5.1, 0.16],
    [3.2, 1.98, 7, 0.18],
    [-3.88, 2.88, 8.3, 0.22],
    [4.9, 3.55, 13, 0.2],
    [-0.94, 1.6, 12, 0.135],
    [-5.98, 0.85, 9.9, 0.15],
    [7.11, 0.68, 11, 0.18],
  ]) {
    poly(
      0x728e71,
      [x - r, y, z],
      [x, y - r * 0.75, z],
      [x + r, y, z],
      [x, y + r * 0.75, z],
    );
    poly(
      0xb4bb86,
      [x - r * 0.5, y, z - 0.006],
      [x, y - r * 0.38, z - 0.006],
      [x + r * 0.5, y, z - 0.006],
      [x, y + r * 0.38, z - 0.006],
    );
    poly(
      0xffedb4,
      [x - r * 0.22, y, z - 0.012],
      [x, y - r * 0.18, z - 0.012],
      [x + r * 0.22, y, z - 0.012],
      [x, y + r * 0.18, z - 0.012],
    );
  }
});

console.log(
  save(
    process.argv[2] ?? new URL("../../docs/worlds/NINFEA.TXT", import.meta.url),
    520,
  ),
);
