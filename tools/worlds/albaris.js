// Run with node tools/worlds/albaris.js [output.TXT]. A walled city of pale
// stone on a frozen lake, on a winter night under an enormous moon: an
// oratory on a rock in the ice, a basilica on its terrace across the
// lake, rows of tall houses round the shore, and the snowy hills beyond
// the walls. Coordinates in metres, Y up, the snow of the city at y = 0.
import { createWorld, tau } from "../model.js";

// ── Vectors and chance ──────────────────────────────────────────────
const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const scale = (a, k) => a.map((v) => v * k);
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (v) => scale(v, 1 / (Math.hypot(...v) || 1));
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

let seed = 0;

// Each element draws its details from a sequence of its own, so changing
// one leaves the chance of the others as it was.
function chance(name) {
  seed = 2003;
  for (const c of name) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
}

function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (a, b) => a + (b - a) * random();
const pick = (list) => list[Math.floor(random() * list.length)];

// ── The plan ────────────────────────────────────────────────────────
// The lake in the middle of the city, the eye on the square to the
// south, the moon low in the north-east, behind the basilica.
const C = [0, 0, 60],
  lakeR = 36,
  ice = -3,
  islandTop = 0,
  pave = 0.06,
  wallR = 128,
  skyR = 400,
  eye = [8, 1.7, 4];
const moonAz = 0.3,
  moonEl = 0.37,
  toMoon = [
    Math.sin(moonAz) * Math.cos(moonEl),
    Math.sin(moonEl),
    Math.cos(moonAz) * Math.cos(moonEl),
  ];

// The moon stands just inside the sky, beyond the mountains.
const flat = unit([toMoon[0], 0, toMoon[2]]),
  moonAt = (() => {
    const o = sub(eye, C),
      d = [toMoon[0], 0, toMoon[2]],
      a = dot(d, d),
      b = 2 * dot(o, d),
      c = o[0] ** 2 + o[2] ** 2 - 389 ** 2;
    return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
  })(),
  moon = add(eye, scale(toMoon, moonAt));

const { boundary, unlit, background, poly, save } = createWorld("albaris");

// The side a polygon shows, from the order of its points.
function normalOf(points) {
  let n = [0, 0, 0];
  for (let i = 2; i < points.length; i++)
    n = add(n, cross(sub(points[i], points[0]), sub(points[i - 1], points[0])));
  return unit(n);
}

function rgb(color) {
  return [color >> 16, (color >> 8) & 255, color & 255].map((v) => v / 255);
}

function hex([r, g, b]) {
  const c = (v) => Math.round(255 * clamp(v));
  return (c(r) << 16) | (c(g) << 8) | c(b);
}

// What is lit from inside: the lanterns and the windows.
const lamp = 0xffd68e,
  warms = [0xf2c477, 0xe9ad62, 0xf6d592];

// A polygon turned to show the side that faces along hint. The fan keeps
// its first point when the polygon is turned. The colours of the lights shine.
function face(color, points, hint) {
  const shown =
    dot(normalOf(points), hint) < 0
      ? [points[0], ...points.slice(1).reverse()]
      : points;
  const draw = () => poly(color, ...shown);
  if (color === lamp || warms.includes(color)) unlit(draw);
  else draw();
}

// ── Solids ──────────────────────────────────────────────────────────
// A ring around (x, z) with the angle growing, the order of box().
const ring = (x, y, z, r, n, phase = 0) =>
  Array.from({ length: n }, (_, k) => {
    const a = phase + (k * tau) / n;
    return [x + r * Math.cos(a), y, z + r * Math.sin(a)];
  });

// Walls between rings of the same length, each ring round its own
// centre, then the lids. A ring of one point closes in an apex. color is
// a colour or (ring, side) → colour.
function loft(rings, color, { bottom = false, top = true } = {}) {
  const tone = typeof color === "function" ? color : () => color,
    n = Math.max(...rings.map((r) => r.length));
  rings = rings.map((r) => (r.length === 1 ? Array(n).fill(r[0]) : r));
  const centers = rings.map((r) =>
    scale(
      r.reduce((s, p) => add(s, p), [0, 0, 0]),
      1 / r.length,
    ),
  );

  // The profile climbs from ring to ring: a wall faces out, a ledge that
  // narrows faces up, one that widens faces down.
  const out = (p, q, c) => {
    const m = lerp(p, q, 0.5);
    return [m[0] - c[0], 0, m[2] - c[2]];
  };
  for (let j = 0; j + 1 < rings.length; j++) {
    const a = rings[j],
      b = rings[j + 1];
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      let pts;
      if (b[i] === b[k]) pts = [a[i], a[k], b[i]];
      else if (a[i] === a[k]) pts = [a[i], b[k], b[i]];
      else pts = [a[i], a[k], b[k], b[i]];
      const from = out(a[i], a[k], centers[j]),
        to = out(b[i], b[k], centers[j + 1]),
        dr = Math.hypot(...to) - Math.hypot(...from),
        dy = (b[i][1] + b[k][1] - a[i][1] - a[k][1]) / 2;
      face(tone(j, i), pts, add(scale(unit(add(from, to)), dy), [0, -dr, 0]));
    }
  }
  const last = rings.at(-1);
  if (top && last[0] !== last[1])
    face(tone(rings.length - 1, 0), last, [0, 1, 0]);
  if (bottom && rings[0][0] !== rings[0][1])
    face(tone(0, 0), rings[0], [0, -1, 0]);
}

// A box between x0..x1, y0..y1, z0..z1, open below unless bottom; lid
// false leaves the top open too, under a solid that closes it.
function block(
  x0,
  x1,
  y0,
  y1,
  z0,
  z1,
  side,
  top = side,
  bottom = false,
  lid = true,
) {
  const rect = (y) => [
    [x0, y, z0],
    [x1, y, z0],
    [x1, y, z1],
    [x0, y, z1],
  ];
  loft([rect(y0), rect(y1)], (j) => (j ? top : side), { bottom, top: lid });
}

// A frame on the ground: origin o, u along angle a, v across it.
function frame(o, a) {
  const U = [Math.cos(a), 0, Math.sin(a)],
    W = [-Math.sin(a), 0, Math.cos(a)];
  return {
    U,
    W,
    at: (u, y, v) => add(o, [U[0] * u + W[0] * v, y, U[2] * u + W[2] * v]),
  };
}

// A shape drawn in the vertical (u, y) plane of a frame and pushed across
// it from v0 to v1. pieces are convex parts of the outline, as lists of
// indices; skip names the outline edges left open, as on the ground.
function extrude(f, outline, pieces, v0, v1, color, options = {}) {
  const { skip = [], front = true, back = true, capColor } = options;
  const tone = typeof color === "function" ? color : () => color;
  let area = 0;
  outline.forEach(([u, y], i) => {
    const [p, q] = [u, outline[(i + 1) % outline.length][0]];
    area += p * outline[(i + 1) % outline.length][1] - q * y;
  });
  const s = Math.sign(area);
  outline.forEach((p, i) => {
    if (skip.includes(i)) return;
    const q = outline[(i + 1) % outline.length],
      du = q[0] - p[0],
      dy = q[1] - p[1],
      hint = add(scale(f.U, s * dy), [0, -s * du, 0]);
    face(
      tone(i),
      [
        f.at(p[0], p[1], v0),
        f.at(q[0], q[1], v0),
        f.at(q[0], q[1], v1),
        f.at(p[0], p[1], v1),
      ],
      hint,
    );
  });
  const cap = capColor ?? tone(-1);
  for (const piece of pieces) {
    const pts = piece.map((i) => outline[i]);
    if (front)
      face(
        cap,
        pts.map(([u, y]) => f.at(u, y, v0)),
        scale(f.W, -1),
      );
    if (back)
      face(
        cap,
        pts.map(([u, y]) => f.at(u, y, v1)),
        f.W,
      );
  }
}

// Strips between a top and a bottom profile sampled at the same u: the
// shape of arches, bridges and flying buttresses. open lists the ends, 0
// and 1, left open on the solid they lean on; skipBottom(u0, u1) picks the
// strips open below, skipTop opens them all above, under a solid.
function web(
  f,
  us,
  top,
  bottom,
  v0,
  v1,
  color,
  { open = [], skipBottom, skipTop = false } = {},
) {
  const n = us.length,
    outline = [
      ...us.map((u) => [u, bottom(u)]),
      ...us.toReversed().map((u) => [u, top(u)]),
    ],
    pieces = [],
    skip = [];
  if (open.includes(1)) skip.push(n - 1);
  if (open.includes(0)) skip.push(2 * n - 1);
  for (let i = 0; i + 1 < n; i++) {
    pieces.push([2 * n - 1 - i, 2 * n - 2 - i, i + 1, i]);
    if (skipBottom?.(us[i], us[i + 1])) skip.push(i);
    if (skipTop) skip.push(n + i);
  }
  extrude(f, outline, pieces, v0, v1, color, { skip });
}

// A pointed arch outline from its springing: width w, sides up to spring
// and two arcs meeting at the point, convex and in counter-clockwise order.
function lancet(w, spring, k = 4, sharp = 1) {
  const r = w * sharp,
    t = Math.acos(1 - 0.5 / sharp),
    pts = [
      [-w / 2, 0],
      [w / 2, 0],
    ];
  if (spring > 0) pts.push([w / 2, spring]);
  for (let i = 1; i < k; i++) {
    const a = (t * i) / k;
    pts.push([w / 2 - r + r * Math.cos(a), spring + r * Math.sin(a)]);
  }
  pts.push([0, spring + r * Math.sin(t)]);
  for (let i = k - 1; i > 0; i--) {
    const a = (t * i) / k;
    pts.push([-w / 2 + r - r * Math.cos(a), spring + r * Math.sin(a)]);
  }
  if (spring > 0) pts.push([-w / 2, spring]);
  return pts;
}

// How far each flat layer lies in front of the wall, 2 mm from one to the
// next, so that the whole stack stays about a centimetre off it: a few stone blocks,
// the plinth and the courses, frames and sills, glass and doors, then what
// is drawn on them.
const layer = {
  blocks: 0.002,
  foot: 0.004,
  frame: 0.006,
  pane: 0.008,
  detail: 0.01,
  top: 0.012,
};

// A flat shape laid on a wall: (u, y) in the wall's frame, off metres in
// front of it, along the outward normal.
function onWall(wall, color, shape, du, dy, off) {
  face(
    color,
    shape.map(([u, y]) => add(wall.at(du + u, dy + y), scale(wall.n, off))),
    wall.n,
  );
}

// A wall seen from outside: p0 → p1 along its base, n outward, by
// default (U.z, 0, -U.x).
function wallFrame(p0, p1, n) {
  const U = unit(sub(p1, p0));
  n ??= [U[2], 0, -U[0]];
  return {
    U,
    n,
    length: Math.hypot(...sub(p1, p0)),
    at: (u, y) => add(p0, [U[0] * u, y, U[2] * u]),
  };
}

// A window: a pale frame and the dark glass a little in front of it.
function window(wall, u, y, w, h, glass = 0x26304a, frameColor = 0xc9cfda) {
  const spring = Math.max(0, h - w * 0.87);
  onWall(
    wall,
    frameColor,
    lancet(w + 0.3, spring + 0.08),
    u,
    y - 0.15,
    layer.frame,
  );
  onWall(wall, glass, lancet(w, spring), u, y, layer.pane);
}

// ── Sky ─────────────────────────────────────────────────────────────
// A uniform night sky hides the seams between the dome panels.
const night = 0x202e55;
const segments = 120,
  angle = (k) =>
    -Math.PI / 2 + (((k % segments) + segments) % segments) * (tau / segments),
  polar = (r, k, y) => [
    C[0] + r * Math.cos(angle(k)),
    y,
    C[2] + r * Math.sin(angle(k)),
  ];

function height(r, k) {
  if (r <= 134) return 0;
  const a = angle(k),
    ridge =
      30 +
      12 * Math.sin(3 * a + 1.1) +
      7 * Math.sin(7 * a + 0.3) +
      4 * Math.sin(13 * a);
  const road = Math.exp(-(((a + Math.PI / 2) / 0.07) ** 2));
  return (
    smooth(134, 300, r) * ridge * (1 - 0.6 * road) + smooth(300, skyR, r) * 12
  );
}

// Leave room behind the peaks for the full lunar halo.
const dome = [
  [465, 90],
  [465, 315],
  [340, 345],
  [120, 365],
];

// How far the sky is from the middle of the lake, along an elevation. It
// rises from the hills, whose height changes with the direction k: below them
// there is none.
function skyDistance(el, k) {
  const d = [Math.cos(el), Math.sin(el)],
    profile = [[skyR, height(skyR, k)], ...dome, [0, 370]];
  for (let i = 0; i + 1 < profile.length; i++) {
    const [p, q] = [profile[i], profile[i + 1]],
      e = sub(q, p),
      den = d[0] * e[1] - d[1] * e[0],
      t = (p[0] * e[1] - p[1] * e[0]) / den,
      u = (p[0] * d[1] - p[1] * d[0]) / den;
    if (t > 0 && u >= 0 && u <= 1) return t;
  }
  return null;
}

boundary(() =>
  unlit(() => {
    const rows = (k) => [
      polar(skyR, k, height(skyR, k)),
      ...dome.map(([r, y]) => polar(r, k, y)),
    ];
    for (let k = 0; k < segments; k++) {
      const a = rows(k),
        b = rows(k + 1);
      for (let j = 0; j + 1 < a.length; j++) {
        const pts = [a[j], b[j], b[j + 1], a[j + 1]];
        face(night, pts, sub([C[0], pts[0][1], C[2]], pts[0]));
      }
      face(night, [[C[0], 370, C[2]], b.at(-1), a.at(-1)], [0, -1, 0]);
    }
  }),
);

background(() => {
  // The moon and its seas, upright and facing the eye: the
  // height is stretched so that the disc looks round from the square.
  const toward = scale(flat, -1),
    side = [flat[2], 0, -flat[0]],
    tall = 1 / Math.cos(moonEl),
    at = (c, x, y) => add(c, [side[0] * x, y * tall, side[2] * x]);
  const disc = (c, r, n, color) =>
    face(
      color,
      Array.from({ length: n }, (_, i) =>
        at(c, r * Math.cos((i * tau) / n), r * Math.sin((i * tau) / n)),
      ),
      toward,
    );
  const lunarPoint = (r, i) =>
    at(moon, r * Math.cos((i * tau) / 64), r * Math.sin((i * tau) / 64));
  for (let j = 0; j < 24; j++) {
    const radius = (k) =>
      60 + (62 * (Math.exp(k / 12) - 1)) / (Math.exp(2) - 1);
    const a = radius(j),
      b = radius(j + 1);
    const color = hex(
      lerp(rgb(night), rgb(0xb2d7ff), 0.72 * Math.exp(-(a - 60) / 13)),
    );
    for (let i = 0; i < 64; i++)
      face(
        color,
        [
          lunarPoint(a, i),
          lunarPoint(b, i),
          lunarPoint(b, i + 1),
          lunarPoint(a, i + 1),
        ],
        toward,
      );
  }
  disc(moon, 60, 64, 0xe9edf4);
  chance("moon");
  for (let i = 0; i < 9; i++) {
    const a = random() * tau,
      d = 38 * Math.sqrt(random()),
      r = between(6, 16),
      c = at(
        add(moon, scale(flat, -0.4 - 0.02 * i)),
        d * Math.cos(a),
        d * Math.sin(a),
      ),
      color = pick([0xd3d9e5, 0xccd3e0, 0xdadfe9]);
    if (d + r > 56) continue;
    face(
      color,
      Array.from({ length: 11 }, (_, k) => {
        const t = (k * tau) / 11,
          rr = r * between(0.75, 1.1);
        return at(c, rr * Math.cos(t), rr * Math.sin(t) * 0.8);
      }),
      toward,
    );
  }

  // Stars, away from the glow of the moon.
  chance("stars");
  for (let i = 0; i < 420; i++) {
    const a = random() * tau,
      el = 0.12 + 1.25 * random() ** 0.8,
      dir = [
        Math.sin(a) * Math.cos(el),
        Math.sin(el),
        Math.cos(a) * Math.cos(el),
      ],
      k = ((Math.PI - a) * segments) / tau;
    if (dot(dir, toMoon) > 0.86) continue;
    const far = skyDistance(el, k),
      s = 0.5 + 1.3 * random() ** 3,
      color = pick([0xf2f4ff, 0xd6e0ff, 0xfff4e0, 0xc8d4f0]);
    if (!far) continue;
    const c = add([C[0], 0, C[2]], scale(dir, 0.97 * far)),
      right = unit(cross([0, 1, 0], dir)),
      upward = cross(dir, right);
    face(
      color,
      [
        add(c, scale(right, -s)),
        add(c, scale(upward, -s)),
        add(c, scale(right, s)),
        add(c, scale(upward, s)),
      ],
      scale(dir, -1),
    );
  }
});

// Two shades of stone and snow distinguish the mountain faces.
background(() => {
  chance("mountains");
  for (let i = 0; i < 64; i++) {
    const a = (i * tau) / 64 + between(-0.03, 0.03),
      w = between(0.1, 0.2),
      peak = between(80, 185),
      d = 375 + between(0, 12),
      at = (b, y, k) => [C[0] + k * Math.cos(b), y, C[2] + k * Math.sin(b)],
      b = a + between(-0.03, 0.03),
      toward = [-Math.cos(a), 0, -Math.sin(a)],
      left = [0x404d72, 0x8794b6],
      right = [0x6a7aa0, 0xb9c5df];
    const shape = (k) => ({
      l: at(a - w, 25, k),
      r: at(a + w, 25, k),
      p: at(b, peak, k),
      m: at(b, 25, k),
    });
    const { l, r, p, m } = shape(d);
    face(left[0], [p, l, m], toward);
    face(right[0], [p, m, r], toward);
    const s = shape(d - 1),
      snowline = between(0.3, 0.45);
    face(
      left[1],
      [s.p, lerp(s.p, s.l, snowline), lerp(s.p, s.m, snowline * 0.8)],
      toward,
    );
    face(
      right[1],
      [s.p, lerp(s.p, s.m, snowline * 0.8), lerp(s.p, s.r, snowline)],
      toward,
    );
  }
});

// ── Ground, lake and island ─────────────────────────────────────────
// One polar grid round the lake, shared by the snow, the stone bank and
// the ice, so that every corner meets its neighbours. The city is flat inside the walls; the hills rise beyond.
const groundRings = [
    lakeR,
    39,
    42,
    46,
    50,
    55,
    60,
    66,
    72,
    79,
    86,
    94,
    102,
    110,
    118,
    124,
    132,
    140,
    152,
    166,
    182,
    200,
    222,
    248,
    278,
    312,
    354,
    skyR,
  ],
  iceRings = [lakeR, 31, 26, 21, 16, 11, 6],
  snow = [0.88, 0.91, 0.97];

// The island stands west of the middle of the lake, at the end of a
// bridge from the west shore, so that from the square the oratory and
// the basilica do not hide each other.
const bridgeK = 90,
  islandR = 16,
  island = polar(islandR, bridgeK, 0),
  outward = unit(sub(polar(1, bridgeK, 0), [C[0], 0, C[2]]));

function cells(rows, color, hint = [0, 1, 0]) {
  for (let j = 0; j + 1 < rows.length; j++)
    for (let k = 0; k < segments; k++) {
      const a = rows[j](k),
        b = rows[j](k + 1),
        c = rows[j + 1](k + 1),
        d = rows[j + 1](k),
        tone = color(j, k, lerp(a, c, 0.5));
      if (a[1] === b[1] && b[1] === c[1] && c[1] === d[1])
        face(tone, [a, b, c, d], hint);
      else {
        face(tone, [a, b, c], hint);
        face(tone, [a, c, d], hint);
      }
    }
}

boundary(() => {
  cells(
    groundRings.map((r) => (k) => polar(r, k, height(r, k))),
    (j, k, p) => {
      const v = 0.97 + 0.03 * Math.sin(p[0] * 0.21 + p[2] * 0.17);
      return hex(scale(snow, v));
    },
  );

  // The stone bank of the lake, down to the ice.
  for (let k = 0; k < segments; k++) {
    const pts = [
      polar(lakeR, k, 0),
      polar(lakeR, k + 1, 0),
      polar(lakeR, k + 1, ice),
      polar(lakeR, k, ice),
    ];
    face(k % 2 ? 0x6f7890 : 0x68718a, pts, sub([C[0], 0, C[2]], pts[0]));
  }

  // Subtle variation across the ice.
  chance("ice");
  const iceTone = (j, k, [x, , z]) =>
    hex(
      scale(
        [0.4, 0.53, 0.71],
        1 +
          0.012 * Math.sin(0.41 * x + 0.18 * z) +
          0.007 * Math.sin(0.64 * z - 0.23 * x) +
          between(-0.003, 0.003),
      ),
    );
  cells(
    iceRings.map((r) => (k) => polar(r, k, ice)),
    iceTone,
  );
  for (let k = 0; k < segments; k++) {
    const pts = [[C[0], ice, C[2]], polar(6, k, ice), polar(6, k + 1, ice)];
    face(iceTone(0, k, lerp(pts[0], pts[1], 0.5)), pts, [0, 1, 0]);
  }
});

// ── Stone, snow and glass ───────────────────────────────────────────
const stone = 0x8792ab,
  pale = 0xb3bdd1,
  grey = 0x737e96,
  slate = 0x4b546b,
  white = 0xedf1f8,
  glass = 0x26304a,
  iron = 0x2a2f3c,
  wallStone = 0x797887,
  moss = 0x56625a,
  warmStone = 0x928e95,
  spireStone = 0x717b91,
  lead = 0x4d576e,
  course = 0x616c84;

// A rectangle from two corners, in the order of box().
const rect = (x0, x1, z0, z1) => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1],
];

// A colour between two others.
const mix = (c1, c2, t) => hex(lerp(rgb(c1), rgb(c2), t));

// Pick a few blocks per course without changing the city's random sequence.
function masonry(wall, base, height, large = false, recess = 0) {
  const [x, , z] = wall.at(0, 0);
  const step = large ? 0.8 : 0.6,
    width = step * 2.2;
  const limit = large ? height : Math.min(height, 12);
  for (let row = 0; (row + 1) * step <= limit; row++) {
    const y = row * step;
    for (
      let u = 0.08 + ((row % 2) * width) / 2;
      u + width < wall.length;
      u += width
    ) {
      const seed =
        Math.sin(x * 12.9898 + z * 78.233 + row * 37.11 + u * 19.73) *
        43758.5453;
      const t = (seed - Math.floor(seed)) / (large ? 0.23 : 0.12);
      if (t >= 1) continue;
      if (
        recess &&
        Math.abs(u + width / 2 - wall.length / 2) < recess + width / 2
      )
        continue;
      const color = mix(base, t < 0.5 ? 0x323951 : 0xc4cbd9, 0.14);
      onWall(
        wall,
        color,
        rect(u, u + width - 0.035, y + 0.02, y + step - 0.02),
        0,
        0,
        layer.blocks,
      );
    }
  }
}

// A box in a frame: u0..u1 along it, v0..v1 across, open below.
function cube(f, u0, u1, y0, y1, v0, v1, color, top = color, open = [0]) {
  extrude(
    f,
    [
      [u0, y0],
      [u1, y0],
      [u1, y1],
      [u0, y1],
    ],
    [[0, 1, 2, 3]],
    v0,
    v1,
    (i) => (i === 2 ? top : color),
    { skip: open, capColor: color },
  );
}

// A square pinnacle: shaft, a small gabled crown and a needle.
function pinnacle(x, y, z, r, h, a = 0, color = stone, bottom = false) {
  const sq = (yy, rr) => ring(x, yy, z, rr * Math.SQRT2, 4, a + Math.PI / 4);
  loft(
    [
      sq(y, r),
      sq(y + h * 0.42, r),
      sq(y + h * 0.42, r * 1.18),
      sq(y + h * 0.5, r * 1.18),
      sq(y + h * 0.5, r * 0.8),
      [[x, y + h, z]],
    ],
    (j) => (j === 3 ? white : j === 4 ? pale : color),
    { bottom },
  );
}

// A window with its tracery: two lights and an oculus on a pale frame.
function tracery(wall, u, y, w, h, light = glass, frameColor = pale) {
  const spring = Math.max(0, h - w * 0.87);
  onWall(wall, frameColor, lancet(w, spring), u, y, layer.frame);
  const lw = w * 0.36,
    ls = Math.max(0, spring - lw * 0.2);
  for (const s of [-1, 1])
    onWall(
      wall,
      light,
      lancet(lw, ls, 3),
      u + s * w * 0.22,
      y + 0.12 * w,
      layer.pane,
    );
  const r = w * 0.17,
    oy = y + spring + w * 0.42;
  onWall(
    wall,
    light,
    Array.from({ length: 8 }, (_, i) => [
      r * Math.cos((i * tau) / 8),
      r * Math.sin((i * tau) / 8),
    ]),
    u,
    oy,
    layer.pane,
  );
}

// A veiled stone figure on a plinth, its head bowed towards dir.
function mourner(x, z, dir, base = 0, name = "mourner") {
  chance(name);
  const f = frame([x, base, z], Math.atan2(-dir[0], dir[1])),
    bow = between(0.9, 1.15);
  extrude(
    f,
    [
      [-0.5, 0],
      [0.5, 0],
      [0.5, 0.95],
      [-0.5, 0.95],
    ],
    [[0, 1, 2, 3]],
    -0.5,
    0.5,
    grey,
    { skip: [0, 2] },
  );
  extrude(
    f,
    [
      [-0.6, 0.95],
      [0.6, 0.95],
      [0.6, 1.1],
      [-0.6, 1.1],
    ],
    [[0, 1, 2, 3]],
    -0.6,
    0.6,
    (i) => (i === 2 ? white : grey),
  );
  figure(f, 1.1, 1, bow);
}

// The veiled figure alone, standing at height y in the frame f, scaled
// by k and bowed forward along v.
function figure(f, y, k, bow, color = pale) {
  const rows = [
    [0, 0.44, 0.38, 0],
    [0.18, 0.4, 0.34, 0],
    [0.95, 0.29, 0.24, 0.02],
    [1.32, 0.27, 0.21, 0.04],
    [1.5, 0.33, 0.22, 0.05],
    [1.6, 0.2, 0.19, 0.09 * bow],
    [1.78, 0.18, 0.2, 0.17 * bow],
    [1.93, 0.13, 0.16, 0.2 * bow],
  ];
  loft(
    [
      ...rows.map(([h, rx, rz, d]) =>
        Array.from({ length: 10 }, (_, i) => {
          const t = (i * tau) / 10;
          return f.at(
            k * rx * Math.cos(t),
            y + k * h,
            k * (d + rz * Math.sin(t)),
          );
        }),
      ),
      [f.at(0, y + k * 2.02, k * 0.16 * bow)],
    ],
    (j) => (j >= 5 ? mix(color, 0x9aa2b4, 0.3) : color),
  );
}

// A statue in a niche on a wall: the dark niche, a ledge and the figure.
function niche(wall, u, y, k = 1) {
  onWall(wall, 0x3a4256, lancet(1.5 * k, 2.3 * k), u, y - 0.2 * k, layer.frame);
  ledge(
    wall,
    u - 0.55 * k,
    u + 0.55 * k,
    y - 0.3 * k,
    0.8 * k,
    0.3 * k,
    course,
  );
  const c = add(wall.at(u, 0), scale(wall.n, 0.42 * k));
  figure(
    {
      at: (a, yy, v) =>
        add(c, add(scale(wall.U, -a), add([0, yy, 0], scale(wall.n, v)))),
    },
    y,
    0.85 * k,
    1,
    0x888591,
  );
}

// ── The lake shore ──────────────────────────────────────────────────
// A low parapet round the lake, open where the bridge starts, with
// pedestals and lanterns.
function lantern(p, h = 3.4) {
  const [x, y, z] = p;
  block(
    x - 0.07,
    x + 0.07,
    y,
    y + h,
    z - 0.07,
    z + 0.07,
    iron,
    iron,
    false,
    false,
  );
  block(
    x - 0.22,
    x + 0.22,
    y + h,
    y + h + 0.08,
    z - 0.22,
    z + 0.22,
    iron,
    iron,
    true,
  );
  block(
    x - 0.17,
    x + 0.17,
    y + h + 0.08,
    y + h + 0.55,
    z - 0.17,
    z + 0.17,
    lamp,
    lamp,
    false,
    false,
  );
  loft(
    [ring(x, y + h + 0.55, z, 0.3, 4, Math.PI / 4), [[x, y + h + 0.85, z]]],
    iron,
    { bottom: true },
  );
}

{
  const inner = lakeR,
    outer = lakeR + 0.6,
    top = 1,
    // The bridges: the segment of the lake where each lands, and how many
    // segments its gap opens on either side.
    gaps = [
      [bridgeK, 1],
      [0, 2],
      [segments / 2, 2],
    ],
    open = (k) =>
      gaps.some(([g, n]) => {
        const d = (((k - g) % segments) + segments) % segments;
        return d < n || d >= segments - n;
      });
  for (let k = 0; k < segments; k++) {
    if (open(k)) continue;
    const a = [polar(inner, k, 0), polar(inner, k + 1, 0)],
      b = [polar(outer, k, 0), polar(outer, k + 1, 0)],
      up = (p) => [p[0], top, p[2]],
      o = sub(polar(lakeR + 0.3, k + 0.5, 0), [C[0], 0, C[2]]);
    face(stone, [b[0], b[1], up(b[1]), up(b[0])], o);
    face(stone, [a[0], a[1], up(a[1]), up(a[0])], scale(o, -1));
    face(white, [up(a[0]), up(a[1]), up(b[1]), up(b[0])], [0, 1, 0]);
  }
  const ends = [];
  for (let k = 0; k < segments; k++) {
    if (open(k) && !open(k + 1)) ends.push([k + 1, -1]);
    if (!open(k) && open(k + 1)) ends.push([k + 1, 1]);
  }
  for (const [k, dir] of ends) {
    const a = angle(k),
      pts = [
        polar(inner, k, 0),
        polar(outer, k, 0),
        polar(outer, k, top),
        polar(inner, k, top),
      ];
    face(stone, pts, scale([-Math.sin(a), 0, Math.cos(a)], dir));
  }

  // Capstones on the parapet, with a lantern or a pinnacle on each.
  for (let j = 1; j < segments / 6; j++) {
    const k = bridgeK + 6 * j;
    if (open(k - 1) || open(k)) continue;
    const p = polar(lakeR + 0.3, k, 0),
      f = frame(p, angle(k));
    extrude(
      f,
      [
        [-0.42, top],
        [0.42, top],
        [0.42, top + 0.45],
        [-0.42, top + 0.45],
      ],
      [[0, 1, 2, 3]],
      -0.42,
      0.42,
      (i) => (i === 2 ? white : grey),
    );
    if (j % 2 === 0) lantern([p[0], top + 0.45, p[2]]);
    else pinnacle(p[0], top + 0.45, p[2], 0.2, 1.3, angle(k), grey);
  }
}

// ── The island and the bridge ───────────────────────────────────────
// A rock in the ice, white on top; two pointed spans reach it from the
// west shore.
const islandRings = [
  [11.3, ice, 0.3],
  [10.2, ice + 1.3, 1],
  [9.3, islandTop - 0.25, 0.6],
  [8.6, islandTop, 0.2],
];
{
  chance("island");
  const n = 28,
    wobble = Array.from({ length: n }, () => between(-0.35, 0.35));
  loft(
    [
      ...islandRings.map(([r, y, k]) =>
        Array.from({ length: n }, (_, i) => {
          const a = ((i + 0.5) * tau) / n,
            rr = r + k * wobble[i];
          return [
            island[0] + rr * Math.cos(a),
            y,
            island[2] + rr * Math.sin(a),
          ];
        }),
      ),
      [[island[0], islandTop, island[2]]],
    ],
    (j) =>
      j === 0 ? 0x59617a : j === 1 ? 0x6a738c : j === 2 ? 0x7c849b : hex(snow),
  );

  const landing = polar(lakeR, bridgeK, 0),
    U = scale(outward, -1),
    W = [-U[2], 0, U[0]],
    f = {
      U,
      W,
      at: (u, y, v) =>
        add(landing, [U[0] * u + W[0] * v, y, U[2] * u + W[2] * v]),
    },
    gap = lakeR - islandR;
  bridge(f, gap - islandRings[0][0], 1.8, 2, "island");
  for (const s of [-1, 1]) {
    const p = f.at(-2.6, 0, s * 3.4);
    mourner(
      p[0],
      p[2],
      [U[0] - W[0] * s * 0.4, U[2] - W[2] * s * 0.4],
      0,
      `bridge ${s}`,
    );
  }
}

// The long causeway from the square to the basilica, along the axis of
// the lake, with knights on the parapets over every pier.
bridge(
  { U: [0, 0, 1], W: [1, 0, 0], at: (u, y, v) => [v, y, C[2] - lakeR + u] },
  2 * lakeR,
  3.2,
  9,
  "quay",
);

// A walkway at street level over the ice, from the shore at u = 0 along
// the frame f, `half` wide on either side: pointed arches below between
// piers, parapets with snow on top. It ends on the far shore at length,
// or climbs into the rock of the island, whose foot is at length.
function bridge(f, length, half, count, end) {
  const deck = () => pave,
    span = (length - 1 - (count - 1)) / count,
    spans = Array.from({ length: count }, (_, i) => [
      0.5 + i * (span + 1),
      0.5 + i * (span + 1) + span,
    ]),
    rise = Math.min(2.4, 1.4 + span * 0.15),
    us = [-0.02, 0.02];
  const arch = (u) => {
    for (const [a, b] of spans)
      if (u > a && u < b) {
        const t = (2 * (u - a)) / (b - a) - 1;
        return ice + rise * (1 - Math.abs(t)) ** 0.55;
      }
    return ice;
  };
  for (const [a, b] of spans) {
    us.push(a);
    for (let i = 1; i < 10; i++) us.push(a + ((b - a) * i) / 10);
    us.push(b);
  }
  const last = spans.at(-1)[1],
    tail =
      end === "quay"
        ? [
            [length - 0.02, ice],
            [length + 0.02, 0],
          ]
        : [
            [last + 1.4, -1.95],
            [lakeR - islandR - islandRings[3][0] + 0.7, islandTop],
          ];
  us.push(...tail.map(([u]) => u));
  const bottom = (u) => {
      if (u === -0.02) return 0;
      const t = tail.find(([v]) => v === u);
      return t ? t[1] : arch(u);
    },
    n = us.length;
  web(
    f,
    us,
    deck,
    bottom,
    -half,
    half,
    (i) =>
      i >= 0 && i < n - 1 ? 0x323a52 : i >= n && i < 2 * n - 1 ? white : grey,
    {
      skipBottom: (u0, u1) =>
        u0 >= 0.02 &&
        u1 <= (end === "quay" ? length - 0.02 : last) &&
        arch((u0 + u1) / 2) === ice,
    },
  );

  // Dark voussoirs follow the exact intrados, widening towards the piers.
  for (const [a, b] of spans) {
    const center = (a + b) / 2;
    const curve = us.filter((u) => u >= a && u <= b);
    for (const side of [-1, 1]) {
      const normal = scale(f.W, side);
      const edge = (u, outer) => {
        const t = (2 * (u - center)) / span;
        const offset = (outer ? 0.33 : 0.004) * t;

        // The last springing meets the rising rock instead of a level pier.
        const y =
          end === "island" && u === last
            ? ice + (offset * (tail[0][1] - ice)) / (tail[0][0] - last) + 0.002
            : arch(u) + (outer ? 0.42 : 0.004) * (1 - t * t);
        return f.at(u + offset, y, side * (half + 0.01));
      };
      const inner = curve.map((u) => edge(u, false));
      const outer = curve.map((u) => edge(u, true));
      for (let j = 1; j < curve.length; j++) {
        face(
          j % 2 ? 0x404b67 : 0x4d5872,
          [inner[j - 1], inner[j], outer[j], outer[j - 1]],
          normal,
        );
      }
    }
  }
  for (const v of [-half + 0.02, half - 0.42])
    web(
      f,
      us,
      () => deck() + 1,
      deck,
      v,
      v + 0.4,
      (i) => (i >= n && i < 2 * n - 1 ? white : stone),
      { skipBottom: () => true },
    );
  if (end !== "quay") return;

  // Knights on pedestals over the piers, facing the walkway.
  for (let i = 0; i + 1 < count; i++) {
    const u = spans[i][1] + 0.5;
    for (const s of [-1, 1]) {
      const c = f.at(u, 0, s * (half - 0.22)),
        y = deck() + 1;
      block(
        c[0] - 0.38,
        c[0] + 0.38,
        y,
        y + 0.55,
        c[2] - 0.38,
        c[2] + 0.38,
        grey,
        white,
        true,
      );
      knight(c[0], y + 0.55, c[2], scale(f.W, -s), `knight ${i} ${s}`);
    }
  }
}

// A knight in stone: a figure standing upright, a sword held point down
// in front of it.
function knight(x, y, z, dir, name) {
  chance(name);
  const fr = frame([x, 0, z], Math.atan2(-dir[0], dir[2]));
  figure(fr, y, 0.72, between(0.1, 0.3), 0xc9ccd4);
  cube(fr, -0.04, 0.04, y + 0.05, y + 1.35, 0.33, 0.37, 0x8d93a2, white, []);
  cube(fr, -0.2, 0.2, y + 1.0, y + 1.07, 0.32, 0.38, 0x8d93a2, white, []);
}

// Branching cracks in the ice, clear of piers and shoreline.
{
  chance("fractures");
  const fractures = [];
  for (let i = 0; i < 300 && fractures.length < 22; i++) {
    const a = random() * tau,
      r = 4 + random() * 28,
      x = C[0] + r * Math.cos(a),
      z = C[2] + r * Math.sin(a),
      rx = between(1.5, 4.5),
      rz = between(0.5, 1.3),
      turn = random() * Math.PI;
    if (r + rx > lakeR - 1.5) continue;
    if (Math.hypot(x - island[0], z - island[2]) < islandRings[0][0] + rx + 0.5)
      continue;
    if (x < island[0] && Math.abs(z - island[2]) < 2.6 + rx) continue;
    if (Math.abs(x) < 3.6 + rx) continue;
    if (
      fractures.some(
        ([px, pz, pr]) => Math.hypot(px - x, pz - z) < pr + rx + 0.3,
      )
    )
      continue;
    fractures.push([x, z, rx]);
    // Tapered ribbons share their edges along each fracture.
    const point = (u, v) => [
      x + u * Math.cos(turn) - v * Math.sin(turn),
      ice + 0.01,
      z + u * Math.sin(turn) + v * Math.cos(turn),
    ];
    const seam = (path, width, color) => {
      for (let j = 1; j < path.length; j++) {
        const [a, b] = path[j - 1],
          [c, d] = path[j];
        const w0 = width * (1 - (j - 1) / (path.length - 1)),
          w1 = width * (1 - j / (path.length - 1));
        const pts = [point(a, b), point(c, d)];
        if (w1) pts.push(point(c, d + w1));
        pts.push(point(a, b + w0));
        face(color, pts, [0, 1, 0]);
      }
    };
    const path = Array.from({ length: 10 }, (_, j) => [
      rx * (j / 5 - 0.9),
      between(-0.32, 0.32) * rz,
    ]);
    const brightWidth = 0.12,
      darkWidth = -0.055;
    seam(path, brightWidth, 0xb6d2e6);
    seam(path, darkWidth, 0x435e81);
    for (const j of [2, 5, 7]) {
      const [u, v] = path[j],
        sign = j === 5 ? -1 : 1;
      seam(
        [
          [
            u,
            v +
              (sign > 0 ? brightWidth : darkWidth) *
                (1 - j / (path.length - 1)),
          ],
          [u + 0.05 * rx, sign * 0.52 * rz],
          [u + 0.18 * rx, sign * 0.63 * rz],
          [u + 0.24 * rx, sign * 0.92 * rz],
        ],
        0.031 * sign,
        0xc8deee,
      );
    }
  }
}

// ── The oratory on the island ───────────────────────────────────────
// Octagonal, with pinnacles, gables over its eight windows and a stone
// spire; the door looks at the bridge.
{
  const [x, , z] = island,
    y = islandTop,
    phase = Math.atan2(outward[2], outward[0]) - Math.PI / 8,
    oct = (h, r) => ring(x, y + h, z, r, 8, phase);
  loft(
    [
      oct(0, 5.2),
      oct(0.8, 5.2),
      oct(0.8, 4.6),
      oct(10, 4.6),
      oct(10, 4.85),
      oct(10.5, 4.85),
    ],
    (j) =>
      j === 2 || j === 4 || j === 1
        ? white
        : j === 0
          ? mix(stone, moss, 0.45)
          : stone,
  );
  loft(
    [
      oct(10.5, 3.9),
      oct(17.5, 2.5),
      oct(17.5, 2.8),
      oct(17.9, 2.8),
      oct(17.9, 2.4),
      oct(24.5, 1.05),
      oct(24.5, 1.3),
      oct(24.8, 1.3),
      oct(24.8, 1),
      [[x, y + 30, z]],
    ],
    (j) =>
      j === 2 || j === 6 ? white : j === 1 || j === 5 ? grey : spireStone,
  );
  pinnacle(x, y + 28, z, 0.12, 3.6, 0, pale);

  // Crockets up the edges of the spire.
  for (const [y0, r0, y1, r1] of [
    [10.5, 3.9, 17.5, 2.5],
    [17.9, 2.4, 24.5, 1.05],
  ])
    for (let e = 0; e < 8; e++) {
      const a = phase + (e * tau) / 8,
        out = [Math.cos(a), 0, Math.sin(a)];
      for (const t of [0.25, 0.5, 0.75]) {
        const p = add(
            [x, y + y0 + (y1 - y0) * t, z],
            scale(out, r0 + (r1 - r0) * t + 0.05),
          ),
          k = 0.2;
        loft(
          [
            ring(p[0], p[1], p[2], k, 4, a),
            [add(p, add(scale(out, k * 1.4), [0, k * 2.6, 0]))],
          ],
          spireStone,
          { bottom: true },
        );
      }
    }
  const base = oct(0, 4.6),
    top = oct(10.5, 4.85);
  for (let i = 0; i < 8; i++) {
    const p0 = base[i],
      p1 = base[(i + 1) % 8],
      wall = wallFrame(p0, p1),
      mid = wall.length / 2;
    if (dot(wall.n, outward) > 0.99) {
      onWall(wall, stone, lancet(2.4, 2.2), mid, 0.8, layer.frame);
      onWall(wall, pale, lancet(2.0, 2.0), mid, 0.8, layer.pane);
      onWall(wall, 0x3a2f2c, lancet(1.5, 1.8), mid, 0.8, layer.detail);
      tracery(wall, mid, 5.6, 1.5, 3.2);
    } else tracery(wall, mid, 3.4, 1.7, 5.2);

    // The gable over the window, on the cornice.
    const t0 = top[i],
      t1 = top[(i + 1) % 8],
      g = wallFrame(t0, t1),
      gf = {
        U: g.U,
        W: scale(g.n, -1),
        at: (u, yy, v) =>
          add(
            add(t0, scale(g.U, u)),
            add([0, yy - y - 10.5, 0], scale(g.n, -v)),
          ),
      };
    extrude(
      gf,
      [
        [0.35, y + 10.5],
        [g.length - 0.35, y + 10.5],
        [g.length / 2, y + 14.2],
      ],
      [[0, 1, 2]],
      0.05,
      0.4,
      (k) => (k === 0 ? stone : white),
      { skip: [0], capColor: stone },
    );

    // A pinnacle over each corner.
    const c = ring(x, y + 10.5, z, 4.3, 8, phase)[i];
    pinnacle(c[0], y + 10.5, c[2], 0.22, 3.4, Math.atan2(c[2] - z, c[0] - x));
  }
  const side = [-outward[2], 0, outward[0]];
  for (const s of [-1, 1]) {
    const m = add(island, add(scale(outward, 7), scale(side, 2.6 * s))),
      l = add(island, add(scale(outward, 4.8), scale(side, 5.6 * s)));
    mourner(
      m[0],
      m[2],
      [outward[0] + side[0] * s * 0.3, outward[2] + side[2] * s * 0.3],
      y,
      `island ${s}`,
    );
    lantern([l[0], y, l[2]], 2.8);
  }
}

// ── The terrace ─────────────────────────────────────────────────────
// Across the lake, a terrace 4.5 m high carries the basilica; a stair in
// a notch of its front climbs from the shore.
const T = 4.5,
  terrace = { x: 36, z0: 104, z1: 180 },
  stairW = 9,
  rise = 0.18,
  tread = 0.34,
  steps = Math.round(T / rise) - 1,
  notch = terrace.z0 + steps * tread;

// A solid standing on its plan, (x, z) corners in order, open below; the
// top is drawn in convex pieces, lists of corner indices.
function prism(plan, pieces, y0, y1, side, top, lid = true) {
  let area = 0;
  plan.forEach(([x, z], i) => {
    const [u, w] = plan[(i + 1) % plan.length];
    area += x * w - u * z;
  });
  const s = Math.sign(area);
  plan.forEach(([x, z], i) => {
    const [u, w] = plan[(i + 1) % plan.length];
    face(
      side,
      [
        [x, y0, z],
        [u, y0, w],
        [u, y1, w],
        [x, y1, z],
      ],
      [s * (w - z), 0, -s * (u - x)],
    );
  });
  if (lid)
    for (const piece of pieces)
      face(
        top,
        piece.map((i) => [plan[i][0], y1, plan[i][1]]),
        [0, 1, 0],
      );
}
{
  const { x, z0, z1 } = terrace;

  // The terrace with the notch of the stair, one solid.
  prism(
    [
      [-x, z0],
      [-stairW, z0],
      [-stairW, notch],
      [stairW, notch],
      [stairW, z0],
      [x, z0],
      [x, z1],
      [-x, z1],
    ],
    [
      [7, 0, 1, 2],
      [2, 3, 6, 7],
      [3, 4, 5, 6],
    ],
    0,
    T,
    0x9aa2b4,
    white,
  );

  // The stair: a column under each step; the edge of the terrace is the
  // last riser. It stands clear of the sides of the notch.
  const f = frame([0, 0, 0], Math.PI / 2),
    zk = (k) => z0 + k * tread,
    yk = (k) => rise * (k + 1),
    outline = [];
  for (let k = 0; k <= steps; k++) outline.push([zk(k), 0]);
  for (let k = steps - 1; k >= 0; k--) {
    outline.push([zk(k + 1), yk(k)]);
    outline.push([zk(k), yk(k)]);
  }
  const index = (p) => outline.findIndex((q) => q[0] === p[0] && q[1] === p[1]),
    pieces = [];
  for (let k = 0; k < steps; k++) {
    const piece = [
      [zk(k + 1), yk(k)],
      [zk(k), yk(k)],
    ];
    if (k > 0) piece.push([zk(k), yk(k - 1)]);
    piece.push([zk(k), 0], [zk(k + 1), 0]);
    pieces.push(piece.map(index));
  }
  extrude(
    f,
    outline,
    pieces,
    -stairW + 0.02,
    stairW - 0.02,
    (i) => {
      const [p, q] = [outline[i], outline[(i + 1) % outline.length]];
      return p[1] === q[1] && p[1] > 0 ? white : 0x9aa2b4;
    },
    { skip: Array.from({ length: steps }, (_, i) => i), capColor: 0x9aa2b4 },
  );

  // Parapets round the top, with capstones, lanterns and pinnacles.
  const rail = (x0, x1, za, zb) =>
    block(x0, x1, T, T + 0.95, za, zb, stone, white);
  const e = 0.05;
  rail(-x + e, -stairW - e, z0 + e, z0 + 0.55);
  rail(stairW + e, x - e, z0 + e, z0 + 0.55);
  rail(-x + 2 * e, -x + 0.55, z0 + 0.55, z1 - e);
  rail(x - 0.55, x - 2 * e, z0 + 0.55, z1 - e);
  rail(-x + 0.55, x - 0.55, z1 - 0.55, z1 - 2 * e);
  const cap = (px, pz, light) => {
    block(
      px - 0.42,
      px + 0.42,
      T + 0.95,
      T + 1.35,
      pz - 0.42,
      pz + 0.42,
      grey,
      white,
      true,
    );
    if (light) lantern([px, T + 1.35, pz]);
    else pinnacle(px, T + 1.35, pz, 0.2, 1.3, 0, grey);
  };
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++)
      cap(s * (stairW + 0.4 + i * 8.9), z0 + 0.25, i % 2 === 0);
    for (let i = 1; i < 8; i++) cap(s * (x - 0.25), z0 + i * 9.5, i % 2 === 0);
  }
  for (const s of [-1, 1])
    mourner(s * 11, z0 + 2.2, [0, -1], T, `terrace ${s}`);
}

// ── The basilica ────────────────────────────────────────────────────
// A nave with two aisles, flying buttresses and a polygonal apse; two
// towers with tall spires on the front, a lantern spire over the nave.
const front = 117.5,
  towerFront = 116,
  aisleStart = 128,
  apseZ = 166,
  naveTop = 24,
  ridge = 35,
  aisleTop = 12,
  aisleInner = 16,
  bays = 7,
  bayZ = (j) => aisleStart + ((apseZ - aisleStart) * j) / bays,
  crossing = [146, 160],
  arm = 22;
const wallAt = (x0, z0, x1, z1, y = T) => wallFrame([x0, y, z0], [x1, y, z1]);

// A string course: a thin ledge along a wall from u0 to u1, open at the
// back, which sinks 3 cm into the wall, white with snow on top.
function ledge(wall, u0, u1, y, out = 0.3, h = 0.32, color = stone) {
  extrude(
    {
      U: wall.n,
      W: wall.U,
      at: (u, yy, v) => add(wall.at(v, yy), scale(wall.n, u)),
    },
    [
      [-0.03, y],
      [out, y],
      [out, y + h],
      [-0.03, y + h],
    ],
    [[0, 1, 2, 3]],
    u0,
    u1,
    (i) => (i === 2 ? white : color),
    { skip: [3] },
  );
}

// A rose window on a wall, centred at (u, y), scaled by k: a pale ring,
// dark glass, twelve spokes of tracery and a crown of jewels.
function roseWindow(wall, u, y, k) {
  const disc = (r, n, color, off) =>
    onWall(
      wall,
      color,
      Array.from({ length: n }, (_, i) => [
        k * r * Math.cos((i * tau) / n),
        k * r * Math.sin((i * tau) / n),
      ]),
      u,
      y,
      off,
    );
  disc(4.1, 32, pale, layer.frame);
  disc(3.5, 32, 0x2f3a5a, layer.pane);
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12,
      c = Math.cos(a),
      sn = Math.sin(a),
      w = 0.12;
    onWall(
      wall,
      pale,
      [
        [0.8 * c - w * sn, 0.8 * sn + w * c],
        [3.5 * c - w * sn, 3.5 * sn + w * c],
        [3.5 * c + w * sn, 3.5 * sn - w * c],
        [0.8 * c + w * sn, 0.8 * sn - w * c],
      ].map(([x, yy]) => [k * x, k * yy]),
      u,
      y,
      layer.detail,
    );
    const ca = a + Math.PI / 12;
    onWall(
      wall,
      0x6f7fa6,
      Array.from({ length: 6 }, (_, j) => [
        k * (2.4 * Math.cos(ca) + 0.45 * Math.cos((j * tau) / 6)),
        k * (2.4 * Math.sin(ca) + 0.45 * Math.sin((j * tau) / 6)),
      ]),
      u,
      y,
      layer.detail,
    );
  }
  disc(0.95, 16, pale, layer.top);
}

// A darker, weathered plinth along the foot of a wall.
function plinthOn(wall, h = 1.3, color = mix(stone, moss, 0.45)) {
  onWall(
    wall,
    color,
    rect(0.06, wall.length - 0.06, 0.02, h),
    0,
    0,
    layer.foot,
  );
}

// Snow lying on a roof: the corners on the roof plane, lifted along n.
function snowOn(corners, n) {
  face(
    white,
    corners.map((p) => add(p, scale(n, 0.01))),
    n,
  );
}

// A frame on the terrace with u along X and v along Z.
const across = { U: [1, 0, 0], W: [0, 0, 1], at: (u, y, v) => [u, T + y, v] };
{
  // Nave and apse: one solid under the snow of the roof.
  extrude(
    across,
    [
      [-8, 0],
      [8, 0],
      [8, naveTop],
      [0, ridge],
      [-8, naveTop],
    ],
    [[3, 4, 0, 1, 2]],
    front,
    apseZ,
    (i) => (i === 2 || i === 3 ? lead : stone),
    { skip: [0], back: false },
  );
  const apse = Array.from({ length: 6 }, (_, k) => {
    const a = (k * Math.PI) / 5;
    return [8 * Math.cos(a), 8 * Math.sin(a)];
  });
  for (let k = 0; k < 5; k++) {
    const [x0, z0] = apse[k],
      [x1, z1] = apse[k + 1],
      p = (x, z, y) => [x, T + y, apseZ + z],
      mid = [(x0 + x1) / 2, 0, (z0 + z1) / 2];
    face(
      stone,
      [p(x0, z0, 0), p(x1, z1, 0), p(x1, z1, naveTop), p(x0, z0, naveTop)],
      mid,
    );
    face(
      lead,
      [p(0, 0, ridge), p(x0, z0, naveTop), p(x1, z1, naveTop)],
      add(mid, [0, 6, 0]),
    );
    const wall = wallAt(x0, apseZ + z0, x1, apseZ + z1);
    plinthOn(wall);
    if (k === 0 || k === 4) {
      tracery(wall, wall.length / 2, 5, 2.3, 13);
      continue;
    }
    tracery(wall, wall.length / 2, 15.8, 2.1, 7);

    // A radiating chapel against the face, under its own pointed roof.
    const c = add(wall.at(wall.length / 2, 0), scale(wall.n, 0.002)),
      pt = (t, y) =>
        add(
          c,
          add(
            scale(wall.U, 2.3 * Math.cos(t)),
            add([0, y, 0], scale(wall.n, 2.3 * Math.sin(t))),
          ),
        ),
      ts = [0, 1, 2, 3, 4].map((i) => (i * Math.PI) / 4),
      apex = add(c, [0, 15, 0]);
    for (let i = 0; i < 4; i++) {
      const [a, b] = [ts[i], ts[i + 1]],
        out = add(
          scale(wall.U, Math.cos((a + b) / 2)),
          scale(wall.n, Math.sin((a + b) / 2)),
        );
      face(warmStone, [pt(a, 0), pt(b, 0), pt(b, 11), pt(a, 11)], out);
      face(lead, [apex, pt(a, 11), pt(b, 11)], add(out, [0, 0.7, 0]));
      if (i === 1 || i === 2) {
        const cw = wallFrame(pt(b, 0), pt(a, 0), out);
        tracery(cw, cw.length / 2, 2.6, 0.95, 6.5);
        plinthOn(cw, 1.1);
      }
    }
    const back = scale(wall.n, -1);
    face(
      warmStone,
      [pt(Math.PI, 0), pt(0, 0), pt(0, 11), pt(Math.PI, 11)],
      back,
    );
    face(warmStone, [apex, pt(0, 11), pt(Math.PI, 11)], back);
    for (const t of [Math.PI / 4, (3 * Math.PI) / 4]) {
      const c = pt(t, 0);
      pinnacle(c[0], T + 10.9, c[2], 0.2, 3, 0, warmStone, true);
    }
  }

  // The aisles lean on the nave.
  for (const s of [-1, 1])
    extrude(
      across,
      [
        [8 * s, 0],
        [aisleInner * s, 0],
        [aisleInner * s, aisleTop],
        [8 * s, aisleInner],
      ],
      [[0, 1, 2, 3]],
      aisleStart,
      crossing[0] - 0.002,
      (i) => (i === 2 ? lead : stone),
      { skip: [0] },
    );
  for (const s of [-1, 1])
    extrude(
      across,
      [
        [8 * s, 0],
        [aisleInner * s, 0],
        [aisleInner * s, aisleTop],
        [8 * s, aisleInner],
      ],
      [[0, 1, 2, 3]],
      crossing[1] + 0.002,
      apseZ,
      (i) => (i === 2 ? lead : stone),
      { skip: [0] },
    );

  // The transept: arms across the nave, each ending in a front with a
  // rose and a portal between buttresses.
  const tw = (crossing[1] - crossing[0]) / 2,
    tc = (crossing[0] + crossing[1]) / 2,
    tridge = naveTop + tw * ((ridge - naveTop) / 8);
  extrude(
    { U: [0, 0, 1], W: [1, 0, 0], at: (u, y, v) => [v, T + y, u] },
    [
      [crossing[0], 0],
      [crossing[1], 0],
      [crossing[1], naveTop],
      [tc, tridge],
      [crossing[0], naveTop],
    ],
    [[3, 4, 0, 1, 2]],
    -arm,
    arm,
    (i) => (i === 2 || i === 3 ? lead : stone),
    { skip: [0] },
  );
  for (const s of [-1, 1]) {
    const tf =
        s > 0
          ? wallAt(arm, crossing[0], arm, crossing[1])
          : wallAt(-arm, crossing[1], -arm, crossing[0]),
      len = 2 * tw;
    plinthOn(tf);
    roseWindow(tf, tw, 15.6, 0.78);
    [
      [5.4, pale],
      [4.6, 0xb7bfcd],
      [3.8, 0x9aa3b5],
    ].forEach(([w, color], i) =>
      onWall(
        tf,
        color,
        lancet(w, 3 - i * 0.15),
        tw,
        0.02,
        layer.frame + 0.002 * i,
      ),
    );
    onWall(tf, 0x3b302d, lancet(2.6, 2.6), tw, 0.02, layer.frame + 0.006);
    ledge(tf, 1.27, len - 1.27, 10.6, 0.3, 0.32, course);
    ledge(tf, 1.27, len - 1.27, 20.4, 0.3, 0.32, course);
    for (const u of [0.05, len - 1.25])
      ledge(tf, u, u + 1.2, 0.02, 1.3, 21.5, warmStone);
    niche(tf, 2.6, 1.2);
    niche(tf, len - 2.6, 1.2);
    for (const u of [-0.9, 0.9]) {
      const c = [
        s * (arm - 0.5),
        T + naveTop + 0.4 * (tw - Math.abs(u) - 0.6) * ((ridge - naveTop) / 8),
        tc + u * (tw - 0.6),
      ];
      pinnacle(c[0], c[1], c[2], 0.3, 3.4, 0, stone, true);
    }
    pinnacle(s * (arm - 0.5), T + tridge - 0.2, tc, 0.35, 4.5, 0, stone, true);

    // Tall lights in the side walls of the arm, beyond the aisle.
    for (const [z, out] of [
      [crossing[0], -1],
      [crossing[1], 1],
    ]) {
      const [xa, xb] =
          s > 0 === out < 0 ? [aisleInner + 0.5, arm] : [arm, aisleInner + 0.5],
        wall = wallAt(s * xa, z, s * xb, z);
      tracery(wall, wall.length / 2, 3, 2.3, 9);
      tracery(wall, wall.length / 2, 14.5, 2.1, 6.5);
    }
  }
  for (const side of [-1, 1]) {
    const n = unit([0, 1, (side * (ridge - naveTop)) / 8]),
      y = (dz) => T + tridge - ((ridge - naveTop) / 8) * dz;
    snowOn(
      [0.08, tw * 0.55].flatMap((dz, i) =>
        (i ? [arm - 0.1, -arm + 0.1] : [-arm + 0.1, arm - 0.1]).map((x) => [
          x,
          y(dz),
          tc + side * dz,
        ]),
      ),
      n,
    );
  }

  // Snow on the upper part of the roofs, a little above the lead.
  for (const s of [-1, 1]) {
    const nave = unit([(s * (ridge - naveTop)) / 8, 1, 0]),
      roof = (x) => T + ridge - ((ridge - naveTop) / 8) * x;
    snowOn(
      [0.08, 4.4].flatMap((x, i) =>
        (i ? [apseZ - 0.1, front + 0.1] : [front + 0.1, apseZ - 0.1]).map(
          (z) => [s * x, roof(x), z],
        ),
      ),
      nave,
    );
    const aisle = unit([s * 0.5, 1, 0]),
      low = (x) => T + aisleInner - 0.5 * (x - 8);
    for (const [za, zb] of [
      [aisleStart + 0.1, crossing[0] - 0.1],
      [crossing[1] + 0.1, apseZ - 0.1],
    ])
      snowOn(
        [8.1, 12.2].flatMap((x, i) =>
          (i ? [zb, za] : [za, zb]).map((z) => [s * x, low(x), z]),
        ),
        aisle,
      );
  }

  // Piers, flying buttresses and pinnacles along the aisles.
  for (const s of [-1, 1])
    for (let j = 1; j < bays; j++) {
      const z = bayZ(j);
      if (z > crossing[0] - 1 && z < crossing[1] + 1) continue;
      block(
        Math.min(s * aisleInner, s * 19),
        Math.max(s * aisleInner, s * 19),
        T,
        T + 22,
        z - 0.7,
        z + 0.7,
        warmStone,
        white,
      );
      pinnacle(s * 17.5, T + 22, z, 0.5, 7.5, 0, warmStone);

      // A statue in a niche on the pier, and a gargoyle above it.
      niche(
        s > 0
          ? wallAt(19, z - 0.7, 19, z + 0.7)
          : wallAt(-19, z + 0.7, -19, z - 0.7),
        0.7,
        7.5,
        0.8,
      );

      extrude(
        {
          U: [s, 0, 0],
          W: [0, 0, 1],
          at: (u, y, v) => [s * (19 + u), T + y, v],
        },
        [
          [-0.03, 16.6],
          [1.2, 16.85],
          [1.2, 17.05],
          [-0.03, 17.3],
        ],
        [[0, 1, 2, 3]],
        z - 0.17,
        z + 0.17,
        (i) => (i === 2 ? white : 0x7d8290),
        { skip: [3] },
      );
      const fly = {
          U: [s, 0, 0],
          W: [0, 0, 1],
          at: (u, y, v) => [s * u, T + y, v],
        },
        us = Array.from({ length: 9 }, (_, i) => 8 + i);
      web(
        fly,
        us,
        (u) => 23.5 - ((u - 8) / 8) * 4,
        (u) => 18.3 + 3.2 * Math.sin((((16 - u) / 8) * Math.PI) / 2),
        z - 0.4,
        z + 0.4,
        (i) => (i >= us.length && i < 2 * us.length - 1 ? white : pale),
        { open: [0, 1] },
      );

      // The lower tier of flying buttresses, over the aisle roof.
      web(
        fly,
        us,
        (u) => 17.8 - ((u - 8) / 8) * 3.2,
        (u) => 13.4 + 3.2 * Math.sin((((16 - u) / 8) * Math.PI) / 2),
        z - 0.35,
        z + 0.35,
        (i) => (i >= us.length && i < 2 * us.length - 1 ? white : pale),
        { open: [0, 1] },
      );
    }

  // Windows of the aisles and the clerestory.
  for (const s of [-1, 1])
    for (let j = 0; j < bays; j++) {
      const z0 = bayZ(j),
        z1 = bayZ(j + 1),
        outer =
          s > 0
            ? wallAt(aisleInner, z0, aisleInner, z1)
            : wallAt(-aisleInner, z1, -aisleInner, z0),
        upper = s > 0 ? wallAt(8, z0, 8, z1) : wallAt(-8, z1, -8, z0);
      if (z1 > crossing[0] && z0 < crossing[1]) continue;
      tracery(outer, outer.length / 2, 2.4, 2.5, 7.2);
      plinthOn(outer);
      tracery(upper, upper.length / 2, aisleInner + 1, 2.4, 5.8);
    }

  // Balustrades along the eaves of the nave and the aisles: a cornice,
  // small posts and a rail, broken by the transept and the piers.
  function balustrade(x, y, za, zb, s) {
    if (zb - za < 1) return;
    const out = s * 0.6;
    ledge(
      s > 0 ? wallAt(x, za, x, zb, y) : wallAt(x, zb, x, za, y),
      0.02,
      zb - za - 0.02,
      0,
      0.6,
      0.5,
      course,
    );
    const xp = x + out / 2,
      count = Math.floor((zb - za - 0.3) / 0.5);
    for (let k = 0; k <= count; k++) {
      const z = za + 0.15 + ((zb - za - 0.3) * k) / count;
      block(
        xp - 0.07,
        xp + 0.07,
        y + 0.49,
        y + 1.15,
        z - 0.07,
        z + 0.07,
        pale,
        pale,
        false,
        false,
      );
    }
    block(
      xp - 0.17,
      xp + 0.17,
      y + 1.15,
      y + 1.3,
      za + 0.05,
      zb - 0.05,
      pale,
      white,
      true,
    );
  }
  for (const s of [-1, 1]) {
    balustrade(
      s * 8,
      T + naveTop - 0.6,
      aisleStart + 0.3,
      crossing[0] - 0.3,
      s,
    );
    balustrade(s * 8, T + naveTop - 0.6, crossing[1] + 0.3, apseZ - 0.3, s);
    const stops = [
      aisleStart,
      ...Array.from({ length: bays - 1 }, (_, j) => bayZ(j + 1)),
      apseZ,
    ].filter((z) => z < crossing[0] || z > crossing[1]);
    for (let i = 0; i + 1 < stops.length; i++) {
      const za = stops[i] + (i ? 0.75 : 0.2),
        zb = stops[i + 1] - (i + 2 < stops.length ? 0.75 : 0.2);
      if (stops[i] < crossing[0] && stops[i + 1] > crossing[1]) {
        balustrade(
          s * aisleInner,
          T + aisleTop - 0.6,
          za,
          crossing[0] - 0.2,
          s,
        );
        balustrade(
          s * aisleInner,
          T + aisleTop - 0.6,
          crossing[1] + 0.2,
          zb,
          s,
        );
      } else balustrade(s * aisleInner, T + aisleTop - 0.6, za, zb, s);
    }
  }

  // The front: porch, rose and gallery.
  const face0 = wallAt(-8, front, 8, front);
  masonry(face0, stone, 24, true, 4.6);
  extrude(
    across,
    [
      [-4.6, 0],
      [4.6, 0],
      [4.6, 8.5],
      [0, 12],
      [-4.6, 8.5],
    ],
    [[3, 4, 0, 1, 2]],
    front - 2,
    front,
    (i) => (i === 2 || i === 3 ? white : stone),
    { skip: [0] },
  );
  const pf = wallAt(-4.6, front - 2, 4.6, front - 2);
  [
    [7.6, pale],
    [6.6, 0xb7bfcd],
    [5.6, 0x9aa3b5],
    [4.6, 0x7f889c],
  ].forEach(([w, color], i) =>
    onWall(pf, color, lancet(w, 3.6 - i * 0.15), 4.6, 0, 0.002 + 0.002 * i),
  );
  onWall(pf, 0x3b302d, lancet(3.4, 3.1), 4.6, 0, 0.01);
  onWall(pf, 0x9aa3b5, lancet(1.5, 0, 3), 4.6, 9.4, layer.frame);
  pinnacle(0, T + 11.8, front - 1, 0.3, 1.7, 0, stone, true);
  for (const s of [-1, 1]) pinnacle(s * 4.25, T + 8.5, front - 1, 0.32, 4.2);

  roseWindow(face0, 8, 18.8, 1);
  for (let i = 0; i < 5; i++) niche(face0, 8 + (i - 2) * 1.9, 24.2);
  for (const sx of [-1, 1])
    pinnacle(
      sx * 4,
      T + ridge - 1.375 * 4 - 0.3,
      front + 0.4,
      0.35,
      4.2,
      0,
      stone,
      true,
    );
  ledge(face0, 0.02, 15.98, 14, 0.3, 0.32, course);
  ledge(face0, 0.02, 15.98, 23.3, 0.3, 0.32, course);
  niche(face0, 1.7, 1.2);
  niche(face0, 14.3, 1.2);
  plinthOn(face0);
  pinnacle(0, T + ridge - 0.4, front + 0.6, 0.4, 5, 0, stone, true);

  // The towers: square to 32 m, an octagonal belfry, then the spire.
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? 8 : -20,
      x1 = x0 + 12,
      cx = s * 14,
      cz = towerFront + 6,
      top = 32;
    block(x0, x1, T, T + top, towerFront, aisleStart, warmStone, white);
    const tf = wallAt(x0, towerFront, x1, towerFront),
      side =
        s > 0
          ? wallAt(x1, towerFront, x1, aisleStart)
          : wallAt(x0, aisleStart, x0, towerFront);
    for (const w of [tf, side]) {
      masonry(w, warmStone, 32, true);
      for (const u of [3.25, 8.75]) {
        tracery(w, u, 13, 1.5, 5.5);
        tracery(w, u, 22.5, 1.5, 5.5);
        for (const y of [19.2, 28.7]) roseWindow(w, u, y, 0.18);
      }
      tracery(w, 6, 13, 2.4, 7);
      tracery(w, 6, 22.5, 2.4, 7);
    }
    [
      [4.4, pale],
      [3.6, 0xa4adbe],
      [2.8, 0x858fa3],
    ].forEach(([w, color], i) =>
      onWall(tf, color, lancet(w, 2.6), 6, 0, layer.frame + 0.002 * i),
    );
    onWall(tf, 0x3b302d, lancet(2, 2.3), 6, 0, layer.frame + 0.006);
    for (const y of [11.4, 21.3, 31]) {
      if (s > 0) ledge(tf, 0.02, 10.53, y, 0.3, 0.32, course);
      else ledge(tf, 1.47, 11.98, y, 0.3, 0.32, course);
      ledge(side, 1.47, 10.53, y, 0.3, 0.32, course);
    }
    for (const u of s > 0 ? [2.2, 9.7] : [2.3, 9.8]) niche(tf, u, 1.2);
    for (const u of [3.2, 6, 8.8]) niche(tf, u, 6.9);
    plinthOn(tf);
    plinthOn(side);

    // Buttresses at the outer corners.
    const butt = (f, v0, v1) =>
      extrude(
        f,
        [
          [0, 0],
          [1.5, 0],
          [1.5, 22],
          [0, 25],
        ],
        [[0, 1, 2, 3]],
        v0,
        v1,
        (i) => (i === 2 ? white : stone),
        { skip: [0] },
      );
    const fz = {
      U: [0, 0, -1],
      W: [1, 0, 0],
      at: (u, y, v) => [v, T + y, towerFront - u],
    };
    butt(fz, s > 0 ? x1 - 1.45 : x0 + 0.05, s > 0 ? x1 - 0.05 : x0 + 1.45);
    const fx = {
      U: [s, 0, 0],
      W: [0, 0, 1],
      at: (u, y, v) => [s > 0 ? x1 + u : x0 - u, T + y, v],
    };
    butt(fx, towerFront + 0.05, towerFront + 1.45);
    butt(fx, aisleStart - 1.45, aisleStart - 0.05);

    for (const [px, pz] of [
      [x0 + 0.9, towerFront + 0.9],
      [x1 - 0.9, towerFront + 0.9],
      [x0 + 0.9, aisleStart - 0.9],
      [x1 - 0.9, aisleStart - 0.9],
    ])
      pinnacle(px, T + top, pz, 0.55, 7.5);
    const oct = (h, r) => ring(cx, T + h, cz, r, 8, Math.PI / 8);
    belfry(cx, cz, T + top, 5, 12, warmStone);

    // An openwork tier: tall dark lights between corner pinnacles.
    loft(
      [
        oct(top + 12.6, 4),
        oct(top + 21, 4),
        oct(top + 21, 4.3),
        oct(top + 21.5, 4.3),
      ],
      (j) => (j === 2 ? white : warmStone),
    );
    const tier = oct(top + 12.6, 4);
    for (let i = 0; i < 8; i++) {
      const w = wallFrame(tier[i], tier[(i + 1) % 8]);
      onWall(w, pale, lancet(2.2, 4.6), w.length / 2, 1.2, layer.frame);
      onWall(w, 0x161b2b, lancet(1.7, 4.4), w.length / 2, 1.35, layer.pane);
      const c = ring(cx, 0, cz, 4.85, 8, Math.PI / 8)[i];
      pinnacle(
        c[0],
        T + top + 12.6,
        c[2],
        0.26,
        5.2,
        Math.PI / 8 + (i * tau) / 8,
        warmStone,
      );
    }
    spire(cx, cz, T + top + 21.5, 3.8, 30);
  }

  // The crossing tower over the nave: a lantern of tall lights between
  // pinnacles, and a spire of its own.
  const cz = (crossing[0] + crossing[1]) / 2;
  belfry(0, cz, T + 28, 4.4, 16, stone, 3.5);
  for (let i = 0; i < 8; i++) {
    const c = ring(0, 0, cz, 4.25, 8, Math.PI / 8)[i];
    pinnacle(
      c[0],
      T + 44.6,
      c[2],
      0.28,
      5.5,
      Math.PI / 8 + (i * tau) / 8,
      stone,
    );
  }
  spire(0, cz, T + 44.6, 3.6, 24);
}

// An octagonal belfry from y to y + h: dark lights on every face and a
// cornice of snow. lights rise from y + from.
function belfry(cx, cz, y, r, h, color, from = 2.2) {
  const oct = (yy, rr) => ring(cx, yy, cz, rr, 8, Math.PI / 8);
  loft(
    [oct(y, r), oct(y + h, r), oct(y + h, r + 0.4), oct(y + h + 0.6, r + 0.4)],
    (j) => (j === 2 ? white : color),
  );
  const base = oct(y, r);
  for (let i = 0; i < 8; i++) {
    const w = wallFrame(base[i], base[(i + 1) % 8]);
    onWall(
      w,
      pale,
      lancet(2.4, h - from - 3.8),
      w.length / 2,
      from,
      layer.frame,
    );
    onWall(
      w,
      0x161b2b,
      lancet(1.8, h - from - 4),
      w.length / 2,
      from + 0.2,
      layer.pane,
    );
  }
}

// An octagonal spire from y, radius r at the foot and h high: two snowy
// collars, crockets climbing the eight edges and a finial.
function spire(cx, cz, y, r, h) {
  const oct = (yy, rr) => ring(cx, yy, cz, rr, 8, Math.PI / 8),
    rad = (t) => r * (1 - t);
  loft(
    [
      oct(y, r),
      oct(y + h * 0.35, rad(0.35)),
      oct(y + h * 0.35, rad(0.35) + 0.35),
      oct(y + h * 0.37, rad(0.35) + 0.35),
      oct(y + h * 0.37, rad(0.37)),
      oct(y + h * 0.7, rad(0.7)),
      oct(y + h * 0.7, rad(0.7) + 0.25),
      oct(y + h * 0.715, rad(0.7) + 0.25),
      oct(y + h * 0.715, rad(0.715)),
      [[cx, y + h, cz]],
    ],
    (j) =>
      j === 2 || j === 6 ? white : j === 1 || j === 5 ? grey : spireStone,
  );
  const tip = y + h * 0.9;
  pinnacle(cx, tip, cz, rad(0.9) * 0.6, h * 0.1 + 2.5, Math.PI / 8, pale);

  // Crockets: small leaves of stone up each edge.
  for (let e = 0; e < 8; e++) {
    const a = Math.PI / 8 + (e * tau) / 8,
      out = [Math.cos(a), 0, Math.sin(a)];
    for (let k = 1; k < 9; k++) {
      const t = k / 10;
      if (Math.abs(t - 0.36) < 0.04 || Math.abs(t - 0.7) < 0.04) continue;
      const p = add([cx, y + h * t, cz], scale(out, rad(t) + 0.05)),
        s = 0.16 + 0.12 * (1 - t);
      loft(
        [
          ring(p[0], p[1], p[2], s, 4, a),
          [add(p, add(scale(out, s * 1.4), [0, s * 2.6, 0]))],
        ],
        spireStone,
        { bottom: true },
      );
    }
  }

  // Gabled lucarnes on four faces, low on the spire.
  const y0 = y + h * 0.12,
    apothem = rad(0.12 + 2.4 / h / 2) * Math.cos(Math.PI / 8);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2,
      n = [Math.cos(a), 0, Math.sin(a)],
      side2 = [-n[2], 0, n[0]],
      base = add([cx, 0, cz], scale(n, apothem)),
      lf = {
        U: side2,
        W: n,
        at: (u, yy, v) =>
          add(base, add(scale(side2, u), add([0, yy, 0], scale(n, v)))),
      };
    extrude(
      lf,
      [
        [-0.6, y0],
        [0.6, y0],
        [0.6, y0 + 1.4],
        [0, y0 + 2.3],
        [-0.6, y0 + 1.4],
      ],
      [[3, 4, 0, 1, 2]],
      -0.9,
      0.45,
      (k) => (k === 2 || k === 3 ? white : stone),
      { front: false, capColor: stone },
    );
    onWall(
      { n, at: (u, yy) => add(base, add(scale(side2, u - 0.6), [0, yy, 0])) },
      0x161b2b,
      lancet(0.6, 0.6, 2),
      0.6,
      y0 + 0.25,
      0.46,
    );
  }
}

// ── Houses ──────────────────────────────────────────────────────────
// Tall narrow houses with steep gables, their fronts to the lake, to the
// square or to the street. Each one is placed only where its footprint,
// eaves included, keeps clear of the others and of the open spaces.
const facades = [
    0x898591, 0x807980, 0x78717b, 0x8490a9, 0x77839d, 0x687694, 0x96a0b5,
    0x636e88, 0x706972, 0x606981,
  ],
  slates = [0x48536b, 0x3f4960, 0x515b72, 0x56566a, 0x434d5e],
  doors = [0x3a2f2c, 0x2f3446, 0x45352b, 0x3d2a2a];
const placed = [];

// Convex footprints overlap unless an edge of one separates them.
function overlap(a, b) {
  for (const poly of [a, b])
    for (let i = 0; i < poly.length; i++) {
      const [p, q] = [poly[i], poly[(i + 1) % poly.length]],
        n = [q[1] - p[1], p[0] - q[0]],
        span = (pts) => pts.map(([x, z]) => x * n[0] + z * n[1]);
      const [sa, sb] = [span(a), span(b)];
      if (
        Math.max(...sa) <= Math.min(...sb) ||
        Math.max(...sb) <= Math.min(...sa)
      )
        return false;
    }
  return true;
}

// Spaces kept free: the lake and its shore, the terrace, the square, the
// street to the gate and the ring of the walls.
const reserved = [
  rect(-38, 38, 100, 182),
  rect(-15, 15, -26, 26),
  rect(-6.5, 6.5, -80, -20),
];

function fits(footprint) {
  for (const [x, z] of footprint) {
    const r = Math.hypot(x - C[0], z - C[2]);
    if (r < lakeR + 7 || r > wallR - 5.5) return false;
  }
  if (reserved.some((area) => overlap(area, footprint))) return false;
  return !placed.some((other) => overlap(other, footprint));
}

// The frame of a building at (x, z) with its front towards dir, if its
// footprint, ex across and ez deep on either side, fits; else null.
function site(x, z, dir, ex, ez, ahead = 0) {
  const f = unit([dir[0], 0, dir[2]]),
    a = Math.atan2(f[0], -f[2]),
    fr = frame([x, 0, z], a),
    footprint = [
      fr.at(-ex, 0, -ez - ahead),
      fr.at(ex, 0, -ez - ahead),
      fr.at(ex, 0, ez),
      fr.at(-ex, 0, ez),
    ].map(([px, , pz]) => [px, pz]);
  if (!fits(footprint)) return null;
  placed.push(footprint);
  return { f, a, fr };
}

// The four walls of a box in a building frame, seen from outside: front,
// right, back and left, each from its left corner.
function sides(fr, f, hw, hd) {
  const c = (u, v) => fr.at(u, 0, v);
  return [
    wallFrame(c(-hw, -hd), c(hw, -hd), f),
    wallFrame(c(hw, -hd), c(hw, hd), fr.U),
    wallFrame(c(hw, hd), c(-hw, hd), scale(f, -1)),
    wallFrame(c(-hw, hd), c(-hw, -hd), scale(fr.U, -1)),
  ];
}

// A window that may be lit, on a snowy sill.
function paneOn(wall, u, y, ww, hh, trim, chanceLit = 0.18, sill = true) {
  if (sill)
    onWall(
      wall,
      white,
      rect(-ww / 2 - 0.22, ww / 2 + 0.22, 0, 0.13),
      u,
      y - 0.3,
      layer.frame,
    );
  if (random() < chanceLit) {
    const light = pick(warms);
    window(wall, u, y, ww, hh, light, mix(light, trim, 0.5));
  } else window(wall, u, y, ww, hh, glass, trim);
}

// A slender tower house under a steep pyramid of lead, white at the
// top; the tallest end in a needle.
function towerHouse(x, z, dir, name, w) {
  chance(name);
  const needle = random() < 0.35,
    n = Math.floor(between(needle ? 6 : 4, needle ? 9 : 7)),
    h = 0.6 + n * 3.1 + 0.4,
    s = site(x, z, dir, w / 2 + 0.75, w / 2 + 0.75);
  if (!s) return false;
  const { f, a, fr } = s,
    wallColor = pick(facades),
    trim = mix(wallColor, 0xb8c3d6, 0.45),
    course = mix(wallColor, 0x5f6678, 0.3),
    roofColor = pick(slates),
    hw = w / 2,
    corners = [
      fr.at(-hw, 0, -hw),
      fr.at(hw, 0, -hw),
      fr.at(hw, 0, hw),
      fr.at(-hw, 0, hw),
    ].map(([px, , pz]) => [px, pz]);
  prism(corners, [[0, 1, 2, 3]], 0, h, wallColor, wallColor, false);
  const [cx, , cz] = fr.at(0, 0, 0),
    sq = (y, r) => ring(cx, y, cz, r * Math.SQRT2, 4, a + Math.PI / 4),
    tall = w * (needle ? 3.4 : 1.9);
  loft(
    [
      sq(h, hw + 0.6),
      sq(h + 0.3, hw + 0.6),
      sq(h + 0.3, hw + 0.1),
      sq(h + 0.3 + tall * 0.6, (hw + 0.1) * 0.4),
      [[cx, h + 0.3 + tall, cz]],
    ],
    (j) => (j === 3 ? white : j === 0 ? course : j === 1 ? white : roofColor),
    { bottom: true },
  );
  pinnacle(cx, h + 0.3 + tall * 0.92, cz, 0.12, tall * 0.08 + 1.4, a, pale);
  for (const [u, v] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    const c = fr.at(u * (hw + 0.36), 0, v * (hw + 0.36));
    pinnacle(c[0], h + 0.3, c[2], 0.17, 2.4, a, course);
  }
  sides(fr, f, hw, hw).forEach((wall, i) => {
    masonry(wall, wallColor, h);
    onWall(
      wall,
      mix(wallColor, moss, 0.45),
      rect(0.06, w - 0.06, 0.02, 0.7),
      0,
      0,
      layer.foot,
    );
    for (const u of [0.07, w - 0.49])
      ledge(wall, u, u + 0.42, 0.72, 0.14, h - 1.1, course);
    for (let k = 0; k < n; k++) {
      const y = 0.6 + k * 3.1 + (k ? 0.7 : 0.5);
      if (k && k % 2 === 0)
        ledge(wall, 0.5, w - 0.5, 0.6 + k * 3.1 + 0.1, 0.16, 0.2, course);
      if (i === 0 && k === 0) continue;
      for (const du of w > 5.1 ? [-1.05, 1.05] : [0])
        if (random() < 0.8) paneOn(wall, w / 2 + du, y, 0.7, k ? 2 : 1.7, trim);
    }
  });
  const front = sides(fr, f, hw, hw)[0];
  onWall(front, trim, lancet(1.7, 1.6), w / 2, 0.02, layer.frame);
  onWall(front, pick(doors), lancet(1.25, 1.5), w / 2, 0.02, layer.pane);
  return true;
}

// A palazzo: arcades on the ground floor, lit shops behind some of them,
// pairs of lights above, a crenellated parapet round the flat roof and
// two turrets over the front.
function palazzo(x, z, dir, name, w, d) {
  chance(name);
  const n = Math.floor(between(3, 5)),
    storey = 3.6,
    h = 0.8 + n * storey,
    s = site(x, z, dir, w / 2 + 0.6, d / 2 + 0.45);
  if (!s) return false;
  const { f, a, fr } = s,
    wallColor = pick(facades.slice(0, 7)),
    trim = mix(wallColor, 0xb8c3d6, 0.5),
    course = mix(wallColor, 0x5f6678, 0.3),
    plinth = mix(wallColor, moss, 0.45),
    hw = w / 2,
    hd = d / 2,
    corners = [
      fr.at(-hw, 0, -hd),
      fr.at(hw, 0, -hd),
      fr.at(hw, 0, hd),
      fr.at(-hw, 0, hd),
    ].map(([px, , pz]) => [px, pz]);
  prism(corners, [[0, 1, 2, 3]], 0, h, wallColor, white);
  const walls = sides(fr, f, hw, hd),
    lf = (wall) => ({
      U: wall.U,
      W: wall.n,
      at: (u, y, v) => add(wall.at(u, y), scale(wall.n, v)),
    });

  for (const wall of walls) masonry(wall, wallColor, h);

  // The parapet and its merlons, clear of each other at the corners.
  const top = h,
    rim = [
      [walls[0], 0.05, w - 0.05],
      [walls[2], 0.05, w - 0.05],
      [walls[1], 0.5, d - 0.5],
      [walls[3], 0.5, d - 0.5],
    ];
  for (const [wall, u0, u1] of rim) {
    cube(lf(wall), u0, u1, top, top + 0.7, -0.45, -0.05, wallColor, white);
    const count = Math.floor((u1 - u0) / 1.2);
    for (let k = 0; k < count; k++) {
      const u = u0 + ((k + 0.5) * (u1 - u0)) / count;
      cube(
        lf(wall),
        u - 0.3,
        u + 0.3,
        top + 0.69,
        top + 1.3,
        -0.42,
        -0.08,
        wallColor,
        white,
      );
    }
  }

  // Turrets on the roof, over the two front corners.
  for (const side of [-1, 1]) {
    const [tx, , tz] = fr.at(side * (hw - 1.6), 0, -hd + 1.6),
      rim2 = (y, r) => ring(tx, y, tz, r, 8, a);
    loft(
      [
        rim2(top, 1),
        rim2(top + 4.2, 1),
        rim2(top + 4.2, 1.25),
        rim2(top + 4.5, 1.25),
        rim2(top + 4.5, 1.05),
        [[tx, top + 9.5, tz]],
      ],
      (j) => (j === 3 ? white : j >= 4 ? pick(slates) : wallColor),
    );
    const base = rim2(top, 1);
    for (let i = 0; i < 8; i += 2) {
      const wall = wallFrame(base[i], base[(i + 1) % 8]);
      if (random() < 0.3)
        onWall(
          wall,
          pick(warms),
          lancet(0.35, 1.1, 2),
          wall.length / 2,
          1.6,
          layer.frame,
        );
      else
        onWall(
          wall,
          glass,
          lancet(0.35, 1.1, 2),
          wall.length / 2,
          1.6,
          layer.frame,
        );
    }
  }

  // Arcades on the front, pairs of lights above, string courses.
  const front = walls[0],
    bays = Math.max(3, Math.round(w / 2.6)),
    bay = w / bays;
  for (let b = 0; b < bays; b++) {
    const u = (b + 0.5) * bay,
      lit = random() < 0.4;
    onWall(front, trim, lancet(bay - 0.5, 2.0), u, 0.02, layer.frame);
    if (lit)
      onWall(front, pick(warms), lancet(bay - 0.9, 1.9), u, 0.02, layer.pane);
    else onWall(front, 0x252a38, lancet(bay - 0.9, 1.9), u, 0.02, layer.pane);
    for (let k = 1; k < n; k++) {
      const y = 0.8 + k * storey + 0.8;
      onWall(front, white, rect(-0.95, 0.95, 0, 0.13), u, y - 0.3, layer.frame);
      for (const du of [-0.45, 0.45])
        paneOn(front, u + du, y, 0.5, 2.1, trim, 0.2, false);
    }
    if (b)
      ledge(front, b * bay - 0.18, b * bay + 0.18, 0.02, 0.22, h - 0.4, course);
  }
  for (let k = 1; k < n; k++)
    ledge(front, 0.05, w - 0.05, 0.8 + k * storey + 0.05, 0.2, 0.22, course);
  for (const wall of walls)
    onWall(
      wall,
      plinth,
      rect(0.06, wall.length - 0.06, 0.02, 0.6),
      0,
      0,
      layer.foot,
    );
  for (const wall of [walls[1], walls[3], walls[2]])
    for (let k = 0; k < n; k++) {
      const count = Math.max(2, Math.floor(wall.length / 2.6));
      for (let c = 0; c < count; c++)
        if (random() < 0.75)
          paneOn(
            wall,
            ((c + 0.5) * wall.length) / count,
            0.8 + k * storey + 0.8,
            0.9,
            2.1,
            trim,
          );
    }
  return true;
}

// A small chapel among the houses: tall walls between buttresses, a great
// window and a rose on the front, a lantern spire on the ridge.
function chapel(x, z, dir, name, w, d) {
  chance(name);
  const h = 9,
    s = 1.55,
    o = 0.35,
    t = 0.78,
    site0 = site(x, z, dir, w / 2 + 1.2, d / 2 + 0.45);
  if (!site0) return false;
  const { f, a, fr } = site0,
    wallColor = pick([0x888591, 0x8490a9, 0x96a0b5, 0x77839d]),
    roofColor = pick(slates),
    trim = mix(wallColor, 0xb8c3d6, 0.5),
    course = mix(wallColor, 0x5f6678, 0.3),
    apex = h + (w / 2) * s + t;
  extrude(
    fr,
    [
      [-w / 2, 0],
      [w / 2, 0],
      [w / 2, h],
      [w / 2 + o, h - o * s],
      [w / 2 + o, h - o * s + t],
      [0, apex],
      [-w / 2 - o, h - o * s + t],
      [-w / 2 - o, h - o * s],
      [-w / 2, h],
    ],
    [
      [0, 1, 2, 8],
      [8, 2, 4, 5, 6],
      [2, 3, 4],
      [8, 6, 7],
    ],
    -d / 2,
    d / 2,
    (i) =>
      i === 4 || i === 5
        ? roofColor
        : i === 1 || i === 8
          ? wallColor
          : mix(roofColor, 0x1c2130, 0.35),
    { skip: [0], capColor: wallColor },
  );
  for (const side of [-1, 1]) {
    const nrm = unit(add(scale(fr.U, side * s), [0, 1, 0])),
      at = (u, v) =>
        add(fr.at(side * u, h + t + (w / 2 - u) * s, v), scale(nrm, 0.01));
    face(
      white,
      [
        at(0.06, -d / 2 + 0.08),
        at((w / 2 + o) * 0.45, -d / 2 + 0.08),
        at((w / 2 + o) * 0.45, d / 2 - 0.08),
        at(0.06, d / 2 - 0.08),
      ],
      nrm,
    );
  }
  const walls = sides(fr, f, w / 2, d / 2),
    front = walls[0];
  for (const wall of walls) masonry(wall, wallColor, h);
  tracery(
    front,
    w / 2,
    3.1,
    2.4,
    6,
    random() < 0.5 ? pick(warms) : glass,
    trim,
  );
  onWall(
    front,
    0x2f3a5a,
    Array.from({ length: 12 }, (_, i) => [
      1.1 * Math.cos((i * tau) / 12),
      1.1 * Math.sin((i * tau) / 12),
    ]),
    w / 2,
    h + 1.9,
    0.01,
  );
  onWall(front, trim, lancet(1.6, 1.5), w / 2, 0.02, layer.frame);
  onWall(front, pick(doors), lancet(1.2, 1.4), w / 2, 0.02, layer.pane);
  for (const wall of walls)
    onWall(
      wall,
      mix(wallColor, moss, 0.45),
      rect(0.06, wall.length - 0.06, 0.02, 0.8),
      0,
      0,
      layer.foot,
    );

  // Buttresses and tall lights along the sides.
  for (const wall of [walls[1], walls[3]]) {
    const count = Math.max(3, Math.round(d / 3.2)),
      step = d / count;
    for (let c = 0; c <= count; c++) {
      const u = Math.min(d - 0.36, Math.max(0.36, c * step));
      ledge(wall, u - 0.3, u + 0.3, 0.02, 0.7, h - 1.4, course);
      if (c < count)
        tracery(
          wall,
          (c + 0.5) * step,
          2.4,
          1.1,
          5.2,
          random() < 0.3 ? pick(warms) : glass,
          trim,
        );
    }
  }

  // Pinnacles on the gable, and the lantern spire on the ridge.
  for (const side of [-1, 1]) {
    const c = fr.at(side * (w / 2 + o - 0.2), 0, -d / 2 + 0.25);
    pinnacle(
      c[0],
      h - o * s + t + 0.2 * s - 0.05,
      c[2],
      0.2,
      3,
      a,
      course,
      true,
    );
  }
  const tip = fr.at(0, 0, -d / 2 + 0.25);
  pinnacle(tip[0], apex - 0.6, tip[2], 0.22, 2.8, a, course);
  const [lx, , lz] = fr.at(0, 0, -d / 2 + 2.6),
    oct = (y, rr) => ring(lx, y, lz, rr, 8, a + Math.PI / 8);
  loft(
    [
      oct(apex - 1.4, 0.85),
      oct(apex + 1.8, 0.85),
      oct(apex + 1.8, 1.05),
      oct(apex + 2.1, 1.05),
      oct(apex + 2.1, 0.8),
      [[lx, apex + 8, lz]],
    ],
    (j) => (j === 2 ? white : j >= 4 ? spireStone : wallColor),
  );
  return true;
}

// A house at (x, z) with its front towards dir; false if it does not fit.
function house(x, z, dir, name, { floors = [3, 5], back = true, size } = {}) {
  chance(name);
  const [w, d] = size ?? [between(6, 8.6), between(8.5, 11.5)],
    n = Math.floor(between(floors[0], floors[1] + 1)),
    storey = 3.1,
    h = 0.6 + n * storey + 0.4,
    pointed = random() < 0.3,
    s = pointed ? between(2.1, 2.6) : between(1.45, 1.9),
    o = 0.35,
    t = Math.max(0.78, o * s + 0.15);
  const f = unit([dir[0], 0, dir[2]]),
    a = Math.atan2(f[0], -f[2]),
    fr = frame([x, 0, z], a),
    ex = w / 2 + o + 0.45,
    footprint = [
      fr.at(-ex, 0, -d / 2 - 0.45),
      fr.at(ex, 0, -d / 2 - 0.45),
      fr.at(ex, 0, d / 2 + 0.45),
      fr.at(-ex, 0, d / 2 + 0.45),
    ].map(([px, , pz]) => [px, pz]);
  if (!fits(footprint)) return false;
  placed.push(footprint);

  // Each house has its own stone, roof and trim.
  const wallColor = pick(facades),
    roofColor = pick(slates),
    plinth = mix(wallColor, moss, between(0.3, 0.6)),
    course = mix(wallColor, 0x5f6678, between(0.2, 0.35)),
    trim = mix(wallColor, 0xb8c3d6, 0.45),
    apex = h + (w / 2) * s + t,
    roofY = (u) => h + t + (w / 2 - Math.abs(u)) * s,
    outline = [
      [-w / 2, 0],
      [w / 2, 0],
      [w / 2, h],
      [w / 2 + o, h - o * s],
      [w / 2 + o, h - o * s + t],
      [0, apex],
      [-w / 2 - o, h - o * s + t],
      [-w / 2 - o, h - o * s],
      [-w / 2, h],
    ];
  extrude(
    fr,
    outline,
    [
      [0, 1, 2, 8],
      [8, 2, 4, 5, 6],
      [2, 3, 4],
      [8, 6, 7],
    ],
    -d / 2,
    d / 2,
    (i) =>
      i === 4 || i === 5
        ? roofColor
        : i === 1 || i === 8
          ? wallColor
          : mix(roofColor, 0x1c2130, 0.35),
    { skip: [0], capColor: wallColor },
  );

  // Snow on the upper half of both slopes, a little above the slates.
  for (const side of [-1, 1]) {
    const nrm = unit(add(scale(fr.U, side * s), [0, 1, 0])),
      at = (u, v) => add(fr.at(side * u, roofY(u), v), scale(nrm, 0.01)),
      [u0, u1, v0, v1] = [
        0.06,
        (w / 2 + o) * 0.42,
        -d / 2 + 0.08,
        d / 2 - 0.08,
      ];
    face(white, [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], nrm);
  }

  // Windows: dark glass, a few still lit, on a snowy sill.
  const pane = (wall, u, y, ww, hh) => {
    onWall(
      wall,
      white,
      rect(-ww / 2 - 0.22, ww / 2 + 0.22, 0, 0.13),
      u,
      y - 0.3,
      layer.frame,
    );
    if (random() < 0.18) {
      const light = pick(warms);
      window(wall, u, y, ww, hh, light, mix(light, trim, 0.5));
    } else window(wall, u, y, ww, hh, glass, trim);
  };
  const corner = (u, v) => fr.at(u, 0, v),
    frontWall = wallFrame(corner(-w / 2, -d / 2), corner(w / 2, -d / 2), f),
    backWall = wallFrame(
      corner(w / 2, d / 2),
      corner(-w / 2, d / 2),
      scale(f, -1),
    ),
    right = wallFrame(corner(w / 2, -d / 2), corner(w / 2, d / 2), fr.U),
    left = wallFrame(
      corner(-w / 2, d / 2),
      corner(-w / 2, -d / 2),
      scale(fr.U, -1),
    );

  for (const wall of [backWall, left, right]) masonry(wall, wallColor, h);

  // A darker plinth, weathered at the foot of every wall.
  for (const wall of [frontWall, backWall, left, right])
    onWall(
      wall,
      plinth,
      rect(0.06, wall.length - 0.06, 0.02, 0.7),
      0,
      0,
      layer.foot,
    );

  // Pilasters at the front corners, string courses between the floors.
  ledge(frontWall, 0.03, 0.5, 0.02, 0.25, h - 0.6, course);
  ledge(frontWall, w - 0.5, w - 0.03, 0.02, 0.25, h - 0.6, course);
  for (const wall of [left, right])
    ledge(wall, 0.1, d - 0.1, h - 0.95, 0.22, 0.3, course);
  const balcony = n >= 3 && random() < 0.3,
    oriel = !balcony && n >= 3 && random() < 0.3;
  masonry(frontWall, wallColor, h, false, oriel || balcony ? 1.8 : 0);
  const columns = Math.max(2, Math.floor((w - 1) / 2));
  for (const [wall, isFront] of [
    [frontWall, true],
    [backWall, false],
  ]) {
    for (let k = 0; k < n; k++) {
      const y = 0.6 + k * storey + (k ? 0.7 : 0.5);
      for (let c = 0; c < columns; c++) {
        const u = ((c + 0.5) * w) / columns;
        if (isFront && k === 0 && Math.abs(u - w / 2) < 1.7) continue;
        if (
          isFront &&
          oriel &&
          (k === 1 || k === 2) &&
          Math.abs(u - w / 2) < 1.6
        )
          continue;
        if (isFront || back || random() < 0.55)
          pane(wall, u, y, 0.95, k ? 2.1 : 1.8);
      }
      if (!k) continue;
      const yc = 0.6 + k * storey + 0.15;
      if (!isFront)
        onWall(wall, course, rect(0.05, w - 0.05, 0, 0.18), 0, yc, layer.foot);
      else if (!(balcony && k === 2))
        ledge(wall, 0.52, w - 0.52, yc, 0.18, 0.22, course);
    }

    // The gable: a tall window and an oculus.
    pane(wall, w / 2, h + 0.4, 1.1, Math.min(2.6, (w / 2) * s * 0.55));
    const r = 0.38;
    onWall(
      wall,
      trim,
      Array.from({ length: 8 }, (_, i) => [
        r * Math.cos((i * tau) / 8),
        r * Math.sin((i * tau) / 8),
      ]),
      w / 2,
      h + (w / 2) * s * 0.72,
      layer.frame,
    );
  }

  // The door in the middle of the front, up a stone step.
  const lf = {
    U: frontWall.U,
    W: f,
    at: (u, y, v) => add(frontWall.at(u, y), scale(f, v)),
  };
  onWall(frontWall, trim, lancet(1.9, 1.7), w / 2, 0.02, layer.frame);
  onWall(frontWall, pick(doors), lancet(1.4, 1.6), w / 2, 0.02, layer.pane);
  cube(
    lf,
    w / 2 - 1.1,
    w / 2 + 1.1,
    0,
    0.2,
    0.035,
    0.63,
    plinth,
    mix(plinth, white, 0.5),
  );

  // A lantern on an iron bracket beside the door.
  if (random() < 0.45) {
    const u = w / 2 + (random() < 0.5 ? -1.45 : 1.45);
    ledge(frontWall, u - 0.15, u + 0.15, 2.3, 0.5, 0.08, iron);
    extrude(
      lf,
      [
        [u - 0.11, 2.37],
        [u + 0.11, 2.37],
        [u + 0.11, 2.7],
        [u - 0.11, 2.7],
      ],
      [[0, 1, 2, 3]],
      0.17,
      0.41,
      lamp,
      { skip: [0, 2], capColor: lamp },
    );
    const c = lf.at(u, 2.7, 0.29);
    loft(
      [ring(c[0], 2.7, c[2], 0.2, 4, a + Math.PI / 4), [[c[0], 2.95, c[2]]]],
      iron,
      {
        bottom: true,
      },
    );
  }

  // A balcony with a stone parapet on the second floor.
  if (balcony) {
    const y = 0.6 + 2 * storey;
    ledge(frontWall, w / 2 - 1.3, w / 2 + 1.3, y - 0.05, 0.75, 0.2, course);
    cube(
      lf,
      w / 2 - 1.25,
      w / 2 + 1.25,
      y + 0.14,
      y + 1.05,
      0.6,
      0.72,
      trim,
      white,
    );
    for (const u of [w / 2 - 1.25, w / 2 + 1.13])
      cube(lf, u, u + 0.12, y + 0.14, y + 1.05, 0.04, 0.598, trim, white);
  }

  // An oriel over the door: two floors of glass on a stone corbel.
  if (oriel) {
    const y0 = 0.6 + storey + 0.1,
      y1 = 0.6 + 3 * storey - 0.4,
      [u0, u1] = [w / 2 - 1, w / 2 + 1];
    cube(lf, u0, u1, y0, y1, 0.002, 0.8, wallColor, white, []);
    extrude(
      {
        U: f,
        W: frontWall.U,
        at: (u, y, v) => add(frontWall.at(v, y), scale(f, u)),
      },
      [
        [0.002, y0 - 0.002],
        [0.002, y0 - 0.9],
        [0.8, y0 - 0.002],
      ],
      [[0, 1, 2]],
      u0 + 0.1,
      u1 - 0.1,
      course,
    );
    const face1 = wallFrame(lf.at(u0, 0, 0.8), lf.at(u1, 0, 0.8), f);
    for (let k = 0; k < 2; k++)
      paneOn(face1, 1, y0 + 0.55 + k * storey, 0.8, 1.8, trim, 0.35);
    for (const [p0, p1, nn] of [
      [lf.at(u1, 0, 0.8), lf.at(u1, 0, 0.002), frontWall.U],
      [lf.at(u0, 0, 0.002), lf.at(u0, 0, 0.8), scale(frontWall.U, -1)],
    ]) {
      const sw = wallFrame(p0, p1, nn);
      for (let k = 0; k < 2; k++)
        paneOn(sw, 0.4, y0 + 0.55 + k * storey, 0.3, 1.5, trim, 0.35);
    }
  }

  // Side windows along the depth, string courses and corner pilasters,
  // and now and then a lantern on the wall.
  const along = Math.max(2, Math.floor(d / 2.6));
  for (const wall of [left, right, backWall]) {
    // The back wall has its courses already, with its windows.
    for (let k = 1; wall !== backWall && k < n; k++)
      onWall(
        wall,
        course,
        rect(0.5, wall.length - 0.5, 0, 0.18),
        0,
        0.6 + k * storey + 0.15,
        layer.foot,
      );
    for (const u of [0.06, wall.length - 0.45])
      onWall(wall, course, rect(u, u + 0.39, 0.72, h - 1), 0, 0, layer.foot);
  }
  if (random() < 0.3) {
    const wall = random() < 0.5 ? left : right,
      u = (Math.floor(along / 2) * d) / along,
      sf = {
        U: wall.U,
        W: wall.n,
        at: (uu, y, v) => add(wall.at(uu, y), scale(wall.n, v)),
      };
    ledge(wall, u - 0.15, u + 0.15, 3.0, 0.5, 0.08, iron);
    extrude(
      sf,
      [
        [u - 0.11, 3.07],
        [u + 0.11, 3.07],
        [u + 0.11, 3.4],
        [u - 0.11, 3.4],
      ],
      [[0, 1, 2, 3]],
      0.17,
      0.41,
      lamp,
      { skip: [0, 2], capColor: lamp },
    );
    const c = sf.at(u, 3.4, 0.29);
    loft(
      [
        ring(
          c[0],
          3.4,
          c[2],
          0.2,
          4,
          Math.atan2(wall.U[2], wall.U[0]) + Math.PI / 4,
        ),
        [[c[0], 3.65, c[2]]],
      ],
      iron,
      {
        bottom: true,
      },
    );
  }
  for (const wall of [left, right])
    for (let k = 0; k < n; k++)
      for (let c = 0; c < along; c++)
        if (random() < 0.8)
          pane(
            wall,
            ((c + 0.5) * d) / along,
            0.6 + k * storey + 0.7,
            0.85,
            1.9,
          );

  // A chimney on one slope, and a finial over the front gable.
  const side = random() < 0.5 ? -1 : 1,
    cu = side * w * 0.25,
    cv = between(-d / 4, d / 4),
    roofAt = h + (w / 2 - Math.abs(cu) - 0.4) * s;
  cube(
    fr,
    cu - 0.4,
    cu + 0.4,
    roofAt - 0.3,
    apex + 0.6,
    cv - 0.5,
    cv + 0.5,
    course,
    white,
    [0, 2],
  );
  cube(
    fr,
    cu - 0.5,
    cu + 0.5,
    apex + 0.6,
    apex + 0.85,
    cv - 0.6,
    cv + 0.6,
    mix(course, 0x1c2130, 0.3),
    white,
    [],
  );
  if (pointed || random() < 0.55) {
    const tip = fr.at(0, 0, -d / 2 + 0.25);
    pinnacle(tip[0], apex - 0.6, tip[2], 0.2, 2.5, a, wallColor);
  }
  if (pointed)
    for (const sd of [-1, 1]) {
      const c = fr.at(sd * (w / 2 + o - 0.2), 0, -d / 2 + 0.25);
      pinnacle(
        c[0],
        h - o * s + t + 0.2 * s - 0.05,
        c[2],
        0.18,
        2.2,
        a,
        course,
        true,
      );
    }

  // Shed dormers on the slopes, with a window under a snowy top.
  for (const sd of [-1, 1]) {
    if (random() > 0.6) continue;
    const vd = between(-d / 2 + 1.5, d / 2 - 1.5);
    if (sd === side && Math.abs(vd - cv) < 1.4) continue;
    const uf = w / 2 - 0.55,
      y1 = roofY(uf) + 1.2,
      ub = uf - 1.5 / s;
    extrude(
      fr,
      [
        [sd * uf, roofY(uf) - 0.3],
        [sd * uf, y1],
        [sd * ub, y1],
      ],
      [[0, 1, 2]],
      vd - 0.65,
      vd + 0.65,
      (i) => (i === 1 ? white : wallColor),
      { capColor: wallColor, skip: [2] },
    );
    const dw = wallFrame(
      fr.at(sd * uf, 0, sd > 0 ? vd - 0.65 : vd + 0.65),
      fr.at(sd * uf, 0, sd > 0 ? vd + 0.65 : vd - 0.65),
      scale(fr.U, sd),
    );
    if (random() < 0.25)
      window(dw, 0.65, roofY(uf) + 0.22, 0.55, 0.75, pick(warms), trim);
    else window(dw, 0.65, roofY(uf) + 0.22, 0.55, 0.75, glass, trim);
  }
  return true;
}

// Two landmarks on the quays, each with a different silhouette.
function lakeside(x, z, clock) {
  const r = clock ? 6 : 9,
    n = clock ? 8 : 12,
    h = clock ? 27 : 13;
  if (!site(x, z, [0, 0, -1], r + 0.8, r + 0.8))
    throw Error("Quay site occupied");
  const tier = (y, radius) => ring(x, y, z, radius, n, Math.PI / n);
  const profile = [
    [0, r + 0.45],
    [1, r + 0.45],
    [1, r],
    [h - 1, r],
    [h - 1, r + 0.45],
    [h, r + 0.45],
    [h, r],
    [h + 6, r],
    [h + 6, r + 0.5],
    [h + 6.6, r + 0.5],
  ];
  const facade = clock ? slate : grey;
  const colors = [
    grey,
    white,
    facade,
    stone,
    pale,
    white,
    course,
    grey,
    white,
    white,
  ];
  loft(
    profile.map(([y, a]) => tier(y, a)),
    (j) => colors[j],
  );
  const corners = tier(0, r),
    abovePlinth = tier(1, r);
  for (let i = 0; i < n; i++) {
    const wall = wallFrame(corners[i], corners[(i + 1) % n]),
      u = wall.length / 2;
    masonry(
      wallFrame(abovePlinth[i], abovePlinth[(i + 1) % n]),
      facade,
      h - 2,
      true,
    );
    for (let y = 2; y + 6.8 < h - 1; y += 8)
      tracery(wall, u, y, 2.7, 6.8, i % 3 === 0 ? lamp : glass);
    if (clock && i % 2 === 1) dial(wall, u, h + 3);
    else
      for (const s of [-1, 1])
        tracery(
          wall,
          u + s * 0.93,
          h + 0.6,
          1.5,
          4.8,
          clock ? glass : 0x89bcd3,
        );
    const [px, , pz] = corners[i];
    pinnacle(px, h + 6.6, pz, 0.28, clock ? 5 : 3);
  }
  const y = h + 6.6;
  if (clock) {
    loft(
      [
        tier(y, 4.9),
        tier(y + 3, 3.2),
        tier(y + 4, 3.2),
        tier(y + 4, 3.5),
        tier(y + 4.3, 3.5),
        tier(y + 12, 1),
        tier(y + 12.4, 1),
        [[x, y + 18, z]],
      ],
      (j) => [lead, stone, pale, white, slate, lamp, grey][j],
    );
  } else {
    // Copper ribs alternate with the deep blue panels of the dome.
    const rows = Array.from({ length: 9 }, (_, k) => {
      const a = (k * Math.PI) / 18;
      return Array.from({ length: 48 }, (_, i) => {
        const b = ((Math.floor(i / 2) + (i % 2) * 0.09) * tau) / 24,
          rr = 8 * Math.cos(a);
        return [
          x + rr * Math.cos(b),
          y + 8 * Math.sin(a),
          z + rr * Math.sin(b),
        ];
      });
    });
    loft(rows, (_, i) => (i % 2 ? 0x354b6a : 0xbca778));
    const top = rows.at(-1)[0][1];
    loft(
      [
        ring(x, top, z, 1.15, 12),
        ring(x, top + 2, z, 1.15, 12),
        ring(x, top + 2, z, 1.45, 12),
        [[x, top + 5, z]],
      ],
      (j) => [lamp, pale, lead][j],
    );
  }
}

// The hands are white and share one plane; the hub covers their feet.
function dial(wall, u, y) {
  const point = (a, r) => [r * Math.sin(a), r * Math.cos(a)];
  for (const [r, color, off] of [
    [2.22, pale, 0.002],
    [2.08, iron, 0.004],
    [1.69, lamp, 0.006],
    [1.62, 0x29365a, 0.008],
    [0.32, lamp, 0.012],
  ])
    onWall(
      wall,
      color,
      Array.from({ length: 48 }, (_, i) => point((i * tau) / 48, r)),
      u,
      y,
      off,
    );
  for (let i = 0; i < 24; i++) {
    const a = (i * tau) / 24;
    onWall(
      wall,
      i % 2 ? grey : lamp,
      [
        point(a - 0.032, 1.76),
        point(a + 0.032, 1.76),
        point(a, i % 2 ? 1.87 : 2.04),
      ],
      u,
      y,
      0.006,
    );
  }
  for (const [a, r] of [
    [-0.93, 1.15],
    [0.85, 1.56],
  ])
    onWall(
      wall,
      white,
      [point(a - 1.57, 0.11), point(a, r), point(a + 1.57, 0.11)],
      u,
      y,
      0.01,
    );
}

// Snow-capped lancets, with alternating voussoirs on both elevations. Under a
// roof (covered) the arches are open above and closed on the piers, so that
// each has one flat opening.
function arcade(f, count, span, spring, rise, depth, base, covered = false) {
  const half = span / 2,
    top = spring + rise + 0.85,
    pier = span * 0.2;
  const curve = (u) =>
    spring +
    rise * Math.sqrt(1 - Math.abs(u / half) * 0.65 - (u / half) ** 2 * 0.35);
  const us = Array.from({ length: 17 }, (_, i) => half * (i / 8 - 1));
  for (let i = 0; i <= count; i++) {
    const u = (i - count / 2) * (span + pier);
    cube(f, u - pier / 2, u + pier / 2, base, top, -depth, depth, grey, white);
    for (const s of [-1, 1]) {
      const [x, , z] = f.at(u, 0, s * (depth + 0.43));
      const shaft = (y, r) => ring(x, y, z, r, 8);
      loft(
        [
          shaft(base, 0.4),
          shaft(base + 0.6, 0.4),
          shaft(base + 0.85, 0.23),
          shaft(spring - 0.5, 0.23),
          shaft(spring, 0.42),
        ],
        (j) => (j === 2 ? stone : pale),
      );
    }
    if (count === 1) {
      for (const s of [-1, 1]) {
        const panel = wallFrame(
          f.at(u, 0, s * depth),
          f.at(u + 1, 0, s * depth),
          scale(f.W, s),
        );
        tracery(panel, 0, spring + 0.4, 1.12, 4.1, glass, pale);
        for (const y of [spring, top - 1, top - 0.22])
          onWall(
            panel,
            pale,
            rect(-pier / 2, pier / 2, 0, 0.19),
            0,
            y,
            layer.frame,
          );
      }
    }
    const [x, , z] = f.at(u, 0, 0);
    pinnacle(
      x,
      count === 1 ? top : top + 0.4,
      z,
      pier * 0.34,
      count === 1 ? 7 : 2.6,
    );
    if (i === count) break;
    const center = u + (span + pier) / 2;
    web(
      { ...f, at: (a, y, v) => f.at(center + a, y, v) },
      us,
      () => top,
      curve,
      -depth + 0.04,
      depth - 0.04,
      slate,
      { open: covered ? [] : [0, 1], skipTop: covered },
    );
    for (const s of [-1, 1]) {
      const wall = wallFrame(
        f.at(center, 0, s * (depth - 0.04)),
        f.at(center + 1, 0, s * (depth - 0.04)),
        scale(f.W, s),
      );
      for (let k = 1; k < us.length; k++) {
        const a = us[k - 1],
          b = us[k];
        onWall(
          wall,
          k % 2 ? pale : stone,
          [
            [a, curve(a)],
            [b, curve(b)],
            [b, curve(b) + 0.48],
            [a, curve(a) + 0.48],
          ],
          0,
          0,
          0.01,
        );
      }
      onWall(
        wall,
        lamp,
        [
          [0, -0.32],
          [0.19, 0],
          [0, 0.32],
          [-0.19, 0],
        ],
        0,
        spring + rise + 0.37,
        layer.frame,
      );
      if (count === 1) {
        onWall(
          wall,
          white,
          rect(-half, half, 0, 0.11),
          0,
          top - 0.11,
          layer.foot,
        );
        for (const sign of [-1, 1]) {
          const u = sign * half * 0.76;
          for (const [r, color, off] of [
            [0.67, pale, 0.01],
            [0.56, iron, 0.02],
            [0.23, lamp, 0.03],
          ])
            onWall(
              wall,
              color,
              Array.from({ length: 12 }, (_, i) => [
                r * Math.cos((i * tau) / 12),
                r * Math.sin((i * tau) / 12),
              ]),
              u,
              top - 1,
              off,
            );
        }
      }
    }
  }
}

lakeside(-40, 20, true);
lakeside(45, 21, false);
arcade(frame([0, 0, -23], 0), 1, 7.6, 5.5, 5, 1, pave);
if (site(-19, 3, [1, 0, 0], 11, 3.1)) {
  const f = frame([-19, 0, 3], Math.PI / 2);
  for (const v of [-2, 2])
    arcade(frame(f.at(0, 0, v), Math.PI / 2), 4, 4, 3.8, 2.5, 0.5, 0, true);
  cube(f, -10, 10, 7.15, 7.55, -2.6, 2.6, course, white, []);
}

{
  // Round the square, then along the street to the gate: straight rows
  // from a corner, along a direction, the fronts towards facing.
  // Which kind of building, its size, and how far it reaches across.
  function kind(depth, grand) {
    const roll = random();
    if (roll < (grand ? 0.3 : 0.1)) {
      const w = between(11, 14);
      return {
        type: "palazzo",
        w,
        d: Math.min(depth[1] + 1, between(10, 12)),
        ex: w / 2 + 0.6,
      };
    }
    if (roll < (grand ? 0.42 : 0.25)) {
      const w = between(4.6, 5.6);
      return { type: "tower", w, d: w, ex: w / 2 + 0.75 };
    }
    if (roll < (grand ? 0.45 : 0.29)) {
      const w = between(7, 8);
      return { type: "chapel", w, d: between(12, 13.5), ex: w / 2 + 1.2 };
    }
    const w = between(5.8, 8.4);
    return { type: "house", w, d: between(...depth), ex: w / 2 + 0.85 };
  }

  function build(b, p, dir, name, floors, back) {
    if (b.type === "palazzo") return palazzo(p[0], p[2], dir, name, b.w, b.d);
    if (b.type === "tower") return towerHouse(p[0], p[2], dir, name, b.w);
    if (b.type === "chapel") return chapel(p[0], p[2], dir, name, b.w, b.d);
    return house(p[0], p[2], dir, name, { floors, back, size: [b.w, b.d] });
  }

  function line(start, along, facing, length, prefix, floors) {
    let pos = 0,
      i = 0;
    while (pos < length) {
      const name = `${prefix} ${i++}`;
      chance(name);
      const b = kind([8.5, 11], true),
        half = b.ex;
      if (pos + 2 * half > length) break;
      const p = add(
        add(start, scale(along, pos + half)),
        scale(facing, -b.d / 2),
      );
      build(b, p, facing, name, floors, true);
      pos += 2 * half;
    }
  }
  for (const s of [-1, 1]) {
    line([s * 15.6, 0, -25], [0, 0, 1], [-s, 0, 0], 47, `square ${s}`, [4, 5]);
    line([s * 7, 0, -27], [0, 0, -1], [-s, 0, 0], 48, `street ${s}`, [3, 4]);
  }

  // The quay round the lake, then streets that wind out to the walls and
  // lanes that wander round the city between them. Every street is kept
  // free as it is laid out; the houses line both sides, fronts to the
  // street, and the blocks between them close in courtyards.
  const lanes = [],
    squares = [];
  const keep = (pts, half) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [p, q] = [pts[i], pts[i + 1]],
        d = unit([q[0] - p[0], 0, q[1] - p[1]]),
        n = [-d[2] * half, d[0] * half],
        e = [d[0] * 0.6, d[2] * 0.6];
      reserved.push([
        [p[0] - e[0] + n[0], p[1] - e[1] + n[1]],
        [q[0] + e[0] + n[0], q[1] + e[1] + n[1]],
        [q[0] + e[0] - n[0], q[1] + e[1] - n[1]],
        [p[0] - e[0] - n[0], p[1] - e[1] - n[1]],
      ]);
    }
  };
  const around = (r, from, to, step = 2) => {
    const pts = [];
    for (let deg = from; deg <= to; deg += step) {
      const t = (deg * Math.PI) / 180;
      pts.push([C[0] + r(t) * Math.cos(t), C[2] + r(t) * Math.sin(t)]);
    }
    return pts;
  };
  const outwards = (deg, phase, r0 = 44, r1 = 124) => {
    const pts = [];
    for (let r = r0; r <= r1; r += 4) {
      const t =
        (deg * Math.PI) / 180 +
        (4 * Math.sin(r / 16 + phase) + 0.8 * Math.sin(r / 7 + 2 * phase)) / r;
      pts.push([C[0] + r * Math.cos(t), C[2] + r * Math.sin(t)]);
    }
    return pts;
  };

  // Streets out from the quay, bending as they go; two branch off the
  // middle lanes instead.
  const spokes = [
    [-58, 0.4, 44],
    [-24, 2.1, 44],
    [12, 4.2, 44],
    [168, 1.3, 44],
    [204, 3.4, 44],
    [236, 5.1, 44],
    [-41, 0.9, 64],
    [190, 2.7, 90],
    [26, 3.9, 90],
  ];
  for (const [deg, phase, r0] of spokes)
    lanes.push({ pts: outwards(deg, phase, r0), half: 3, floors: [3, 5] });

  // Lanes round the city in arcs from one street to the next, each at its
  // own distance and with its own bends, so that the blocks are uneven.
  const breaks = [-80, -58, -24, 12, 40, 75, 105, 140, 168, 204, 236, 260];
  [
    [61, 1.2, [3, 5]],
    [88.5, 1.5, [2, 4]],
    [119, 0.5, [2, 3]],
  ].forEach(([R, jog, floors], k) => {
    for (let j = 0; j + 1 < breaks.length; j++) {
      const mid = ((breaks[j] + breaks[j + 1]) * Math.PI) / 360,
        mx = C[0] + R * Math.cos(mid),
        mz = C[2] + R * Math.sin(mid);
      if (Math.abs(mx) < 40 && mz > 98) continue;
      chance(`arc ${k} ${j}`);
      const base = R + between(-jog, jog),
        amp = between(0.3, 1) * jog,
        phase = random() * tau,
        waves = Math.floor(between(3, 7));
      lanes.push({
        pts: around(
          (t) => base + amp * Math.sin(waves * t + phase),
          breaks[j] - 1,
          breaks[j + 1] + 1,
          2,
        ),
        half: k < 2 ? 2.8 : 2.6,
        floors,
      });
    }
  });
  for (const lane of lanes) keep(lane.pts, lane.half);

  // Small squares where some of the lanes cross.
  for (const [deg, r] of [
    [-24, 66],
    [168, 90],
    [12, 112],
    [236, 64],
  ]) {
    const t = (deg * Math.PI) / 180,
      c = [C[0] + r * Math.cos(t), C[2] + r * Math.sin(t)];
    reserved.push(
      Array.from({ length: 8 }, (_, i) => [
        c[0] + 8 * Math.cos((i * tau) / 8),
        c[1] + 8 * Math.sin((i * tau) / 8),
      ]),
    );
    squares.push(c);
  }

  // A row of buildings along one side of a street, from its first point.
  function front(pts, side, half, prefix, floors, depth = [7, 10]) {
    const lengths = [0];
    for (let i = 1; i < pts.length; i++)
      lengths.push(
        lengths[i - 1] +
          Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]),
      );
    const total = lengths.at(-1),
      at = (s) => {
        let i = 1;
        while (i < pts.length - 1 && lengths[i] < s) i++;
        const [p, q] = [pts[i - 1], pts[i]],
          t = (s - lengths[i - 1]) / (lengths[i] - lengths[i - 1]),
          d = unit([q[0] - p[0], 0, q[1] - p[1]]);
        return {
          p: [p[0] + (q[0] - p[0]) * t, 0, p[1] + (q[1] - p[1]) * t],
          n: [-d[2] * side, 0, d[0] * side],
        };
      };
    let s0 = 0,
      i = 0;
    while (s0 < total) {
      const name = `${prefix} ${i++}`;
      chance(name);
      const b = kind(depth, false);
      if (s0 + 2 * b.ex > total) break;
      const { p, n } = at(s0 + b.ex),
        c = add(
          p,
          scale(n, half + 0.6 + b.d / 2 + (b.type === "tower" ? 0.75 : 0.45)),
        );
      if (build(b, c, scale(n, -1), name, floors, false))
        s0 += 2 * b.ex + (b.type === "house" ? 3.5 : 0.05) + random() * 0.3;
      else s0 += 1.2;
    }
  }
  front(
    around(() => 40, -80, 260),
    -1,
    3.8,
    "quay",
    [4, 5],
    [8, 11],
  );
  lanes.forEach(({ pts, half, floors }, k) => {
    for (const side of [-1, 1])
      front(pts, side, half, `lane ${k} ${side}`, floors);
  });
}

// ── The square ──────────────────────────────────────────────────────
// Swept paving on the square and along the street to the gate, a votive
// column in the middle and lanterns at the corners.
prism(
  [
    [-15, -25],
    [-4.8, -25],
    [-4.8, -73],
    [4.8, -73],
    [4.8, -25],
    [15, -25],
    [15, 22],
    [-15, 22],
  ],
  [
    [1, 2, 3, 4],
    [6, 7, 0, 1, 4, 5],
  ],
  0,
  pave,
  0x8a8790,
  0xb9b6b3,
);

// Joints of darker stone across the paving, in large squares: long ones
// along Z, short ones between them, clear by 2 mm.
const joint = (k) => -14 + k * 4.6;
for (let i = 0; i < 7; i++)
  block(
    joint(i) - 0.15,
    joint(i) + 0.15,
    pave,
    pave + 0.02,
    -24.6,
    21.6,
    0x7a7880,
  );
for (let i = 0; i < 11; i++)
  for (let k = -1; k < 7; k++)
    block(
      k < 0 ? -14.6 : joint(k) + 0.152,
      k < 6 ? joint(k + 1) - 0.152 : 14.6,
      pave,
      pave + 0.02,
      -23 + i * 4.4 - 0.15,
      -23 + i * 4.4 + 0.15,
      0x7a7880,
    );

// Stone benches and a well on the square.
for (const [x, z, along] of [
  [-9.5, 8, false],
  [9.5, 8, false],
  [-9.5, 15.5, false],
  [9.5, 15.5, false],
  [-4.5, -17, true],
  [4.5, -17, true],
]) {
  const [hx, hz] = along ? [0.95, 0.3] : [0.3, 0.95],
    [lx, lz] = along ? [0.75, 0] : [0, 0.75];
  for (const s of [-1, 1])
    block(
      x + s * lx - 0.16,
      x + s * lx + 0.16,
      pave - 0.01,
      0.45,
      z + s * lz - 0.16,
      z + s * lz + 0.16,
      0x8f8c92,
      0x8f8c92,
      false,
      false,
    );
  block(x - hx, x + hx, 0.45, 0.55, z - hz, z + hz, 0xa8a5a6, white, true);
}
{
  const [x, z] = [-7, 1.5],
    oct = (y, r) => ring(x, y, z, r, 8, Math.PI / 8);
  loft(
    [oct(pave - 0.01, 1.15), oct(0.9, 1.15), oct(0.9, 0.85), oct(0.78, 0.85)],
    (j) => (j === 1 ? white : j === 2 ? 0x8f8c92 : 0xa8a5a6),
  );
  for (const s of [-1, 1])
    block(
      x + s * 0.95 - 0.07,
      x + s * 0.95 + 0.07,
      0.89,
      2.4,
      z - 0.07,
      z + 0.07,
      iron,
      iron,
      false,
      false,
    );
  block(x - 1.07, x + 1.07, 2.4, 2.5, z - 0.09, z + 0.09, iron, white, true);
  loft([ring(x, 2.5, z, 0.25, 4, Math.PI / 4), [[x, 2.9, z]]], iron, {
    bottom: true,
  });
}

for (const [x, z] of [
  [-13.5, -23.5],
  [13.5, -23.5],
  [-13.5, 20.5],
  [13.5, 20.5],
  [-3.6, -38],
  [3.6, -50],
  [-3.6, -62],
])
  lantern([x, pave, z]);

// The votive column: steps, a niche stage with gables, a slender shaft
// and a lantern crowned by a crescent.
{
  const [x, z] = [0, -9],
    oct = (y, r) => ring(x, y, z, r, 8, Math.PI / 8);
  loft(
    [
      oct(pave, 3.4),
      oct(0.36, 3.4),
      oct(0.36, 2.8),
      oct(0.66, 2.8),
      oct(0.66, 2.2),
      oct(0.96, 2.2),
      oct(0.96, 1.5),
      oct(3.6, 1.5),
      oct(3.6, 1.75),
      oct(3.9, 1.75),
    ],
    (j) => (j % 2 === 1 ? white : j === 6 ? stone : grey),
  );
  const base = oct(0.96, 1.5);
  for (let i = 0; i < 8; i++) {
    const w = wallFrame(base[i], base[(i + 1) % 8]);
    onWall(w, 0x46506a, lancet(0.75, 0.9, 3), w.length / 2, 0.35, layer.frame);
  }
  const top = oct(3.9, 1.75);
  for (let i = 0; i < 8; i += 2) {
    const t0 = top[i],
      t1 = top[(i + 1) % 8],
      g = wallFrame(t0, t1),
      gf = {
        U: g.U,
        W: scale(g.n, -1),
        at: (u, yy, v) =>
          add(add(t0, scale(g.U, u)), add([0, yy - 3.9, 0], scale(g.n, -v))),
      };
    extrude(
      gf,
      [
        [0.12, 3.9],
        [g.length - 0.12, 3.9],
        [g.length / 2, 5.3],
      ],
      [[0, 1, 2]],
      0.04,
      0.3,
      (k) => (k === 0 ? stone : white),
      { skip: [0], capColor: stone },
    );
    const c = ring(x, 3.9, z, 1.45, 8, Math.PI / 8)[(i + 1) % 8];
    pinnacle(c[0], 3.9, c[2], 0.13, 2.4, Math.PI / 8 + ((i + 1) * tau) / 8);
  }
  loft(
    [oct(3.9, 0.55), oct(11.5, 0.42), oct(11.5, 0.7), oct(11.8, 0.7)],
    (j) => (j === 2 ? white : stone),
  );
  loft([oct(11.8, 0.45), oct(12.7, 0.45)], lamp, { top: false });
  loft(
    [oct(12.7, 0.75), oct(12.95, 0.75), oct(12.95, 0.6), [[x, 15.2, z]]],
    (j) => (j === 1 ? white : stone),
    { bottom: true },
  );

  // The crescent, a thin solid facing the square, its horns up.
  const arc = (r, cy, from, to) =>
      Array.from({ length: 9 }, (_, i) => {
        const t = Math.PI * (from + ((to - from) * i) / 8);
        return [-r * Math.cos(t), cy - r * Math.sin(t)];
      }),
    outline = [
      ...arc(0.65, 15.65, 0.15, 0.85),
      ...arc(0.45, 15.75, 0.85, 0.15),
    ],
    pieces = Array.from({ length: 8 }, (_, i) => [i, i + 1, 16 - i, 17 - i]);
  extrude(
    { U: [1, 0, 0], W: [0, 0, 1], at: (u, y, v) => [x + u, y, z + v] },
    outline,
    pieces,
    -0.06,
    0.06,
    pale,
  );
}

// ── The walls ───────────────────────────────────────────────────────
// A ring of walls with merlons and square towers under steep roofs; the
// gate opens to the south, at the end of the street.
const wallIn = wallR - 1.25,
  wallOut = wallR + 1.25,
  wallTop = 9;

function tower(u0, u1, a, half, h, roof) {
  const at = (u, v) => [
      C[0] + u * Math.cos(a) - v * Math.sin(a),
      C[2] + u * Math.sin(a) + v * Math.cos(a),
    ],
    corners = [at(u0, -half), at(u1, -half), at(u1, half), at(u0, half)];
  prism(corners, [[0, 1, 2, 3]], 0, h, stone, white, false);
  const cx = (u0 + u1) / 2,
    [px, pz] = at(cx, 0),
    eave = (u1 - u0) / 2 + 0.3;
  loft(
    [
      ring(px, h, pz, eave * Math.SQRT2, 4, a + Math.PI / 4),
      ring(px, h + 0.4, pz, eave * Math.SQRT2, 4, a + Math.PI / 4),
      [[px, h + roof, pz]],
    ],
    (j) => (j === 1 ? white : slate),
    { bottom: true },
  );

  // Arrow slits on the outer face and the inner one.
  for (const [u, n] of [
    [u1, 1],
    [u0, -1],
  ]) {
    const p0 = at(u, -n * half),
      p1 = at(u, n * half),
      w = wallFrame([p0[0], 0, p0[1]], [p1[0], 0, p1[1]]);
    for (const y of [h * 0.45, h * 0.75])
      onWall(w, 0x232a3c, lancet(0.5, 1.2, 2), w.length / 2, y, layer.frame);
  }
}

{
  const gateHalf = 11,
    towerHalf = 4,
    towerAngles = [-60, -30, 0, 30, 60, 90, 120, 150, 180, 210, 240].map(
      (d) => (d * Math.PI) / 180,
    );

  // A stretch of wall between two side planes: each end lies on the side
  // of a tower, an offset along the tangent of the angle a.
  const point = (a, r, side) => {
    const base = [C[0] + r * Math.cos(a), 0, C[2] + r * Math.sin(a)];
    return add(base, scale([-Math.sin(a), 0, Math.cos(a)], side));
  };

  function stretch(a0, s0, a1, s1) {
    const n = Math.max(2, Math.round((a1 - a0) / 0.1)),
      at = (i, r, y) => {
        const a = a0 + ((a1 - a0) * i) / n,
          side = i === 0 ? s0 : i === n ? s1 : 0;
        const p = side
          ? i === 0
            ? atSide(a0, r, s0)
            : atSide(a1, r, s1)
          : point(a, r, 0);
        return [p[0], y, p[2]];
      };
    for (let i = 0; i < n; i++) {
      const mid = point(a0 + ((a1 - a0) * (i + 0.5)) / n, 1, 0),
        o = sub(mid, [C[0], 0, C[2]]);
      face(
        wallStone,
        [
          at(i, wallOut, 0),
          at(i + 1, wallOut, 0),
          at(i + 1, wallOut, wallTop),
          at(i, wallOut, wallTop),
        ],
        o,
      );

      // Machicolations: a gallery on corbels under the merlons, and a
      // weathered foot.
      const outside = wallFrame(
        at(i, wallOut, 0),
        at(i + 1, wallOut, 0),
        unit(o),
      );
      onWall(
        outside,
        mix(wallStone, moss, 0.5),
        rect(0.06, outside.length - 0.06, 0.02, 1.6),
        0,
        0,
        layer.foot,
      );
      ledge(
        outside,
        0.3,
        outside.length - 0.3,
        wallTop - 0.75,
        0.5,
        0.7,
        wallStone,
      );
      const corbels = Math.floor((outside.length - 0.8) / 1.25);
      for (let c = 0; c < corbels; c++) {
        const u = 0.4 + ((c + 0.5) * (outside.length - 0.8)) / corbels;
        extrude(
          {
            U: outside.n,
            W: outside.U,
            at: (uu, yy, v) => add(outside.at(v, yy), scale(outside.n, uu)),
          },
          [
            [-0.03, wallTop - 1.55],
            [0.12, wallTop - 1.55],
            [0.45, wallTop - 0.752],
            [-0.03, wallTop - 0.752],
          ],
          [[0, 1, 2, 3]],
          u - 0.15,
          u + 0.15,
          mix(wallStone, 0x1c2130, 0.15),
          { skip: [3] },
        );
      }
      face(
        0xb5bdcc,
        [
          at(i, wallIn, 0),
          at(i + 1, wallIn, 0),
          at(i + 1, wallIn, wallTop),
          at(i, wallIn, wallTop),
        ],
        scale(o, -1),
      );
      face(
        white,
        [
          at(i, wallIn, wallTop),
          at(i + 1, wallIn, wallTop),
          at(i + 1, wallOut, wallTop),
          at(i, wallOut, wallTop),
        ],
        [0, 1, 0],
      );

      // Merlons along the outer edge.
      const p = at(i, wallOut, wallTop),
        q = at(i + 1, wallOut, wallTop),
        len = Math.hypot(...sub(q, p)),
        count = Math.floor(len / 2.4),
        dir = unit(sub(q, p)),
        inward = unit(scale(o, -1));
      for (let k = 0; k < count; k++) {
        const c = add(p, scale(dir, ((k + 0.5) * len) / count)),
          ff = {
            U: dir,
            W: inward,
            at: (u, y, v) =>
              add(
                c,
                add(scale(dir, u), add([0, y - wallTop, 0], scale(inward, v))),
              ),
          };
        cube(ff, -0.45, 0.45, wallTop, wallTop + 1.1, 0.05, 0.6, stone, white);
      }
    }
    face(
      stone,
      [
        at(0, wallIn, 0),
        at(0, wallOut, 0),
        at(0, wallOut, wallTop),
        at(0, wallIn, wallTop),
      ],
      [Math.sin(a0), 0, -Math.cos(a0)],
    );
    face(
      stone,
      [
        at(n, wallIn, 0),
        at(n, wallOut, 0),
        at(n, wallOut, wallTop),
        at(n, wallIn, wallTop),
      ],
      [-Math.sin(a1), 0, Math.cos(a1)],
    );
  }

  // The end beside a gate tower lies on the plane x = ±gateHalf.
  function atSide(a, r, side) {
    if (Math.abs(side) > 50) {
      const x = Math.sign(side) * gateHalf,
        z = C[2] - Math.sqrt(r * r - x * x);
      return [x, 0, z];
    }
    return point(a, r, side);
  }

  const gateA = (x) => Math.atan2(-Math.sqrt(wallR * wallR - x * x), x),
    west = gateA(-gateHalf) + tau,
    east = gateA(gateHalf);
  const stops = [[east, 99], ...towerAngles.map((a) => [a, 0]), [west, -99]];
  for (let i = 0; i + 1 < stops.length; i++) {
    const [a0, k0] = stops[i],
      [a1, k1] = stops[i + 1];
    stretch(a0, k0 ? 99 : towerHalf + 0.002, a1, k1 ? -99 : -towerHalf - 0.002);
  }
  towerAngles.forEach((a) => tower(wallR - 4, wallR + 4, a, towerHalf, 15, 9));

  // The gate: two towers with machicolations, merlons and corner
  // turrets round a pointed roof, and between them a deep vaulted
  // passage, ribbed, closed by a portcullis half raised, with the arms
  // of the city over the arch.
  const gz0 = -71.5,
    gz1 = -64.5,
    gh = 19,
    vault = (u) => 5 + 3.6 * (1 - Math.abs(u / 5)) ** 0.62;
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? 5 : -gateHalf,
      x1 = s > 0 ? gateHalf : -5,
      cx = (x0 + x1) / 2,
      cz = (gz0 + gz1) / 2;
    block(x0, x1, 0, gh, gz0, gz1, wallStone, white);
    const faces = [
      wallAt(x0, gz0, x1, gz0, 0),
      wallAt(x1, gz0, x1, gz1, 0),
      wallAt(x1, gz1, x0, gz1, 0),
      wallAt(x0, gz1, x0, gz0, 0),
    ];
    faces.forEach((w, i) => {
      const inner = (s > 0 && i === 3) || (s < 0 && i === 1);
      if (inner) return;
      for (const u of [1.35, w.length - 1.35]) {
        tracery(w, u, 6, 1, 3.8);
        tracery(w, u, 11, 1, 3.8);
      }
      for (const y of [5.45, 10.35, 15.35])
        ledge(w, 0.36, w.length - 0.36, y, 0.19, 0.21, course);
      plinthOn(w, 1.6, mix(wallStone, moss, 0.5));
      if (i % 2 === 0) masonry(w, wallStone, gh - 1, true);
      for (const y of i % 2 ? [11.5] : [6, 11])
        onWall(w, 0x232a3c, lancet(0.5, 1.4, 2), w.length / 2, y, layer.frame);
      ledge(w, 0.3, w.length - 0.3, gh - 1.4, 0.55, 0.7, wallStone);
      const count = Math.floor((w.length - 0.8) / 1.1);
      for (let c = 0; c < count; c++) {
        const u = 0.4 + ((c + 0.5) * (w.length - 0.8)) / count;
        extrude(
          {
            U: w.n,
            W: w.U,
            at: (uu, yy, v) => add(w.at(v, yy), scale(w.n, uu)),
          },
          [
            [-0.03, gh - 2.2],
            [0.12, gh - 2.2],
            [0.5, gh - 1.402],
            [-0.03, gh - 1.402],
          ],
          [[0, 1, 2, 3]],
          u - 0.14,
          u + 0.14,
          mix(wallStone, 0x1c2130, 0.15),
          { skip: [3] },
        );
      }
      if (i === 0 || i === 2) niche(w, w.length / 2, 1.3);
    });

    // Merlons between the turrets, the turrets, and a pointed roof.
    const top = [
      [x0 + 1.7, gz0 + 0.05, x1 - 1.7, gz0 + 0.45],
      [x0 + 1.7, gz1 - 0.45, x1 - 1.7, gz1 - 0.05],
      [x0 + 0.05, gz0 + 1.7, x0 + 0.45, gz1 - 1.7],
      [x1 - 0.45, gz0 + 1.7, x1 - 0.05, gz1 - 1.7],
    ];
    for (const [ax, az, bx, bz] of top) {
      block(ax, bx, gh, gh + 0.6, az, bz, wallStone, white);
      const along = bx - ax > bz - az,
        len = along ? bx - ax : bz - az,
        count = Math.floor(len / 1.1);
      for (let k = 0; k < count; k++) {
        const t = ((k + 0.5) * len) / count;
        if (along)
          block(
            ax + t - 0.28,
            ax + t + 0.28,
            gh + 0.59,
            gh + 1.3,
            az + 0.03,
            bz - 0.03,
            wallStone,
            white,
          );
        else
          block(
            ax + 0.03,
            bx - 0.03,
            gh + 0.59,
            gh + 1.3,
            az + t - 0.28,
            az + t + 0.28,
            wallStone,
            white,
          );
      }
    }
    for (const [tx, tz] of [
      [x0 + 0.85, gz0 + 0.85],
      [x1 - 0.85, gz0 + 0.85],
      [x0 + 0.85, gz1 - 0.85],
      [x1 - 0.85, gz1 - 0.85],
    ]) {
      const rim = (y, r) => ring(tx, y, tz, r, 8, Math.PI / 8);
      loft(
        [
          rim(gh, 0.7),
          rim(gh + 2.6, 0.7),
          rim(gh + 2.6, 0.85),
          rim(gh + 2.8, 0.85),
          rim(gh + 2.8, 0.7),
          [[tx, gh + 6, tz]],
        ],
        (j) => (j === 3 ? white : j >= 4 ? slate : wallStone),
      );
    }
    loft(
      [
        ring(cx, gh, cz, 2 * Math.SQRT2, 4, Math.PI / 4),
        ring(cx, gh + 1.2, cz, 2 * Math.SQRT2, 4, Math.PI / 4),
        ring(cx, gh + 6, cz, 0.9 * Math.SQRT2, 4, Math.PI / 4),
        [[cx, gh + 9.5, cz]],
      ],
      (j) => (j === 2 ? white : j === 0 ? wallStone : slate),
    );
    pinnacle(cx, gh + 8.5, cz, 0.12, 2.6, 0, pale);
  }

  // The vault over the passage, its ribs and its crest.
  const gf = { U: [1, 0, 0], W: [0, 0, 1], at: (u, y, v) => [u, y, v] },
    us = Array.from({ length: 11 }, (_, i) => -5 + i);
  web(
    gf,
    us,
    () => 14,
    vault,
    gz0 + 0.5,
    gz1 - 0.5,
    (i) => (i >= us.length && i < 2 * us.length - 1 ? white : wallStone),
    { open: [0, 1] },
  );
  for (const [za, zb] of [
    [gz0 + 0.6, gz0 + 1],
    [-68.2, -67.8],
    [gz1 - 1, gz1 - 0.6],
  ])
    for (let i = 1; i + 2 < us.length; i++) {
      const [u0, u1] = [us[i] + 0.02, us[i + 1] - 0.02],
        db = vault(u1) - vault(u0),
        nrm = unit([db, -(u1 - u0), 0]),
        p = (u, z) => add([u, vault(u), z], scale(nrm, 0.01));
      face(0x7d8290, [p(u0, za), p(u1, za), p(u1, zb), p(u0, zb)], nrm);
    }
  const front = wallAt(-5, gz0 + 0.5, 5, gz0 + 0.5, 0);
  ledge(front, 0.3, 9.7, 12.6, 0.5, 0.6, wallStone);
  block(-4.7, 4.7, 14, 14.6, gz0 + 0.55, gz0 + 0.95, wallStone, white);
  for (let k = 0; k < 8; k++) {
    const x = -4.7 + ((k + 0.5) * 9.4) / 8;
    block(
      x - 0.28,
      x + 0.28,
      14.59,
      15.3,
      gz0 + 0.58,
      gz0 + 0.92,
      wallStone,
      white,
    );
  }

  // The arms of the city: three shields with a crescent.
  for (const [u, y, k] of [
    [5, 9.6, 1.1],
    [2.6, 9.3, 0.8],
    [7.4, 9.3, 0.8],
  ]) {
    onWall(
      front,
      0xa8a090,
      [
        [-0.62 * k, 1.5 * k],
        [0.62 * k, 1.5 * k],
        [0.62 * k, 0.55 * k],
        [0, -0.15 * k],
        [-0.62 * k, 0.55 * k],
      ],
      u,
      y,
      layer.frame,
    );
    onWall(
      front,
      0x2c3c6a,
      [
        [-0.5 * k, 1.4 * k],
        [0.5 * k, 1.4 * k],
        [0.5 * k, 0.6 * k],
        [0, 0],
        [-0.5 * k, 0.6 * k],
      ],
      u,
      y,
      layer.pane,
    );
    onWall(
      front,
      0xe6e8ee,
      Array.from({ length: 7 }, (_, i) => {
        const t = Math.PI * (0.2 + (0.6 * i) / 6);
        return [-0.32 * k * Math.cos(t), 0.85 * k - 0.32 * k * Math.sin(t)];
      }),
      u,
      y,
      layer.detail,
    );
  }

  // The portcullis, half raised under the outer arch.
  const pz = gz0 + 1.25;
  for (let i = 0; i < 17; i++) {
    const x = -4.4 + i * 0.55;
    block(
      x - 0.05,
      x + 0.05,
      2.6,
      vault(x) + 0.3,
      pz - 0.05,
      pz + 0.05,
      iron,
      iron,
      true,
      false,
    );
  }
  for (const y of [3.1, 4.3, 5.5, 6.7]) {
    const half =
      y < 5 ? 4.85 : 5 * (1 - ((y + 0.15 - 5) / 3.6) ** (1 / 0.62)) - 0.15;
    block(-half, half, y, y + 0.1, pz - 0.09, pz + 0.09, iron, iron, true);
  }
  for (const x of [-3.2, 3.2]) lantern([x, pave, gz1 + 1.2]);
}

// ── Firs ────────────────────────────────────────────────────────────
// Dark firs heavy with snow: in two rows beside the basilica, and in
// woods on the hills beyond the walls.
function fir(x, y, z, h, name, tiers = 3, ground) {
  chance(name);
  const sides = 7,
    phase = random() * tau,
    green = pick([0x223a40, 0x1f363d, 0x284247]);
  for (let k = 0; k < tiers; k++) {
    const t0 = 0.12 + (k * 0.82) / tiers,
      r = h * (0.36 - 0.075 * k) * between(0.92, 1.08),
      yb =
        k === 0 && ground ? Math.max(y + h * t0, ground(r) - 0.05) : y + h * t0,
      yt = y + h * Math.min(1, t0 + 0.42 + 0.06 * k);
    loft(
      [
        ring(x, yb, z, r, sides, phase + k),
        ring(x, yb + (yt - yb) * 0.42, z, r * 0.6, sides, phase + k),
        [[x, yt, z]],
      ],
      (j) => (j === 0 ? green : white),
      { bottom: true },
    );
  }
}

// The height of the snow at radius r and segment position seg, from
// the corners of its cell of the grid.
function groundAt(r, seg) {
  const j = groundRings.findIndex((R, i) => r >= R && r < groundRings[i + 1]),
    k = Math.floor(seg),
    [r0, r1] = [groundRings[j], groundRings[j + 1]],
    u = (r - r0) / (r1 - r0),
    v = seg - k;
  const row = (R) => height(R, k) * (1 - v) + height(R, k + 1) * v;
  return row(r0) * (1 - u) + row(r1) * u;
}

{
  for (const s of [-1, 1])
    for (let k = 0; k < 6; k++)
      for (const [i, dx] of [26, 32].entries())
        fir(
          s * dx,
          T,
          128 + k * 9 + i * 4.5,
          between(6, 8),
          `terrace fir ${s} ${i} ${k}`,
        );

  // The woods: spaced out, clear of the road, on the slopes.
  chance("woods");
  const trees = [];
  for (let i = 0; i < 2000 && trees.length < 340; i++) {
    const a = random() * tau,
      r = 142 + random() ** 0.8 * 200,
      x = C[0] + r * Math.cos(a),
      z = C[2] + r * Math.sin(a),
      road =
        Math.abs(
          Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2)),
        ) * r;
    if (road < 9) continue;
    if (trees.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 7)) continue;
    trees.push([x, z]);
  }
  trees.forEach(([x, z], i) => {
    const at = (px, pz) => {
      const pa = Math.atan2(pz - C[2], px - C[0]);
      return groundAt(
        Math.hypot(px - C[0], pz - C[2]),
        ((pa + Math.PI / 2 + tau) % tau) / (tau / segments),
      );
    };
    const ground = (rr) =>
      Math.max(
        ...Array.from({ length: 8 }, (_, q) =>
          at(
            x + rr * Math.cos((q * tau) / 8),
            z + rr * Math.sin((q * tau) / 8),
          ),
        ),
      );
    fir(x, at(x, z) - 0.8, z, 10 + (i % 7), `wood fir ${i}`, 3, ground);
  });
}

console.log(
  save(
    process.argv[2] ??
      new URL("../../docs/worlds/ALBARIS.TXT", import.meta.url),
    670,
  ),
);
