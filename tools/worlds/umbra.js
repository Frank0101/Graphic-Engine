import { createWorld, tau } from "../model.js";

const { boundary, unlit, background, doubleSided, poly, save } =
  createWorld("umbra");
const clamp = (x) => Math.max(0, Math.min(1, x));
const rgb = (r, g, b) =>
  (Math.round(255 * clamp(r)) << 16) |
  (Math.round(255 * clamp(g)) << 8) |
  Math.round(255 * clamp(b));
const add = (a, b) => a.map((v, i) => v + b[i]);
const scale = (a, k) => a.map((v) => v * k);
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const unit = (v) => scale(v, 1 / Math.hypot(...v));
const spherePoint = (a, h) => [
  Math.sin(a) * Math.cos(h),
  Math.sin(h),
  Math.cos(a) * Math.cos(h),
];

function sphere(center, radius, slices, rows, color, inward = false) {
  const at = (i, j) =>
    add(
      center,
      scale(
        spherePoint((i * tau) / slices, (j / rows - 0.5) * Math.PI),
        radius,
      ),
    );

  function face(a, b, c) {
    const normal = unit(a.map((v, i) => (v + b[i] + c[i]) / 3 - center[i]));
    if (inward) poly(color(normal), c, b, a);
    else poly(color(normal), a, b, c);
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < slices; i++) {
      const a = at(i, j),
        b = at(i + 1, j);
      const c = at(i + 1, j + 1),
        d = at(i, j + 1);
      if (j > 0) face(a, c, b);
      if (j + 1 < rows) face(a, d, c);
    }
}

// Two broad nebulae and a curved dust lane, baked into the inside of the sky.
function nebula([x, y, z]) {
  const waves = Math.sin(13 * x + 9 * y) * Math.cos(11 * z - 6 * y);
  const grain = Math.sin(38 * x + 13 * z) * Math.sin(27 * y - 9 * z);
  const band = y - 0.3 * x + 0.14 * Math.sin(5 * z + 3 * x) + 0.045 * waves;
  const magenta =
    Math.exp(-22 * (band - 0.25) ** 2) * (0.46 + 0.31 * z + 0.17 * waves);
  const teal =
    Math.exp(-32 * (band + 0.36) ** 2) * (0.43 - 0.27 * x + 0.11 * waves);
  const dust = Math.exp(-430 * (band - 0.11) ** 2) * 0.24;
  const glint = 0.027 * (1 + grain);
  return rgb(
    0.052 + 0.68 * magenta + 0.09 * teal - 0.11 * dust + glint,
    0.028 + 0.15 * magenta + 0.54 * teal - 0.06 * dust + glint,
    0.12 + 0.61 * magenta + 0.53 * teal - 0.15 * dust + glint,
  );
}
boundary(() => unlit(() => sphere([0, 0, 0], 238, 72, 42, nebula, true)));

function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const stars = random(0x71aa8);
background(() => {
  for (let i = 0; i < 1900; i++) {
    const a = stars() * tau,
      h = Math.asin(2 * stars() - 1);
    const center = scale(spherePoint(a, h), 228);
    const right = [Math.cos(a), 0, -Math.sin(a)];
    const up = [
      -Math.sin(a) * Math.sin(h),
      Math.cos(h),
      -Math.cos(a) * Math.sin(h),
    ];
    const size = 0.12 + 0.56 * stars() ** 4;
    const at = (x, y) =>
      add(add(center, scale(right, x * size)), scale(up, y * size));
    const colors = [0x8ba9ea, 0xb9c6ff, 0xf8d3a1, 0x9cb8d3, 0xffeacd];
    const color = colors[Math.floor(stars() * colors.length)];
    poly(color, at(-1, 0), at(0, -1), at(1, 0), at(0, 1));
    if (i % 31 === 0) {
      const halo = scale(center, 1.0008);
      const point = (x, y) =>
        add(add(halo, scale(right, x * size)), scale(up, y * size));
      poly(
        0xa693ca,
        point(-4, 0),
        point(0, -0.35),
        point(4, 0),
        point(0, 0.35),
      );
      poly(
        0xd0b9dc,
        point(0, -3),
        point(0.25, 0),
        point(0, 3),
        point(-0.25, 0),
      );
    }
  }
});

const sun = unit([-0.78, 0.52, -0.48]);

function planet(center, radius, palette, phase) {
  sphere(center, radius, 32, 20, (n) => {
    const light = 0.17 + 0.83 * clamp(dot(n, sun));
    const band =
      0.65 +
      0.16 * Math.sin(n[1] * 22 + 2 * Math.sin(n[0] * 6 + phase)) +
      0.13 * Math.sin(9 * n[2] + 5 * n[0] + phase);
    return rgb(...palette.map((v) => v * band * light + 0.028));
  });
}

// A disc in a plane inclined around X and then twisted in the view.
function discPoint(center, angle, radius, tilt, twist) {
  const x = radius * Math.cos(angle),
    b = radius * Math.sin(angle);
  const y = b * Math.sin(tilt);
  return add(center, [
    x * Math.cos(twist) - y * Math.sin(twist),
    x * Math.sin(twist) + y * Math.cos(twist),
    b * Math.cos(tilt),
  ]);
}

function rings(
  center,
  radii,
  tilt,
  twist,
  segments,
  shade,
  project = discPoint,
) {
  for (let j = 0; j + 1 < radii.length; j++)
    for (let i = 0; i < segments; i++) {
      const a = (i * tau) / segments,
        b = ((i + 1) * tau) / segments;
      const at = (angle, r) => project(center, angle, r, tilt, twist);
      const color = shade(j, (a + b) / 2);
      if (color !== undefined)
        poly(
          color,
          at(a, radii[j]),
          at(a, radii[j + 1]),
          at(b, radii[j + 1]),
          at(b, radii[j]),
        );
    }
}

const giant = [-76, 37, 156];
planet(giant, 22, [0.59, 0.88, 1], 0.7);
doubleSided(() => {
  const bands = [0x8264ad, 0xb298d5, undefined, 0x8068aa, 0xc2addb, 0x72568d];
  rings(giant, [27, 29, 32, 33, 37, 38, 40], 0.28, -0.25, 80, (j) => bands[j]);
});
planet([59, -26, 134], 17, [1, 0.58, 0.29], 2);
planet([91, 26, 177], 8, [0.64, 0.79, 0.93], 1);
planet([-113, -17, 70], 13, [0.71, 0.42, 0.92], 3);
planet([58, 31, -103], 21, [0.42, 0.87, 0.68], 5);
planet([-74, -24, -136], 12, [0.97, 0.59, 0.78], 4);

const horizon = [0, 0, 92];
unlit(() => sphere(horizon, 21, 48, 26, () => 0x030209));

// Shape the temperature and the left-to-right brightness of the hot gas.
function plasma(heat) {
  return rgb(1.28 * heat ** 0.55, 1.16 * heat ** 0.91, 1.06 * heat ** 1.52);
}

// Lift the far side of the same disc into the primary lensed image.
// A smooth blend at the ansae joins the raised surface to the near side.
function lensedDisc(center, angle, radius, tilt, twist) {
  const p = discPoint(center, angle, radius, tilt, twist);
  const farSide = Math.max(0, Math.sin(angle));
  const blend = farSide ** 1.2;
  const radial = (radius - 22.1) / 39.3;
  const lift = (23.9 + 12 * radial) * (1 - radial ** 2) ** 3;
  p[1] += blend * lift;

  // Compress the apparent depth of light bent around the shadow.
  p[2] -= blend * (radius - (7 + 14 * radial));
  return p;
}

unlit(() =>
  doubleSided(() => {
    const heat = [
      0.83, 1, 0.67, 0.86, 0.52, 0.61, 0.37, 0.41, 0.24, 0.17, 0.11, 0.067,
      0.035, 0.014,
    ];
    const edge = [
      22.1, 23.1, 24.3, 25.8, 27.4, 29.5, 32, 34.8, 38, 41.5, 45.4, 49.4, 53.4,
      57.4, 61.4,
    ];
    rings(
      horizon,
      edge,
      0.055,
      -0.042,
      160,
      (j, a) => {
        const ripple =
          0.77 +
          0.15 * Math.sin(13 * a + j * 0.44) +
          0.08 * Math.sin(31 * a - j * 0.72);
        const boost = 0.33 + 0.67 * ((1 - Math.cos(a + 0.3)) / 2);
        return plasma(heat[j] * ripple * boost);
      },
      lensedDisc,
    );
  }),
);

// A separate, faint image of the underside appears below the shadow.
unlit(() =>
  doubleSided(() => {
    const glow = [0.22, 0.76, 0.28, 0.46, 0.21, 0.09, 0.036, 0.014];
    const segments = 144;
    for (let i = 0; i < segments; i++) {
      function at(segment, strip) {
        const angle = (segment * Math.PI) / segments;
        const flare = Math.sin(angle) ** 0.58;
        const side = Math.cos(angle);
        const width = 2.8 * (0.25 + 0.75 * flare) * (1 - 0.24 * side);
        const x = (22.9 + width * strip) * side;
        const y = -(22.6 + width * strip) * Math.sin(angle);
        return [x, y - 0.042 * x, horizon[2] + 10 * flare];
      }
      const a = ((i + 0.5) * Math.PI) / segments;
      const boost = 0.34 + (0.66 * (1 - Math.cos(a))) / 2;
      for (let j = 0; j < glow.length; j++) {
        const q = (j / glow.length) ** 1.3,
          r = ((j + 1) / glow.length) ** 1.3;
        const face = [at(i, q), at(i, r), at(i + 1, r), at(i + 1, q)];
        const ripple =
          0.84 +
          0.12 * Math.sin(a * 36 + j * 0.64) +
          0.04 * Math.cos(a * 49 - j * 0.8);
        poly(plasma(glow[j] * boost * ripple), ...face.reverse());
      }
    }
  }),
);

// Keep the published asset path available to cached releases.
console.log(
  save(
    process.argv[2] ?? new URL("../../docs/worlds/UMBRA.TXT", import.meta.url),
    560,
  ),
);
