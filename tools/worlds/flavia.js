// Run with node tools/worlds/flavia.js [output.TXT]. Architectural coordinates in metres, Y up.
// An amphitheatre after the Colosseum as it stands today, at dawn. The major
// axis runs along Z: west, where the visit starts, is -Z and north is -X.
import { createWorld, tau } from "../model.js";
const {
  local,
  poly,
  box,
  disk,
  doubleSided,
  boundary,
  unlit,
  background,
  save,
} = createWorld("flavia");

const travertine = 0xd9bf9f,
  pale = 0xefdabb,
  worn = 0xbd9f86,
  soot = 0x9a7f76,
  brick = 0xb87257,
  brickDark = 0x8f5549,
  tufa = 0xa88670,
  concrete = 0xa98f7f,
  hollow = 0x6d4a4c,
  marble = 0xf3e6d6,
  earth = 0xb39a80,
  grass = 0x7f8a5c,
  wood = 0xa9805a,
  dark = 0x4a3640;

// Every element draws its random details from a sequence of its own.
function chance(name) {
  let h = 2166136261;
  for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lerp = (a, b, t) => a + (b - a) * t;
const add = (a, b, k = 1) => a.map((v, i) => v + k * b[i]);
const minus = (a, b) => a.map((v, i) => v - b[i]);
const unit = (v) => {
  const l = Math.hypot(...v);
  return v.map((c) => c / l);
};
const opposite = (v) => v.map((c) => -c);
const up = [0, 1, 0],
  down = [0, -1, 0];

function mix(a, b, t) {
  const c = (s) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, t)) << s;
  return c(16) | c(8) | c(0);
}

// The colour a little lighter or darker: t from 0 to 1, 0.5 leaves it as it is.
const tone = (color, t, amount = 0.1) =>
  mix(color, t < 0.5 ? dark : 0xfff4e0, Math.abs(t - 0.5) * 2 * amount);

// The height added to what is being drawn, for figures modelled from their feet.
let lift = 0;

// A polygon seen from the side hint points to.
function face(color, outline, hint) {
  const points = outline.map(([x, y, z]) => [x, y + lift, z]);
  let n = [0, 0, 0];
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    n = [
      n[0] + (a[1] - b[1]) * (a[2] + b[2]),
      n[1] + (a[2] - b[2]) * (a[0] + b[0]),
      n[2] + (a[0] - b[0]) * (a[1] + b[1]),
    ];
  });
  const back = n[0] * hint[0] + n[1] * hint[1] + n[2] * hint[2] > 0;
  poly(
    color,
    points[0],
    ...(back ? points.slice(1).reverse() : points.slice(1)),
  );
}

// ── The plan ────────────────────────────────────────────────────────────

// Eighty bays between the outer ellipse, 188 × 156 m, and the arena, 83 × 50.
// Bay 0 is the western gate, 20 the northern, 40 the eastern, 60 the southern.
const bays = 80,
  depth = 53;
const isGate = (i) => i % 20 === 0;

// Points along an ellipse at the bay boundaries. The gates have their width,
// the other bays share the rest of the perimeter.
function stations(b, a, gate) {
  const steps = 7200,
    at = (k) => [
      -b * Math.sin((tau * k) / steps),
      -a * Math.cos((tau * k) / steps),
    ],
    length = [0];
  for (let k = 1; k <= steps; k++) {
    const [p, q] = [at(k - 1), at(k)];
    length.push(length[k - 1] + Math.hypot(p[0] - q[0], p[1] - q[1]));
  }
  const total = length[steps],
    width = (total - 4 * gate) / (bays - 4),
    point = (s) => {
      const target = ((s % total) + total) % total,
        k = length.findIndex((l) => l > target),
        t = (target - length[k - 1]) / (length[k] - length[k - 1]);
      return at(k - 1 + t);
    },
    result = [];
  let s = -gate / 2;
  for (let i = 0; i < bays; i++) {
    result.push(point(s));
    s += isGate(i) ? gate : width;
  }
  return result;
}
const outer = stations(78, 94, 7.4),
  inner = stations(25, 41.5, 4.8);
const wrap = (i) => ((i % bays) + bays) % bays;

// The point of boundary i at depth d from the outer wall.
const radial = (i, d, y) => {
  const p = outer[wrap(i)],
    q = inner[wrap(i)];
  return [lerp(p[0], q[0], d / depth), y, lerp(p[1], q[1], d / depth)];
};

// The frame of bay i: u from 0 to 1 along it, d inwards, y up.
const ringMap = (i) => (u, d, y) => {
  const a = radial(i, d, y),
    b = radial(i + 1, d, y);
  return [lerp(a[0], b[0], u), y, lerp(a[2], b[2], u)];
};
const chord = (M, d) => {
  const a = M(0, d, 0),
    b = M(1, d, 0);
  return Math.hypot(a[0] - b[0], a[2] - b[2]);
};

// ── Walls ───────────────────────────────────────────────────────────────

// The arch points from the left springing to the right one.
function arc({ left, right, spring, rise }, n) {
  return Array.from({ length: n + 1 }, (_, k) => {
    const a = Math.PI * (1 - k / n);
    return [
      (left + right) / 2 + ((right - left) / 2) * Math.cos(a),
      spring + rise * Math.sin(a),
    ];
  });
}

// One bay of a wall between d0 and d1, from y0 up. Consecutive bays and
// storeys share their edges, so a ring of them is a single closed solid.
//   opening: { left, right, sill, spring, rise }; without sill it reaches y0
//   top: the height, or three heights of a broken top at u = 0, 1/2 and 1
//   profile: [d, y] points of the entablature, from [d0, ya] to [d0, top]
//   open: whether the wall ends at u = 0 and at u = 1
//   trims: whether the entablature ends there
function wall(M, options) {
  const {
      d0,
      d1,
      y0,
      top,
      opening,
      profile,
      open = [false, false],
      trims = [false, false],
      lid = false,
      colors = {},
      courses = 1,
      n = 10,
      name,
    } = options,
    {
      front = travertine,
      back = tufa,
      reveal = worn,
      crown = pale,
      trim = [travertine, pale, worn],
    } = colors,
    random = chance(name),
    ahead = unit(minus(M(0.5, d0 - 1, 0), M(0.5, d0, 0))),
    behind = opposite(ahead),
    left = unit(minus(M(0, d0, 0), M(1, d0, 0))),
    right = opposite(left),
    broken = Array.isArray(top),
    [h0, hm, h1] = broken ? top : [top, top, top],
    [e0, em, e1] = profile ? [profile[0][1], 0, profile[0][1]] : [h0, hm, h1];

  for (const [d, color, hint, rows] of [
    [d0, front, ahead, courses],
    [d1, back, behind, Math.min(courses, 3)],
  ]) {
    const quad = (c, ...points) =>
      face(
        c,
        points.map(([u, y]) => M(u, d, y)),
        hint,
      );
    if (!opening) {
      if (broken) {
        // Level courses up to the break, then the broken edge.
        const base = rows > 1 ? Math.min(h0, hm, h1) - 0.35 : y0,
          c = tone(color, random());
        for (let k = 1; k < rows; k++) {
          const [ya, yb] = [k - 1, k].map((j) =>
            lerp(y0, base, j / (rows - 1)),
          );
          quad(tone(color, random(), 0.12), [0, ya], [1, ya], [1, yb], [0, yb]);
        }
        quad(c, [0, base], [1, base], [0.5, hm]);
        quad(c, [0, base], [0.5, hm], [0, h0]);
        quad(c, [1, base], [1, h1], [0.5, hm]);
      } else
        for (let k = 0; k < rows; k++) {
          const [ya, yb] = [
            lerp(y0, e0, k / rows),
            lerp(y0, e0, (k + 1) / rows),
          ];
          quad(tone(color, random(), 0.07), [0, ya], [1, ya], [1, yb], [0, yb]);
        }
      continue;
    }
    const { left: l, right: r, sill, spring } = opening,
      foot = sill ?? y0,
      points = arc(opening, n),
      half = n / 2;
    if (sill !== undefined)
      quad(
        tone(color, random(), 0.06),
        [0, y0],
        [1, y0],
        [1, sill],
        [r, sill],
        [l, sill],
        [0, sill],
      );
    for (const [a, b] of [
      [0, l],
      [r, 1],
    ])
      for (let k = 0; k < rows; k++) {
        const ya = lerp(foot, spring, k / rows),
          yb = lerp(foot, spring, (k + 1) / rows);
        quad(tone(color, random(), 0.16), [a, ya], [b, ya], [b, yb], [a, yb]);
      }
    const haunch = tone(color, random(), 0.06);
    quad(haunch, [0, e0], [0, spring], points[0]);
    quad(haunch, [1, e1], points[n], [1, spring]);
    for (let k = 0; k < half; k++) {
      quad(haunch, [0, e0], points[k], points[k + 1]);
      quad(haunch, [1, e1], points[n - k - 1], points[n - k]);
    }
    if (broken) {
      quad(haunch, [0, e0], points[half], [0.5, em]);
      quad(haunch, [1, e1], [0.5, em], points[half]);
    } else quad(haunch, [0, e0], points[half], [1, e1]);
  }

  // The jambs, the vault and the sill of the opening.
  if (opening) {
    const { left: l, right: r, sill, spring } = opening,
      foot = sill ?? y0,
      points = arc(opening, n),
      across = (c, p, q, hint) =>
        face(
          c,
          [
            M(p[0], d0, p[1]),
            M(q[0], d0, q[1]),
            M(q[0], d1, q[1]),
            M(p[0], d1, p[1]),
          ],
          hint,
        );
    across(reveal, [l, foot], [l, spring], right);
    across(reveal, [r, foot], [r, spring], left);
    for (let k = 0; k < n; k++) {
      const side = Math.cos(Math.PI * (1 - (k + 0.5) / n));
      across(
        mix(reveal, hollow, 0.25 + 0.3 * (k % 2)),
        points[k],
        points[k + 1],
        add(down, left, side),
      );
    }
    if (sill !== undefined) across(crown, [l, sill], [r, sill], up);
  }

  const slab = (c, u, v, hu, hv) =>
    face(c, [M(u, d0, hu), M(v, d0, hv), M(v, d1, hv), M(u, d1, hu)], up);
  if (broken) {
    slab(tone(crown, random(), 0.2), 0, 0.5, h0, hm);
    slab(tone(crown, random(), 0.2), 0.5, 1, hm, h1);
  } else if (lid) slab(crown, 0, 1, top, top);

  if (profile) {
    strip(M, back, [d1, e0], [d1, top], behind);
    for (let k = 1; k < profile.length; k++) {
      const [a, ya] = profile[k - 1],
        [b, yb] = profile[k];
      strip(
        M,
        yb === ya ? (b < a ? hollow : pale) : trim[k % trim.length],
        [a, ya],
        [b, yb],
        add(
          ahead.map((v) => v * (yb - ya)),
          up,
          b - a,
        ),
      );
    }
  }

  // Where the wall, or only its entablature, comes to an end.
  [0, 1].forEach((u, e) => {
    const hint = e ? right : left,
      rise = e ? e1 : e0;
    if (open[e])
      face(
        mix(reveal, brick, 0.4),
        [M(u, d0, y0), M(u, d1, y0), M(u, d1, rise), M(u, d0, rise)],
        hint,
      );
    if (profile && (open[e] || trims[e]))
      for (let k = 1; k < profile.length; k++) {
        const [a, ya] = profile[k - 1],
          [b, yb] = profile[k],
          end = open[e] ? d1 : d0;
        if (ya === yb || (a === end && b === end)) continue;

        // The lowest strip meets the corner of the wall below it.
        const points = [M(u, b, yb), M(u, a, ya)];
        if (open[e] && ya === rise && a !== d0) points.push(M(u, d0, ya));
        if (a !== end) points.push(M(u, end, ya));
        if (b !== end) points.push(M(u, end, yb));
        face(worn, points, hint);
      }
  });
}

// A strip along the whole bay between two points [d, y] of its section.
const strip = (M, color, p, q, hint) =>
  face(color, [M(0, ...p), M(1, ...p), M(1, ...q), M(0, ...q)], hint);

// A block of a barrel vault under a floor, over the bay i between two walls.
function vault(i, d0, d1, spring, floor, open, color) {
  const M = ringMap(i),
    n = 8,
    rise = floor - spring - 0.7,
    points = arc({ left: d0, right: d1, spring, rise }, n),
    inward = unit(minus(M(0.5, 1, 0), M(0.5, 0, 0))),
    along = unit(minus(M(1, d0, 0), M(0, d0, 0)));
  for (let k = 0; k < n; k++)
    strip(
      M,
      mix(color, hollow, [0, 0.12, 0.28, 0.4, 0.4, 0.28, 0.12, 0][k]),
      points[k],
      points[k + 1],
      add(down, inward, -Math.cos(Math.PI * (1 - (k + 0.5) / n))),
    );
  strip(M, concrete, [d0, floor], [d1, floor], up);
  strip(M, color, [d0, spring], [d0, floor], opposite(inward));
  strip(M, color, [d1, spring], [d1, floor], inward);
  open.forEach((shown, u) => {
    if (!shown) return;
    const hint = along.map((v) => (u ? v : -v)),
      cap = (...list) =>
        face(
          brick,
          list.map((p) => M(u, ...p)),
          hint,
        );
    for (let k = 0; k < n / 2; k++) {
      cap([d0, floor], points[k], points[k + 1]);
      cap([d1, floor], points[n - k - 1], points[n - k]);
    }
    cap([d0, floor], points[n / 2], [d1, floor]);
  });
}

// The frame of boundary i seen from outside: across, out of the wall, up.
function pierFrame(i, d) {
  const [x, , z] = radial(i, d, 0),
    a = radial(i - 1, d, 0),
    b = radial(i + 1, d, 0),
    t = unit(minus(b, a)),
    mid = unit([t[2], 0, -t[0]]),
    inward = minus(radial(i, d + 1, 0), radial(i, d, 0)),
    s = mid[0] * inward[0] + mid[2] * inward[2] > 0 ? -1 : 1;
  return (u, out, y) => [
    x + t[0] * u + s * mid[0] * out,
    y,
    z + t[2] * u + s * mid[2] * out,
  ];
}

// A relief standing out of a wall: outlines in (u, out) at growing heights,
// each from one side to the other, open behind where it enters the wall.
function relief(F, outlines, color) {
  const centre = F(0, 0, 0);
  for (let k = 1; k < outlines.length; k++) {
    const [ya, a] = outlines[k - 1],
      [yb, b] = outlines[k];
    for (let j = 1; j < a.length; j++) {
      const mid = F(
          (a[j - 1][0] + a[j][0]) / 2,
          (a[j - 1][1] + a[j][1]) / 2,
          0,
        ),
        flat = a[j - 1][1] === a[j][1],
        out = minus(F(0, 1, 0), centre),
        hint = flat ? out : minus(mid, F(0, -0.2, 0));
      face(
        Array.isArray(color) ? color[j % color.length] : color,
        [
          F(...a[j - 1], ya),
          F(...a[j], ya),
          F(...b[j], yb),
          F(...b[j - 1], yb),
        ],
        hint,
      );
    }
  }
  const cap = ([y, points], c, hint) =>
    face(
      c,
      points.map((p) => F(...p, y)),
      hint,
    );
  cap(outlines[0], hollow, down);
  cap(outlines.at(-1), pale, up);
}

// How far the reliefs enter the wall behind them.
const sunk = -0.12;
const block = (w, out) => [
  [-w / 2, sunk],
  [-w / 2, out],
  [w / 2, out],
  [w / 2, sunk],
];
const slabRelief = (F, w, out, y0, y1, color) =>
  relief(
    F,
    [
      [y0, block(w, out)],
      [y1, block(w, out)],
    ],
    color,
  );
const roundRelief = (r, out = 0.1) => [
  [-r, sunk],
  ...Array.from({ length: 7 }, (_, k) => {
    const a = Math.PI * (1 - k / 6);
    return [r * Math.cos(a), out + r * Math.sin(a) * 0.95];
  }),
  [r, sunk],
];

// A half column with its base and the capital of its order.
function halfColumn(F, y0, y1, r, order, light = travertine) {
  const shaft = [light, worn, light, pale, pale, light, worn, light],
    cap = [0.55, 0.9, 1.15][order];
  slabRelief(F, r * 2.5, r + 0.28, y0, y0 + 0.28, travertine);
  relief(
    F,
    [
      [y0 + 0.28, roundRelief(r * 1.16)],
      [y0 + 0.5, roundRelief(r * 1.12)],
      [y0 + 0.52, roundRelief(r)],
      [y1 - cap, roundRelief(r * 0.88)],
      [y1 - cap + 0.04, roundRelief(r * 0.98)],
      [y1 - 0.3, roundRelief(r * [1.1, 1, 1.24][order])],
    ],
    shaft,
  );
  slabRelief(F, r * 2.6, r + 0.3, y1 - 0.3, y1 - 0.02, pale);
  if (order === 1)
    for (const s of [-1, 1]) {
      const G = (u, out, y) => F(u + s * r * 1.05, out, y);
      slabRelief(G, 0.36, r + 0.34, y1 - 0.72, y1 - 0.32, worn);
    }
  if (order === 2)
    for (const u of [-0.72, 0, 0.72]) {
      const G = (v, out, y) => F(u * r + v, out, y);
      relief(
        G,
        [
          [y1 - cap + 0.1, block(0.24, r * (u ? 0.98 : 1.06) + 0.12)],
          [y1 - 0.5, block(0.34, r * (u ? 1.02 : 1.2) + 0.22)],
        ],
        [worn, pale, worn],
      );
    }
}

// The frame of a wall around the point u, for the reliefs on its face.
function onWall(M, u) {
  const L = chord(M, 0);
  return (v, out, y) => M(u + v / L, -out, y);
}

// The moulded ring of voussoirs around an arch.
function archivolt(M, d, opening, width, out, n = 10, color = pale) {
  const L = chord(M, d),
    gap = 0.012,
    a = arc(
      {
        ...opening,
        left: opening.left - gap / L,
        right: opening.right + gap / L,
        rise: opening.rise + gap,
      },
      n,
    ),
    b = arc(
      {
        ...opening,
        left: opening.left - width / L,
        right: opening.right + width / L,
        rise: opening.rise + width,
      },
      n,
    ),
    ahead = unit(minus(M(0.5, d - 1, 0), M(0.5, d, 0))),
    along = unit(minus(M(1, d, 0), M(0, d, 0)));
  for (let k = 0; k < n; k++) {
    const angle = Math.PI * (1 - (k + 0.5) / n),
      outwards = add(
        up.map((v) => v * Math.sin(angle)),
        along,
        Math.cos(angle),
      );
    face(
      k % 2 ? color : mix(color, worn, 0.45),
      [
        M(a[k][0], d - out, a[k][1]),
        M(a[k + 1][0], d - out, a[k + 1][1]),
        M(b[k + 1][0], d - out, b[k + 1][1]),
        M(b[k][0], d - out, b[k][1]),
      ],
      ahead,
    );
    for (const [ring, c, hint] of [
      [a, worn, opposite(outwards)],
      [b, pale, outwards],
    ])
      face(
        c,
        [
          M(ring[k][0], d - out, ring[k][1]),
          M(ring[k + 1][0], d - out, ring[k + 1][1]),
          M(ring[k + 1][0], d + 0.06, ring[k + 1][1]),
          M(ring[k][0], d + 0.06, ring[k][1]),
        ],
        hint,
      );
  }
  for (const k of [0, n])
    face(
      worn,
      [
        M(a[k][0], d - out, a[k][1]),
        M(b[k][0], d - out, b[k][1]),
        M(b[k][0], d + 0.06, b[k][1]),
        M(a[k][0], d + 0.06, a[k][1]),
      ],
      down,
    );
}

// ── The rings ───────────────────────────────────────────────────────────

// The four storeys of the façade: Doric, Ionic, Corinthian and the attic.
const storeys = [
  { y0: 0, arch: 7.05, ya: 8.35, y1: 10.5 },
  { y0: 10.5, sill: 11.9, arch: 18.35, ya: 19.9, y1: 22.3 },
  { y0: 22.3, sill: 23.7, arch: 30.1, ya: 31.6, y1: 33.9 },
  { y0: 33.9, ya: 46.4, y1: 48.5 },
];
const entablature = (d, ya, y1, out = 0.72) => [
  [d, ya],
  [d - out, ya],
  [d - out, ya + (y1 - ya) * 0.3],
  [d - out - 0.1, ya + (y1 - ya) * 0.34],
  [d - out - 0.1, ya + (y1 - ya) * 0.66],
  [d - out - 0.65, ya + (y1 - ya) * 0.78],
  [d - out - 0.65, ya + (y1 - ya) * 0.92],
  [d, y1],
];

function archOpening(M, d, storey, half = 0.318) {
  const rise = chord(M, d) * half;
  return {
    left: 0.5 - half,
    right: 0.5 + half,
    sill: storey.sill,
    spring: storey.arch - rise,
    rise,
  };
}

// Draw a ring of walls. spec(i, k) describes the bay i at storey k, or is
// null where nothing stands; broken tops share their heights at the joints.
function ring(d0, d1, spec, name) {
  for (let i = 0; i < bays; i++)
    for (let k = 0; k < storeys.length; k++) {
      const s = spec(i, k);
      if (!s) continue;
      const M = ringMap(i),
        storey = storeys[k],
        beside = [spec(wrap(i - 1), k), spec(wrap(i + 1), k)];
      wall(M, {
        d0,
        d1,
        y0: storey.y0,
        top: s.top ?? storey.y1,
        opening: s.opening ? s.opening(M) : undefined,
        profile: s.profile,
        open: beside.map((b) => !b),
        trims: beside.map((b) => !!s.profile && !b?.profile),
        lid: !spec(i, k + 1),
        colors: s.colors,
        courses: s.courses,
        name: name + " " + i + " " + k,
      });
    }
}

const tall = (i) => i >= 5 && i <= 35;
const masonry = {
    front: travertine,
    back: tufa,
    reveal: worn,
    crown: pale,
  },
  restored = {
    front: brick,
    back: brick,
    reveal: brickDark,
    crown: 0xcb8a6b,
    trim: [0xc68266, 0xd0957a, brick],
  };

// The outer wall stands on the northern half. To the west it steps down with
// the brick arches of the first restoration, to the east with a blind buttress.
const steps = {
  4: [1, 1, 1, [34.6, 43, 48.5]],
  3: [1, 1, [22.9, 29, 33.9]],
  2: [1, [10.9, 16.4, 22.3]],
  36: ["blind", "blind", "blind", [48.5, 40.5, 34.5]],
  37: ["blind", [22.3, 15.2, 10.9]],
};
function outerWall(i, k) {
  const storey = storeys[k];
  if (!storey) return null;
  const profile = entablature(0, storey.ya, storey.y1, k === 3 ? 0.35 : 0.72);
  if (tall(i)) {
    if (k === 3)
      return {
        profile,
        colors: masonry,
        courses: 3,
        opening:
          i % 2 &&
          (() => ({
            left: 0.4,
            right: 0.6,
            sill: 37.4,
            spring: 38.9,
            rise: 0.12,
          })),
      };
    return {
      profile,
      colors: masonry,
      courses: 6,
      opening: (M) => archOpening(M, 0, storey),
    };
  }
  const s = steps[i]?.[k];
  if (!s) return null;
  if (Array.isArray(s)) return { top: s, colors: restored };
  return {
    profile,
    colors: restored,
    courses: 4,
    opening: s !== "blind" && ((M) => archOpening(M, 0, storey)),
  };
}
ring(0, 2.7, outerWall, "outer");

for (let i = 2; i <= 38; i++) {
  // A column stands where the wall goes on at both sides and either keeps
  // its entablature.
  const here = (k) => {
      const [a, b] = [outerWall(i - 1, k), outerWall(i, k)];
      return a && b && (a.profile || b.profile);
    },
    F = pierFrame(i, 0),
    light = tall(i) || tall(i - 1) ? travertine : 0xcb8d70;
  for (let k = 0; k < 3; k++) {
    if (!here(k)) continue;
    const { y0, sill = 0, ya } = storeys[k];
    if (k) slabRelief(F, 1.75, 0.82, y0 + 0.02, sill, light);
    halfColumn(F, k ? sill : 0, ya, [0.62, 0.58, 0.55][k], k, light);
  }
  if (here(3)) {
    const { y0, ya } = storeys[3];
    slabRelief(F, 1.5, 0.42, y0 + 0.02, 35.5, light);
    slabRelief(F, 1.05, 0.26, 35.5, ya - 0.9, light);
    slabRelief(F, 1.35, 0.38, ya - 0.9, ya - 0.02, pale);
  }
}

// A numeral over a gate, cut in the stone.
function numeral(M, d, y, value) {
  let text = "";
  for (const [n, s] of [
    [50, "L"],
    [40, "XL"],
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ])
    while (value >= n) {
      text += s;
      value -= n;
    }
  const strokes = {
      I: [[0.5, 0, 0.5, 1]],
      V: [
        [0, 1, 0.5, 0],
        [0.5, 0, 1, 1],
      ],
      X: [
        [0, 0, 1, 1],
        [0, 1, 1, 0],
      ],
      L: [
        [0.1, 0, 0.1, 1],
        [0.1, 0, 0.9, 0],
      ],
    },
    advance = { I: 0.17, V: 0.36, X: 0.36, L: 0.34 },
    L = chord(M, d),
    total = [...text].reduce((s, c) => s + advance[c], 0),
    ahead = minus(M(0.5, d - 1, 0), M(0.5, d, 0));

  // Seen from outside, u grows to the left.
  let at = total / 2;
  for (const c of text) {
    strokes[c].forEach(([x0, y0, x1, y1]) => {
      const w = advance[c] * 0.75,
        p = [at - x0 * w, y + y0 * 0.42],
        q = [at - x1 * w, y + y1 * 0.42],
        l = Math.hypot(q[0] - p[0], q[1] - p[1]),
        n = [(-(q[1] - p[1]) / l) * 0.028, ((q[0] - p[0]) / l) * 0.028],
        spot = ([u, v], k) =>
          M(0.5 + (u + k * n[0]) / L, d - 0.01, v + k * n[1]);
      face(hollow, [spot(p, 1), spot(q, 1), spot(q, -1), spot(p, -1)], ahead);
    });
    at -= advance[c];
  }
}

for (let i = 2; i <= 36; i++) {
  const M = ringMap(i),
    old = tall(i),
    random = chance("face " + i),
    L = chord(M, 0),
    ahead = minus(M(0.5, -1, 0), M(0.5, 0, 0));
  for (let k = 0; k < 3; k++) {
    const s = outerWall(i, k);
    if (!s?.opening) continue;
    const opening = s.opening(M);
    archivolt(M, 0, opening, 0.48, 0.13, 10, old ? pale : 0xd69c7e);

    // The imposts the arch springs from.
    for (const e of [-1, 1]) {
      const u = 0.5 + e * (0.318 + 0.28 / L),
        impost = onWall(M, u);
      slabRelief(
        impost,
        0.48,
        0.19,
        opening.spring - 0.42,
        opening.spring - 0.02,
        old ? pale : 0xd69c7e,
      );
    }

    // The holes left by the metal clamps quarried from the joints.
    if (old)
      for (let j = 0; j < 9; j++) {
        const side = random() < 0.5 ? -1 : 1,
          u = 0.5 + side * (0.318 + (0.12 + random() * 0.36) / L),
          foot = opening.sill ?? 0.6,
          y = lerp(foot + 0.3, opening.spring - 0.8, random()),
          w = (0.05 + random() * 0.07) / L,
          h = 0.06 + random() * 0.09;
        face(
          hollow,
          [
            M(u - w, -0.01, y),
            M(u + w, -0.01, y - h * 0.3),
            M(u + w * 0.7, -0.01, y + h),
            M(u - w, -0.01, y + h),
          ],
          ahead,
        );
      }
  }
  if (old) {
    if (!isGate(i)) numeral(M, 0, 7.62, 18 + i - (i > 20 ? 1 : 0));

    // The corbels of the masts that held the awning.
    for (const u of [0.25, 0.5, 0.75])
      relief(
        onWall(M, u),
        [
          [42.5, block(0.5, 0.2)],
          [43.1, block(0.5, 0.75)],
          [43.5, block(0.5, 0.75)],
        ],
        [worn, pale, worn],
      );

    // Weathering runs down from the cornices.
    for (let j = 0; j < 3; j++) {
      const u = 0.2 + random() * 0.6,
        w = (0.15 + random() * 0.35) / L,
        y = 42.2 - random() * 0.9,
        h = 1 + random() * 1.2;
      face(
        mix(travertine, soot, 0.45),
        [M(u - w, -0.01, y), M(u + w, -0.01, y), M(u + w * 0.3, -0.01, y - h)],
        ahead,
      );
    }
  }
}

// The heights of broken tops, one at each boundary and one in each bay.
function ragged(name, low, high) {
  const random = chance(name),
    at = Array.from({ length: bays }, () => lerp(low, high, random())),
    mid = Array.from({ length: bays }, () => lerp(low, high, random()));
  return (i) => [at[i], mid[i], at[wrap(i + 1)]];
}

// The second wall is the façade where the outer one fell.
const second = [7.7, 10],
  secondTop = ragged("second", 23, 26.4),
  secondHigh = (i) => i >= 9 && i <= 31;
const highTop = ragged("second high", 30.9, 33.6);
const inside = {
  front: 0xc9a78a,
  back: concrete,
  reveal: mix(brick, worn, 0.4),
  crown: concrete,
  trim: [0xcfb093, travertine, worn],
};
const exposed = (i) => i > 37 || i < 2;
function secondWall(i, k) {
  if (k > 2) return null;
  const storey = storeys[k];
  if (k === 2) {
    if (!secondHigh(i)) {
      const top = secondTop(i);
      if (i === 8) top[2] = highTop(9)[0];
      if (i === 32) top[0] = highTop(31)[2];
      return { top, colors: inside };
    }
    return {
      top: highTop(i),
      colors: inside,
      opening: (M) => archOpening(M, second[0], storey, 0.3),
    };
  }
  return {
    colors: inside,
    courses: exposed(i) ? 5 : 2,
    opening: (M) => archOpening(M, second[0], storey),
    profile: exposed(i) && entablature(second[0], storey.ya, storey.y1, 0.3),
  };
}
ring(...second, secondWall, "second");
for (let i = 0; i < bays; i++) {
  if (exposed(i) || exposed(wrap(i - 1))) {
    const F = pierFrame(i, second[0]);
    for (let k = 0; k < 2; k++) {
      const { y0, ya } = storeys[k];
      slabRelief(F, 1.3, 0.3, y0 + 0.02, y0 + 0.8, worn);
      slabRelief(F, 1.05, 0.2, y0 + 0.8, ya - 0.6, travertine);
      slabRelief(F, 1.3, 0.28, ya - 0.6, ya - 0.02, pale);
    }
  }
  if (exposed(i))
    for (let k = 0; k < 2; k++) {
      const M = ringMap(i);
      archivolt(
        M,
        second[0],
        archOpening(M, second[0], storeys[k]),
        0.45,
        0.08,
        10,
        mix(brick, travertine, 0.45),
      );
    }
}

const third = [14.5, 16.5],
  thirdTop = ragged("third", 19.1, 22.9);
ring(
  ...third,
  (i, k) =>
    k > 1
      ? null
      : {
          top: k ? thirdTop(i) : undefined,
          colors: {
            front: mix(brick, concrete, 0.35),
            back: mix(brick, tufa, 0.45),
            reveal: brickDark,
            crown: concrete,
          },
          opening: (M) => archOpening(M, third[0], storeys[k], 0.3),
        },
  "third",
);

// The vaults over the corridors, from the face of one wall to the other's.
function corridor(d0, d1, k, stands, color) {
  const [spring, floor] = [
    [7.4, 10.5],
    [18.7, 22.3],
  ][k];
  for (let i = 0; i < bays; i++)
    if (stands(i))
      vault(
        i,
        d0,
        d1,
        spring,
        floor,
        [!stands(wrap(i - 1)), !stands(wrap(i + 1))],
        color,
      );
}
corridor(2.7, 7.7, 0, (i) => i >= 2 && i <= 37, 0xc99676);
corridor(2.7, 7.7, 1, (i) => i >= 4 && i <= 36, 0xc99676);
corridor(10, 14.5, 0, () => true, 0xbb8468);
const fallen = new Set([44, 45, 51, 57, 58, 59, 66, 72, 73, 78]);
corridor(10, 14.5, 1, (i) => !fallen.has(i), 0xbb8468);

// ── The cavea ───────────────────────────────────────────────────────────

// The slope of the seating, from the podium to the third wall.
const slope = (d) => 4.6 + (44 - d) * 0.53;
const thickness = (d) => lerp(1.4, 0.75, d / depth);

// The walls that carried the seats, one at each boundary, with the arch of
// the inner ring passage.
const cuts = [16.4, 20, 23.6, 27.2, 30.6, 34.4, 37.6, 40.8, 44];
for (let i = 0; i < bays; i++) {
  const random = chance("radial " + i),
    gate = isGate(i) || isGate(wrap(i - 1)),
    tops = cuts.map((d) => slope(d) + lerp(0, 1.3, random())),
    F = (d) => {
      const a = radial(i, d, 0),
        b = radial(i + 1, d, 0),
        c = radial(i - 1, d, 0);
      return [a, unit(minus(b, c))];
    };
  for (let k = 1; k < cuts.length; k++) {
    const [da, db] = [cuts[k - 1], cuts[k]],
      M = (u, t, y) => {
        const d = lerp(da, db, u),
          [p, across] = F(d),
          q = add(p, across, (t - 0.5) * thickness(d));
        return [q[0], y, q[2]];
      },
      passage = k === 5;
    const color = tone(mix(brick, tufa, 0.15 + 0.3 * random()), random(), 0.07);
    wall(M, {
      d0: 0,
      d1: 1,
      y0: 0,
      top: [
        tops[k - 1],
        (tops[k - 1] + tops[k]) / 2 + lerp(-0.8, 0.4, random()),
        tops[k],
      ],
      opening: passage && {
        left: 0.12,
        right: 0.88,
        spring: 3.2,
        rise: 1.44,
      },
      n: 8,
      courses: 4,
      open: [k === 1, k === cuts.length - 1],
      colors: {
        front: gate ? mix(color, travertine, 0.45) : color,
        back: gate ? mix(color, travertine, 0.45) : color,
        reveal: brickDark,
        crown: mix(concrete, grass, random() < 0.3 ? 0.5 : 0.1),
      },
      name: "radial " + i + " " + k,
    });
  }
}

// A stretch of the vaulted slope between two of those walls, with its seats
// or worn down to the concrete.
function seating(i, da, db, seats, name) {
  const random = chance(name),
    n = seats ? Math.round((db - da) / 0.75) : 4,
    M = ringMap(i),
    at = (k) => lerp(da, db, k / n),
    edge = (d, e) => {
      const w = (thickness(d) / 2 - 0.05) / chord(M, d);
      return [w, 0.28, 0.72, 1 - w][e];
    },
    P = (e, k, y) => M(edge(at(k), e), at(k), y),
    under = (e, k) => P(e, k, slope(at(k)) - (e === 0 || e === 3 ? 2.6 : 1.8)),
    rough = Array.from({ length: n + 1 }, (_, k) => [
      slope(at(k)) - 1.15 + random() * 0.35,
      slope(at(k)) - 1.15 + random() * 0.35,
    ]),
    // Walking outwards the seats climb: seat k covers from k to k + 1.
    level = (k) => slope(at(k + 1)) - 0.45,
    left = unit(minus(M(0, da, 0), M(1, da, 0))),
    right = opposite(left),
    inward = unit(minus(M(0.5, db, 0), M(0.5, da, 0))),
    outward = opposite(inward),
    shade = mix(brick, concrete, 0.5),
    turf = random() < 0.3 ? 0.65 : 0.12;
  const height = (k, j, e) => (seats ? level(j) : rough[k][e ? 1 : 0]);
  for (let k = 0; k < n; k++) {
    const y = [
      height(k, k, 0),
      height(k, k, 3),
      height(k + 1, k, 3),
      height(k + 1, k, 0),
    ];
    const color = seats
      ? tone(marble, random(), 0.12)
      : tone(mix(concrete, grass, turf), random(), 0.06);
    face(
      color,
      [P(0, k, y[0]), P(3, k, y[1]), P(3, k + 1, y[2]), P(0, k + 1, y[3])],
      up,
    );
    if (seats && k < n - 1)
      face(
        worn,
        [
          P(0, k + 1, level(k)),
          P(3, k + 1, level(k)),
          P(3, k + 1, level(k + 1)),
          P(0, k + 1, level(k + 1)),
        ],
        inward,
      );
    face(
      shade,
      [P(0, k, y[0]), P(0, k + 1, y[3]), under(0, k + 1), under(0, k)],
      left,
    );
    face(
      shade,
      [P(3, k, y[1]), P(3, k + 1, y[2]), under(3, k + 1), under(3, k)],
      right,
    );
    for (let e = 0; e < 3; e++)
      face(
        mix(shade, hollow, [0.2, 0.45, 0.2][e]),
        [under(e, k), under(e + 1, k), under(e + 1, k + 1), under(e, k + 1)],
        down,
      );
  }
  for (const [k, j, hint] of [
    [0, 0, outward],
    [n, n - 1, inward],
  ]) {
    const a = P(0, k, height(k, j, 0)),
      b = P(3, k, height(k, j, 3)),
      c = mix(brick, tufa, 0.3);
    face(c, [a, under(0, k), under(1, k)], hint);
    face(c, [a, under(1, k), under(2, k)], hint);
    face(c, [a, under(2, k), b], hint);
    face(c, [b, under(2, k), under(3, k)], hint);
  }
}

// The marble seats put back near the eastern gate.
const restoredSeats = (i) => i >= 30 && i <= 34;
for (let i = 0; i < bays; i++) {
  if (isGate(i)) continue;
  const random = chance("cavea " + i),
    high = random(),
    low = random();
  if (high < 0.58)
    seating(i, high < 0.12 ? 21 : 16.6, 30.2, high > 0.47, "upper " + i);
  if (low < 0.85 || restoredSeats(i))
    seating(i, 34.8, 43.9, restoredSeats(i) || low < 0.12, "lower " + i);
}

// The podium around the arena, broken by the four gates, with the terrace
// that runs behind it.
const podium = [44.3, 51.4],
  podiumTop = 3.5;
for (let i = 0; i < bays; i++) {
  if (isGate(i)) continue;
  const M = ringMap(i),
    random = chance("podium " + i),
    inward = unit(minus(M(0.5, 1, 0), M(0.5, 0, 0))),
    [a, b] = podium,
    niche = i % 3 === 1,
    h = (j) =>
      isGate(wrap(j)) || isGate(wrap(j - 1))
        ? podiumTop
        : podiumTop + chance("parapet " + wrap(j))() * 0.8;

  wall((u, d, y) => M(u, a + b - d, y), {
    d0: a,
    d1: a + 0.9,
    y0: 0,
    top: [h(i), podiumTop + random() * 0.6, h(i + 1)],
    open: [isGate(wrap(i - 1)), isGate(wrap(i + 1))],
    opening: niche && { left: 0.24, right: 0.76, spring: 1.5, rise: 0.75 },
    n: 6,
    courses: 3,
    colors: {
      front: mix(brick, travertine, random() < 0.3 ? 0.75 : 0.25),
      back: brick,
      reveal: brickDark,
      crown: travertine,
    },
    name: "podium wall " + i,
  });
  const top = podiumTop - 0.12,
    c = b - 0.95,
    base = 2.3;
  strip(M, tone(earth, random()), [a, top], [c, top], up);
  strip(M, brickDark, [a, base], [c, base], down);
  strip(M, brick, [a, base], [a, top], opposite(inward));
  strip(M, brick, [c, base], [c, top], inward);
  for (const [u, j] of [
    [0, i - 1],
    [1, i + 1],
  ])
    if (isGate(wrap(j)))
      face(
        travertine,
        [M(u, a, base), M(u, c, base), M(u, c, top), M(u, a, top)],
        minus(M(u, a, 0), M(1 - u, a, 0)),
      );
}

// ── The underground ─────────────────────────────────────────────────────

const pit = -6.2;

// The walls below the arena: straight along the axis, curved at the sides.
function undergroundWall(points, half, name, arches) {
  const random = chance(name),
    base = mix(brick, tufa, random() * 0.7),
    tops = points.map(() => -0.7 - random() ** 3 * 1.8);
  for (let k = 1; k < points.length; k++) {
    const [p, q] = [points[k - 1], points[k]],
      side = (j) => {
        const a = points[Math.max(0, j - 1)],
          b = points[Math.min(points.length - 1, j + 1)],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      },
      [n, m] = [side(k - 1), side(k)],
      M = (u, d, y) => [
        lerp(p[0] + n[0] * d, q[0] + m[0] * d, u),
        y,
        lerp(p[1] + n[1] * d, q[1] + m[1] * d, u),
      ],
      L = Math.hypot(q[0] - p[0], q[1] - p[1]),
      w = Math.min(0.34, 1 / L),
      color = tone(base, random(), 0.07);
    wall(M, {
      d0: -half,
      d1: half,
      y0: pit,
      top: [tops[k - 1], -0.7 - random() ** 2, tops[k]],
      opening: arches &&
        k % 3 !== 0 && {
          left: 0.5 - w,
          right: 0.5 + w,
          spring: -4.4,
          rise: w * L,
        },
      n: 6,
      open: [k === 1, k === points.length - 1],
      courses: 4,
      colors: {
        front: color,
        back: color,
        reveal: brickDark,
        crown: mix(concrete, grass, random() < 0.45 ? 0.6 : 0.1),
      },
      name: name + " " + k,
    });
  }
}
const rimAt = (x, margin) =>
  41.5 * Math.sqrt(Math.max(0, 1 - (x / 25) ** 2)) - margin;
for (const x of [2.3, 5.1, 8.3, 11])
  for (const s of [-1, 1]) {
    const reach = rimAt(x, 2.4),
      n = Math.round((2 * reach) / 3.6);
    undergroundWall(
      Array.from({ length: n + 1 }, (_, k) => [
        s * x,
        lerp(-reach, reach, k / n),
      ]),
      x < 3 ? 0.45 : 0.4,
      "straight " + s * x,
      true,
    );
  }
for (const [margin, limit] of [
  [3.2, 0.93],
  [6.6, 0.76],
  [9.9, 0.62],
])
  for (const s of [-1, 1]) {
    const n = 18;
    undergroundWall(
      Array.from({ length: n + 1 }, (_, k) => {
        const a = lerp(-limit, limit, k / n);
        return [s * (25 - margin) * Math.cos(a), (41.5 - margin) * Math.sin(a)];
      }),
      0.4,
      "curved " + s * margin,
      margin !== 6.6,
    );
  }

// A deck of boards laid across Z from y0 to y1, half(k) wide on each side at
// the joint k.
function deck(from, to, count, half, y0, y1, color, name) {
  const random = chance(name),
    z = (k) => lerp(from, to, k / count);
  for (let k = 0; k < count; k++) {
    const [za, zb, xa, xb] = [z(k), z(k + 1), half(k), half(k + 1)],
      quad = (y) => [
        [-xa, y, za],
        [xa, y, za],
        [xb, y, zb],
        [-xb, y, zb],
      ];
    face(tone(color, random(), 0.13), quad(y1), up);
    face(dark, quad(y0), down);
    for (const s of [-1, 1])
      face(
        wood,
        [
          [s * xa, y0, za],
          [s * xb, y0, zb],
          [s * xb, y1, zb],
          [s * xa, y1, za],
        ],
        [s, 0, 0],
      );
  }
  for (const [k, hint] of [
    [0, -1],
    [count, 1],
  ])
    face(
      wood,
      [
        [-half(k), y0, z(k)],
        [half(k), y0, z(k)],
        [half(k), y1, z(k)],
        [-half(k), y1, z(k)],
      ],
      [0, 0, hint],
    );
}

// The new wooden floor over the western end, and the footbridge beyond it.
const boards = 42,
  floorFrom = -41.9,
  floorTo = -13;
const boardZ = (k) => lerp(floorFrom, floorTo, k / boards),
  boardX = (k) => {
    const z = boardZ(k);
    return 25.4 * Math.sqrt(1 - (Math.min(Math.abs(z), 41.7) / 41.95) ** 2);
  };
deck(floorFrom, floorTo, boards, boardX, -0.34, 0.03, 0xc9a67c, "floor");
deck(floorTo, 42.2, 92, () => 1.35, -0.24, 0.02, 0xbf9b73, "footbridge");
{
  // The beams under the edge of the floor and the posts that carry them. The
  // outer posts stand on the curved walls, inside their broken tops.
  const reach = boardX(boards) - 1.6;
  box(0, -0.8, floorTo - 0.4, 2 * reach, 0.46, 0.35, 0x7d5a45, dark, wood);
  for (let k = -6; k <= 6; k++) {
    const foot = Math.abs(k) < 4 ? pit : -2;
    if (Math.abs(k * 3.4) < reach)
      box(
        k * 3.4,
        foot,
        floorTo - 0.4,
        0.3,
        -0.8 - foot,
        0.3,
        0x7d5a45,
        dark,
        wood,
      );
  }
}

// A wooden railing from one point [x, z] to another along an axis, with its
// posts on the floor at y.
function railing([x0, z0], [x1, z1], y, count) {
  for (let k = 0; k <= count; k++)
    box(
      lerp(x0, x1, k / count),
      y,
      lerp(z0, z1, k / count),
      0.09,
      1.04 - y,
      0.09,
      0x6f5145,
      dark,
      wood,
    );
  for (const h of [0.5, 1.04])
    box(
      (x0 + x1) / 2,
      h,
      (z0 + z1) / 2,
      Math.abs(x1 - x0) + 0.13,
      0.07,
      Math.abs(z1 - z0) + 0.13,
      0x8a6650,
      0x6f5145,
      0xb48a65,
    );
}
for (const s of [-1, 1]) {
  const edge = floorTo - 0.2;
  railing([s * 1.28, floorTo + 0.15], [s * 1.28, 41.6], 0.02, 22);
  railing([s * 1.7, edge], [s * (boardX(boards) - 0.3), edge], 0.03, 14);
}

// ── The square ──────────────────────────────────────────────────────────

// A lathe: rings of [r, y] around an axis, closed at both ends unless it
// stands on the ground.
function lathe(x, z, rings, n, colorAt, squash = 1, turn = 0) {
  const p = ([r, y, dx = 0, dz = 0], j) => {
    const a = turn + (tau * j) / n;
    return [x + dx + r * Math.cos(a), y, z + dz + r * squash * Math.sin(a)];
  };
  for (let k = 1; k < rings.length; k++)
    for (let j = 0; j < n; j++) {
      const [a, b] = [rings[k - 1], rings[k]],
        m = turn + (tau * (j + 0.5)) / n,
        run = b[1] - a[1];
      const points = [p(a, j), p(a, j + 1)];
      if (b[0]) points.push(p(b, j + 1), p(b, j));
      else points.push(p(b, 0));
      if (!a[0]) points.shift();
      face(colorAt(k, j), points, [
        Math.cos(m) * run,
        a[0] - b[0],
        Math.sin(m) * run,
      ]);
    }
  const around = Array.from({ length: n }, (_, j) => j);
  if (rings[0][0] && rings[0][1])
    face(
      colorAt(0, 0),
      around.map((j) => p(rings[0], j)),
      down,
    );
  if (rings.at(-1)[0])
    face(
      colorAt(rings.length, 0),
      around.map((j) => p(rings.at(-1), j)),
      up,
    );
}

// An umbrella pine: a bare leaning trunk under a wide flat crown.
function pine(x, z, h, name) {
  const random = chance(name),
    lean = [(random() - 0.5) * 1.6, (random() - 0.5) * 1.6],
    r = h * (0.27 + random() * 0.09);
  lathe(
    x,
    z,
    [
      [h * 0.026 + 0.12, 0],
      [h * 0.02 + 0.06, h * 0.4, lean[0] * 0.3, lean[1] * 0.3],
      [h * 0.016 + 0.05, h * 0.84, ...lean],
    ],
    6,
    (k, j) => (j % 2 ? 0x7a5148 : 0x8f6152),
  );
  for (let c = 0; c < 4; c++) {
    const a = (tau * (c + random() * 0.5)) / 3,
      off = c === 3 ? 0 : r * 0.46,
      rr = r * (c === 3 ? 0.72 : 0.52 + random() * 0.16),
      y = h * (c === 3 ? 0.85 : 0.76 + random() * 0.06),
      cx = lean[0] + off * Math.cos(a),
      cz = lean[1] + off * Math.sin(a),
      t = h * 0.13;
    lathe(
      x + cx,
      z + cz,
      [
        [rr * 0.35, y - t * 0.12],
        [rr * 0.86, y],
        [rr, y + t * 0.32],
        [rr * 0.72, y + t * 0.8],
        [rr * 0.3, y + t],
      ],
      9,
      (k, j) =>
        tone(
          [0x37473f, 0x3b4c42, 0x4c6049, 0x647851, 0x7f8f5d, 0x8c9a64][k],
          random(),
          0.12,
        ),
      0.92,
      random() * 2,
    );
  }
}

function cypress(x, z, h, name) {
  const random = chance(name),
    r = h * 0.085;
  lathe(
    x,
    z,
    [
      [r * 0.4, 0],
      [r, h * 0.12],
      [r * 1.05, h * 0.38],
      [r * 0.66, h * 0.72],
      [0, h],
    ],
    7,
    (k) =>
      tone(
        [0x33443f, 0x3c4f45, 0x475b4b, 0x506550, 0x5b7054, 0][k],
        random(),
        0.16,
      ),
  );
}

// A fluted column standing on its base, whole or broken.
function column(x, y, z, r, h, color, capital = true) {
  box(x, y, z, r * 2.7, 0.3, r * 2.7, travertine, worn, pale);
  const top = y + h;
  lathe(
    x,
    z,
    capital
      ? [
          [r * 1.18, y + 0.3],
          [r * 1.12, y + 0.55],
          [r, y + 0.6],
          [r * 0.86, top - 1.1],
          [r * 1.25, top - 0.25],
        ]
      : [
          [r * 1.18, y + 0.3],
          [r * 1.12, y + 0.55],
          [r, y + 0.6],
          [r * 0.95, top],
        ],
    10,
    (k, j) =>
      k === 4 ? (j % 2 ? pale : worn) : j % 2 ? color : mix(color, soot, 0.28),
  );
  if (capital) box(x, top - 0.25, z, r * 2.8, 0.25, r * 2.8, pale, worn, pale);
}

// The triumphal arch beside the amphitheatre, 25.7 m wide and 21 m high.
function triumphalArch() {
  const D = 7.4,
    bodyTop = 13.4,
    parts = [
      [-12.85, -4.6, 3.4, 7.4],
      [-4.6, 4.6, 6.5, 11.4],
      [4.6, 12.85, 3.4, 7.4],
    ];
  parts.forEach(([x0, x1, w, h], j) => {
    const half = w / 2 / (x1 - x0),
      M = (u, d, y) => [lerp(x0, x1, u), y, d - D / 2];
    wall(M, {
      d0: 0,
      d1: D,
      y0: 0,
      top: bodyTop,
      lid: true,
      n: 12,
      courses: 6,
      open: [j === 0, j === 2],
      opening: {
        left: 0.5 - half,
        right: 0.5 + half,
        spring: h - w / 2,
        rise: w / 2,
      },
      colors: { front: pale, back: pale, reveal: travertine, crown: marble },
      name: "triumph " + j,
    });
  });
  box(0, bodyTop, 0, 27.4, 0.5, 9, travertine, worn, pale);
  box(0, bodyTop + 0.5, 0, 26.2, 0.6, 7.8, pale, worn, pale);
  box(0, bodyTop + 1.1, 0, 28, 0.45, 9.6, marble, worn, marble);
  box(0, bodyTop + 1.55, 0, 25, 5.5, 7, pale, travertine, pale);
  box(0, bodyTop + 7.05, 0, 26, 0.55, 8, marble, worn, marble);
  for (const turn of [0, Math.PI])
    local(0, 0, turn, () => {
      const front = -D / 2;
      parts.forEach(([x0, x1, w, h]) => {
        const M = (u, d, y) => [lerp(x0, x1, u), y, d + front],
          half = w / 2 / (x1 - x0);
        archivolt(
          M,
          0,
          {
            left: 0.5 - half,
            right: 0.5 + half,
            spring: h - w / 2,
            rise: w / 2,
          },
          0.5,
          0.16,
          12,
          marble,
        );
      });
      for (const s of [-1, 1]) {
        for (const u of [-1.95, 1.95]) {
          const x = s * 8.72 + u;
          for (const [r, off, c] of [
            [1.28, 0.01, marble],
            [1.08, 0.018, 0xb98a86],
          ])
            disk(x, 10, front - off, r, c, 16);
          for (const [dx, h] of [
            [-0.4, 1.1],
            [0.1, 1.35],
            [0.5, 0.9],
          ])
            box(x + dx, 9.2, front - 0.13, 0.26, h, 0.1, pale, worn, marble);
        }
        box(s * 8.72, 8.05, front - 0.04, 6.4, 0.55, 0.2, worn, soot, pale);
        for (const x of [4.95, 12.35]) {
          box(s * x, 0, front - 1, 1.5, 3, 1.5, travertine, worn, pale);
          column(s * x, 3, front - 1, 0.45, 10.38, 0xe3bd8f);

          // The captives standing against the attic.
          const px = s * x,
            z = front - 0.6;
          box(px, bodyTop + 1.55, z, 1.3, 0.9, 1.3, travertine, worn, pale);
          lathe(
            px,
            z,
            [
              [0.46, bodyTop + 2.45],
              [0.36, bodyTop + 3.6],
              [0.5, bodyTop + 4.6],
              [0.2, bodyTop + 5],
              [0.24, bodyTop + 5.2],
              [0.2, bodyTop + 5.55],
              [0.08, bodyTop + 5.75],
            ],
            7,
            (k, j) => [marble, worn, pale][(k + j) % 3],
          );
        }
      }

      // The inscription, as rows of cut letters.
      box(0, bodyTop + 2.2, front + 0.15, 8.4, 4.2, 0.3, marble, worn, marble);
      const random = chance("inscription");
      for (let row = 0; row < 6; row++) {
        let x = -3.7;
        while (x < 3.6) {
          const w = 0.1 + random() * 0.16;
          if (random() < 0.86)
            poly(
              soot,
              [x, bodyTop + 5.65 - row * 0.6, front - 0.01],
              [x + w, bodyTop + 5.65 - row * 0.6, front - 0.01],
              [x + w, bodyTop + 5.99 - row * 0.6, front - 0.01],
              [x, bodyTop + 5.99 - row * 0.6, front - 0.01],
            );
          x += w + 0.11;
        }
      }
    });
}
local(48, -100, -0.58, triumphalArch);

// The foundations of the old fountain, a ring in the paving.
for (const [r, h, c] of [
  [8.2, 0.28, travertine],
  [3.6, 0.75, mix(brick, travertine, 0.4)],
])
  lathe(
    24,
    -124,
    [
      [r, 0],
      [r, h],
    ],
    28,
    (k, j) => (k === 2 ? mix(c, grass, 0.3) : tone(c, ((j * 7) % 5) / 5, 0.2)),
  );

// The basalt road through the western gate, laid in uneven blocks.
{
  const random = chance("road"),
    rows = 136,
    across = 6,
    from = -196,
    to = -43,
    nodes = Array.from({ length: rows + 1 }, (_, k) =>
      Array.from({ length: across + 1 }, (_, j) => [
        lerp(-3.2, 3.2, j / across) + (random() - 0.5) * 0.4,
        lerp(from, to, k / rows) + (random() - 0.5) * 0.4,
      ]),
    ),
    // Inside the gate the road narrows with the passage.
    narrow = (z) => (z < -88 ? 1 : lerp(1, 0.6, (z + 88) / 45));
  for (let k = 0; k < rows; k++)
    for (let j = 0; j < across; j++) {
      const corners = [
          nodes[k][j],
          nodes[k][j + 1],
          nodes[k + 1][j + 1],
          nodes[k + 1][j],
        ],
        c = [0, 1].map((e) => corners.reduce((s, p) => s + p[e] / 4, 0));
      face(
        tone(mix(0x85747c, 0xa58d88, random()), random(), 0.12),
        corners.map(([x, z]) => {
          const px = lerp(x, c[0], 0.07),
            pz = lerp(z, c[1], 0.07);
          return [px * narrow(pz), 0.01, pz];
        }),
        up,
      );
    }
}

// Tufts of grass and poppies along the road.
for (let k = 0; k < 260; k++) {
  const random = chance("tuft " + k),
    side = random() < 0.5 ? -1 : 1,
    x = side * (3.9 + random() ** 2 * 34),
    z = lerp(-184, -128, random());
  if (Math.hypot(x - 24, z + 124) < 9.5) continue;
  const poppy = random() < 0.4,
    h = 0.22 + random() * 0.3;
  doubleSided(() => {
    for (let j = 0; j < 3; j++) {
      const a = random() * tau,
        w = 0.05 + random() * 0.05,
        [c, d] = [Math.cos(a), Math.sin(a)],
        lean = 0.12 + random() * 0.12;
      face(
        tone(0x6f8250, random(), 0.25),
        [
          [x - w * d, 0, z + w * c],
          [x + w * d, 0, z - w * c],
          [x + lean * c, h * (0.7 + 0.3 * random()), z + lean * d],
        ],
        up,
      );
    }
  });
  if (poppy)
    lathe(
      x,
      z,
      [
        [0.02, h],
        [0.085, h + 0.07],
        [0.05, h + 0.09],
      ],
      5,
      (r, j) => (r > 2 ? dark : j % 2 ? 0xd9443c : 0xf0604a),
    );
}

// A drum of a fallen column.
const drum = (x, z, r, h) =>
  lathe(
    x,
    z,
    [
      [r, 0],
      [r, h],
    ],
    10,
    (_, j) => (j % 2 ? travertine : worn),
  );

// The boundary stones around the northern half, and fallen blocks.
for (let i = 6; i <= 35; i += 2) {
  const [x, , z] = radial(i, -14, 0);
  lathe(
    x,
    z,
    [
      [0.42, 0],
      [0.36, 1.35],
      [0.2, 1.65],
    ],
    7,
    (k, j) => (j % 3 ? travertine : worn),
  );
}
for (let k = 0; k < 46; k++) {
  const random = chance("ruin " + k),
    a = random() * bays,
    i = Math.floor(a),
    d = exposed(i) ? lerp(-4, 5, random()) : -lerp(6, 24, random()),
    [x, , z] = ringMap(i)(a - i, d, 0);
  if (Math.abs(x) < 5 || Math.hypot(x - 24, z + 124) < 10) continue;
  if (random() < 0.35) drum(x, z, 0.61, 0.7 + random());
  else
    local(x, z, random() * 3, () =>
      box(
        0,
        0,
        0,
        1 + random() * 1.3,
        0.5 + random() * 0.6,
        0.8 + random() * 0.6,
        tone(travertine, random(), 0.2),
        worn,
        pale,
      ),
    );
}

// Capitals, drums and carved blocks set against the piers of the corridors.
for (let i = 1; i < bays; i += 3) {
  if (isGate(i) || isGate(wrap(i + 1))) continue;
  const random = chance("fragment " + i);
  for (const d of tall(i) ? [6.6, 13.5] : [13.5]) {
    const [x, , z] = ringMap(i)(random() < 0.5 ? 0.04 : 0.96, d, 0),
      kind = random();
    if (kind < 0.4) drum(x, z, 0.42, 0.7 + random() * 1.1);
    else if (kind < 0.7) {
      lathe(
        x,
        z,
        [
          [0.36, 0],
          [0.4, 0.45],
          [0.6, 0.8],
        ],
        8,
        (k, j) => ((j + k) % 2 ? marble : worn),
      );
      box(x, 0.8, z, 1.25, 0.16, 1.25, marble, worn, marble);
    } else
      local(x, z, random() * 0.6, () => {
        box(0, 0, 0, 1.1, 0.55, 0.7, travertine, worn, pale);
        box(0.08, 0.55, 0, 0.8, 0.42, 0.55, pale, worn, marble);
      });
  }
}

// The amphitheatre has always belonged to its cats. They face -Z, their feet
// at the origin, with measures in metres.

// A closed tube through rings [centre, half-width along across, half-height].
function tube(rings, across, n, colorAt) {
  const at = rings.map(([c]) => c),
    along = at.map((_, k) =>
      unit(minus(at[Math.min(k + 1, at.length - 1)], at[Math.max(k - 1, 0)])),
    ),
    p = (k, j) => {
      const [c, w, h] = rings[k],
        [t, a] = [along[k], (tau * j) / n],
        rise = unit([
          across[1] * t[2] - across[2] * t[1],
          across[2] * t[0] - across[0] * t[2],
          across[0] * t[1] - across[1] * t[0],
        ]);
      return add(add(c, across, w * Math.cos(a)), rise, h * Math.sin(a));
    };
  for (let k = 1; k < rings.length; k++)
    for (let j = 0; j < n; j++) {
      const points = [p(k - 1, j), p(k - 1, j + 1), p(k, j + 1), p(k, j)],
        // From the middle of the axis to the middle of the face.
        hint = [0, 1, 2].map(
          (i) =>
            points.reduce((s, q) => s + q[i] / 4, 0) -
            (at[k - 1][i] + at[k][i]) / 2,
        );
      face(colorAt(k, j), points, hint);
    }
  for (const [k, hint] of [
    [0, opposite(along[0])],
    [rings.length - 1, along.at(-1)],
  ])
    face(
      colorAt(k || 1, 0),
      Array.from({ length: n }, (_, j) => p(k, j)),
      hint,
    );
}
const sideways = [1, 0, 0];

// Coats: the back, its stripes, the belly with the paws, and the eyes.
const coats = {
  black: [0x453c46, 0x3b333d, 0x4f4650, 0xf2c14e],
  ginger: [0xd98a4c, 0xb9683a, 0xf6dfc2, 0x7fa65a],
  white: [0xf0e3d3, 0x9a8a86, 0xfaf1e4, 0x6fa3b8],
};

function catHead([x, y, z], [back, stripe, pale, eye]) {
  const at = (u, v, w) => [x + u, y + v, z + w];
  tube(
    [
      [at(0, 0, 0.055), 0.03, 0.03],
      [at(0, 0.004, 0.03), 0.054, 0.05],
      [at(0, 0.004, -0.005), 0.064, 0.056],
      [at(0, -0.002, -0.035), 0.055, 0.046],
      [at(0, -0.013, -0.055), 0.034, 0.027],
      [at(0, -0.016, -0.072), 0.022, 0.017],
    ],
    sideways,
    12,
    (k, j) => (k > 3 ? pale : j === 1 || j === 4 ? stripe : back),
  );
  for (const s of [-1, 1]) {
    // The ear, its hollow turned forwards.
    const [a, b, c, tip] = [
      at(s * 0.01, 0.043, -0.012),
      at(s * 0.06, 0.02, -0.006),
      at(s * 0.036, 0.034, 0.022),
      at(s * 0.054, 0.09, 0.002),
    ];
    face(back, [a, b, tip], [0, 0.2, -1]);
    face(back, [b, c, tip], [s, 0, 0.6]);
    face(back, [c, a, tip], [-s, 0, 0.6]);
    face(back, [a, b, c], down);
    const inner = (p) =>
      p.map(
        (v, i) =>
          lerp(v, (a[i] + b[i] + tip[i]) / 3, 0.36) - (i === 2 ? 0.004 : 0),
      );
    face(0xd99a8c, [a, b, tip].map(inner), [0, 0.2, -1]);

    // The eye and its narrow pupil, turned a little outwards.
    const lens = (color, w, h, out) =>
      face(
        color,
        [
          [-w, -0.1 * h],
          [0, h],
          [w, 0.35 * h],
          [0, -0.9 * h],
        ].map(([u, v]) =>
          at(s * (0.027 + u), 0.013 + v, 0.5 * u - 0.061 - out),
        ),
        [s * 0.5, 0, -1],
      );
    lens(eye, 0.014, 0.01, 0);
    lens(0x2c2530, 0.0035, 0.009, 0.002);
  }
  face(
    0xc9786f,
    [
      at(-0.009, -0.006, -0.075),
      at(0.009, -0.006, -0.075),
      at(0, -0.017, -0.075),
    ],
    [0, 0, -1],
  );
}

// A leg from the shoulder or the hip down to its paw.
const catLeg = (points, [back, , pale]) =>
  tube(points, sideways, 7, (k) => (k > points.length - 3 ? pale : back));

function catTail(points, across, [back, stripe]) {
  tube(
    points.map((c, k) => {
      const r = lerp(0.024, 0.013, k / (points.length - 1));
      return [c, r, r];
    }),
    across,
    7,
    (k) => (k % 2 ? back : stripe),
  );
}

// The trunk: between two rings of its section runs a narrow stripe, over the
// back and the flanks but not the belly.
function catBody(rings, [back, stripe, pale]) {
  const n = 12,
    sections = rings.slice(0, 1);
  for (let k = 1; k < rings.length; k++) {
    const [[c, w, h], [d, v, g]] = [rings[k - 1], rings[k]];
    for (const t of [0.4, 0.66, 1])
      sections.push([
        c.map((x, i) => lerp(x, d[i], t)),
        lerp(w, v, t),
        lerp(h, g, t),
      ]);
  }
  tube(sections, sideways, n, (k, j) => {
    const height = Math.sin((tau * (j + 0.5)) / n);
    return height < -0.55 ? pale : k % 3 === 2 && height > -0.2 ? stripe : back;
  });
}

function sittingCat(coat) {
  catBody(
    [
      [[0, 0.03, 0.19], 0.05, 0.03],
      [[0, 0.085, 0.145], 0.11, 0.085],
      [[0, 0.155, 0.09], 0.108, 0.1],
      [[0, 0.235, 0.035], 0.088, 0.085],
      [[0, 0.31, -0.01], 0.068, 0.068],
      [[0, 0.37, -0.035], 0.05, 0.048],
      [[0, 0.41, -0.045], 0.044, 0.04],
    ],
    coat,
  );
  catHead([0, 0.435, -0.07], coat);
  for (const s of [-1, 1]) {
    catLeg(
      [
        [[s * 0.046, 0.25, -0.02], 0.034, 0.036],
        [[s * 0.044, 0.13, -0.052], 0.025, 0.026],
        [[s * 0.042, 0.04, -0.062], 0.02, 0.02],
        [[s * 0.042, 0.016, -0.085], 0.024, 0.016],
        [[s * 0.042, 0.014, -0.108], 0.018, 0.01],
      ],
      coat,
    );

    // The folded haunch and the hind paw in front of it.
    tube(
      [
        [[s * 0.082, 0.07, 0.15], 0.02, 0.03],
        [[s * 0.09, 0.09, 0.105], 0.042, 0.075],
        [[s * 0.092, 0.085, 0.05], 0.04, 0.072],
        [[s * 0.09, 0.055, 0.005], 0.024, 0.04],
      ],
      sideways,
      9,
      (k) => (k === 2 ? coat[1] : coat[0]),
    );
    catLeg(
      [
        [[s * 0.098, 0.022, 0.06], 0.024, 0.02],
        [[s * 0.1, 0.02, 0], 0.025, 0.019],
        [[s * 0.1, 0.017, -0.038], 0.024, 0.016],
        [[s * 0.1, 0.014, -0.055], 0.016, 0.01],
      ],
      coat,
    );
  }
  catTail(
    [
      [0.02, 0.03, 0.19],
      [0.09, 0.026, 0.215],
      [0.15, 0.024, 0.18],
      [0.178, 0.022, 0.11],
      [0.17, 0.02, 0.03],
      [0.145, 0.018, -0.04],
      [0.1, 0.016, -0.085],
    ],
    up,
    coat,
  );
}

function walkingCat(coat) {
  catBody(
    [
      [[0, 0.235, 0.2], 0.03, 0.035],
      [[0, 0.235, 0.165], 0.062, 0.066],
      [[0, 0.225, 0.09], 0.07, 0.075],
      [[0, 0.22, 0], 0.07, 0.078],
      [[0, 0.225, -0.09], 0.064, 0.076],
      [[0, 0.25, -0.15], 0.05, 0.058],
      [[0, 0.285, -0.19], 0.04, 0.044],
    ],
    coat,
  );
  catHead([0, 0.315, -0.225], coat);

  // Each leg with how far its paw is ahead of its joint.
  for (const [x, z, step] of [
    [-0.036, -0.12, -0.07],
    [0.036, -0.12, 0.04],
    [-0.04, 0.14, 0.05],
    [0.04, 0.14, -0.06],
  ])
    catLeg(
      [
        [[x, 0.22, z], 0.034, 0.045],
        [[x, 0.13, z + step * 0.35 + 0.012], 0.024, 0.026],
        [[x, 0.045, z + step * 0.9], 0.016, 0.017],
        [[x, 0.018, z + step - 0.018], 0.022, 0.016],
        [[x, 0.014, z + step - 0.042], 0.016, 0.01],
      ],
      coat,
    );
  catTail(
    [
      [0, 0.25, 0.185],
      [0, 0.275, 0.235],
      [0, 0.33, 0.265],
      [0, 0.4, 0.27],
      [0, 0.46, 0.26],
      [0, 0.5, 0.285],
    ],
    sideways,
    coat,
  );
}

function lyingCat(coat) {
  catBody(
    [
      [[0, 0.07, 0.22], 0.05, 0.045],
      [[0, 0.09, 0.17], 0.1, 0.082],
      [[0, 0.098, 0.09], 0.115, 0.095],
      [[0, 0.095, 0], 0.105, 0.092],
      [[0, 0.1, -0.08], 0.09, 0.088],
      [[0, 0.13, -0.13], 0.06, 0.066],
      [[0, 0.165, -0.155], 0.044, 0.046],
    ],
    coat,
  );
  catHead([0, 0.195, -0.18], coat);
  for (const s of [-1, 1])
    catLeg(
      [
        [[s * 0.05, 0.04, -0.07], 0.03, 0.03],
        [[s * 0.045, 0.024, -0.15], 0.024, 0.022],
        [[s * 0.04, 0.018, -0.215], 0.023, 0.016],
        [[s * 0.04, 0.014, -0.235], 0.016, 0.01],
      ],
      coat,
    );
  catTail(
    [
      [0.03, 0.035, 0.215],
      [0.1, 0.028, 0.23],
      [0.15, 0.024, 0.18],
      [0.165, 0.022, 0.09],
      [0.155, 0.02, 0.01],
      [0.16, 0.018, -0.06],
    ],
    up,
    coat,
  );
}

// A cat in its pose, with its feet at height y.
function cat(pose, x, y, z, turn, coat) {
  lift = y;
  local(x, z, turn, () => pose(coat));
  lift = 0;
}
box(5.6, 0, -128, 1.5, 0.62, 1, travertine, worn, pale);
cat(sittingCat, 5.5, 0.62, -128, 0.5, coats.black);
cat(walkingCat, -3.1, 0.03, -30, 0.9, coats.ginger);
box(-4.4, 0, -101, 1.8, 0.5, 1.1, travertine, worn, pale);
cat(lyingCat, -4.4, 0.5, -101, 0.9, coats.white);

// Braziers along the way in and around the wooden floor.
function brazier(x, y, z) {
  lathe(
    x,
    z,
    [
      [0.24, y],
      [0.07, y + 0.12],
      [0.07, y + 0.95],
      [0.36, y + 1.25],
    ],
    8,
    (k, j) => (j % 2 ? 0x5a4148 : 0x73535a),
  );
  for (const [dx, dz, r, h, c] of [
    [0, 0, 0.27, 0.75, 0xff9a45],
    [0.1, -0.08, 0.15, 0.95, 0xffc765],
    [-0.1, 0.05, 0.12, 0.55, 0xffe9a6],
  ])
    unlit(() =>
      lathe(
        x + dx,
        z + dz,
        [
          [r, y + 1.25],
          [r * 0.8, y + 1.27 + h * 0.35],
          [0, y + 1.27 + h],
        ],
        6,
        (k, j) => mix(c, 0xff7a3a, j % 2 ? 0.25 : 0),
      ),
    );
}
for (const s of [-1, 1]) {
  for (const [x, z] of [
    [4.6, -98],
    [2.2, -75],
    [2.5, -62],
  ])
    brazier(s * x, 0, z);
  for (const k of [12, 22, 34]) brazier(s * (boardX(k) - 1.4), 0.03, boardZ(k));
}

// Pines and cypresses on the slopes around the square.
const trees = [
  [-92, -128, 17],
  [-106, -108, 20],
  [-118, -140, 16],
  [-121, -84, 19],
  [-128, -30, 18],
  [-120, 20, 21],
  [-131, 62, 17],
  [-103, 101, 19],
  [-60, 138, 18],
  [-18, 150, 20],
  [26, 142, 17],
  [70, 128, 20],
  [101, 96, 18],
  [118, 50, 21],
  [124, 4, 17],
  [116, -40, 20],
  [111, -84, 18],
  [104, -133, 21],
  [90, -160, 17],
  [-78, -176, 19],
  [-97, -205, 21],
  [82, -206, 20],
];
trees.forEach(([x, z, h], k) => {
  pine(x, z, h, "pine " + k);
  const random = chance("grove " + k);
  if (k % 2) {
    pine(x * (1.1 + random() * 0.08), z * 1.1 + 7, h * 0.8, "young pine " + k);
    return;
  }
  for (const j of [0, 1])
    cypress(
      x * 1.07 + random() * 4 + j * 4,
      z * 1.07 - 6 - j * 3,
      9 + random() * 5,
      "cypress " + k + " " + j,
    );
});

// The ruined temple behind the starting point: a platform and its columns.
box(0, 0, -229, 74, 2.2, 34, worn, soot, travertine);
box(0, 0, -210.5, 40, 1.1, 3, travertine, worn, pale);
for (let k = 0; k < 10; k++)
  if (k !== 3 && k !== 7)
    column(
      -31.5 + 7 * k,
      2.2,
      -216,
      0.85,
      k === 2 || k === 8 ? 5.5 : 12.4,
      0xcdb2a6,
      k !== 2 && k !== 8,
    );
box(-28, 14.6, -216, 9.4, 1.3, 2.4, travertine, worn, pale);
box(3.5, 14.6, -216, 16.6, 1.3, 2.4, travertine, worn, pale);

// ── Terrain and sky ─────────────────────────────────────────────────────

const skyRadius = 330,
  bearing = outer.map(([x, z]) => Math.atan2(x, z)),
  sunBearing = 0.33,
  sunHeight = 112;
const skyPoint = (i, r, y) => {
  const a = bearing[wrap(i)];
  return [r * Math.sin(a), y, r * Math.cos(a)];
};

boundary(() => {
  // The square, the ground under the amphitheatre and the pit of the arena.
  const rings = [53, 47, 34, 16, 0, -7, -14, -22, -32, -46],
    last = rings.length - 1;
  for (let i = 0; i < bays; i++) {
    const random = chance("ground " + i),
      cell = (r) => (j) =>
        r <= last ? radial(j, rings[r], 0) : skyPoint(j, skyRadius, 0);
    for (let r = 0; r <= last; r++) {
      const [a, b] = [cell(r), cell(r + 1)],
        base =
          r < 4
            ? earth
            : r < 6
              ? 0xcfb59c
              : r < 8
                ? 0xbfa592
                : r === 8
                  ? 0xa89a7a
                  : 0x8f9069;
      face(
        r === last ? base : tone(base, random(), 0.07),
        [a(i), a(i + 1), b(i + 1), b(i)],
        up,
      );
    }
    const centre = [0, pit, 0],
      p = radial(i, depth, 0),
      q = radial(i + 1, depth, 0),
      low = ([x, , z]) => [x, pit, z];
    face(
      tone(brickDark, random(), 0.2),
      [p, q, low(q), low(p)],
      [-p[0], 0, -p[2]],
    );
    face(tone(0x9b8a6e, random(), 0.14), [centre, low(p), low(q)], up);
  }

  // Dawn: gold at the horizon, then rose and lilac, blue above.
  const levels = 24,
    stops = [
      [0, 0xffcb94],
      [0.12, 0xffb98d],
      [0.27, 0xf5a294],
      [0.45, 0xcf95ac],
      [0.68, 0x9489bb],
      [1, 0x6374ae],
    ],
    skyAt = (k) => {
      const a = (Math.PI / 2) * (k / levels) ** 1.25;
      return [skyRadius * Math.cos(a), 250 * Math.sin(a)];
    };
  for (let k = 0; k < levels; k++) {
    const t = (k + 0.5) / levels,
      j = stops.findIndex(([s]) => s >= t),
      [a, b] = [stops[j - 1], stops[j]],
      f = (t - a[0]) / (b[0] - a[0]),
      [r0, y0] = skyAt(k),
      [r1, y1] = skyAt(k + 1);
    for (let i = 0; i < bays; i++) {
      const points = [skyPoint(i, r0, y0), skyPoint(i + 1, r0, y0)];
      if (k < levels - 1)
        points.push(skyPoint(i + 1, r1, y1), skyPoint(i, r1, y1));
      else points.push([0, 250, 0]);
      const [x, , z] = points[0];
      unlit(() => face(mix(a[1], b[1], f), points, [-x, -skyRadius / 2, -z]));
    }
  }
});

background(() => {
  // A disc facing the amphitheatre at the bearing a, r metres away.
  const facing = (a, r, y, points, color) => {
    const c = [r * Math.sin(a), y, r * Math.cos(a)],
      side = [Math.cos(a), 0, -Math.sin(a)];
    face(
      color,
      points.map(([u, v]) => add(add(c, side, u), up, v)),
      [-c[0], 0, -c[2]],
    );
  };
  [
    [30, 0xffc79a],
    [23, 0xffd3a2],
    [17, 0xffe0ae],
    [12.5, 0xffedc6],
    [9.5, 0xfff9e6],
  ].forEach(([r, c], k) =>
    facing(
      sunBearing,
      255 - k * 0.5,
      sunHeight,
      Array.from({ length: 40 }, (_, j) => [
        r * Math.cos((tau * j) / 40),
        r * Math.sin((tau * j) / 40),
      ]),
      c,
    ),
  );

  // Long thin clouds lit from below.
  for (let k = 0; k < 26; k++) {
    const random = chance("cloud " + k),
      a = (tau * (k + random() * 0.7)) / 26,
      w = 22 + random() * 38,
      h = 1.4 + random() * 2.6,
      y = 50 + random() * 75,
      warm = (1 + Math.cos(a - sunBearing)) / 2,
      r = Math.sqrt(1 - (y / 250) ** 2) * skyRadius - 28 - k * 0.2;
    facing(
      a,
      r,
      y,
      [
        [-w, 0],
        [-w * 0.3, -h * 0.5],
        [w * 0.5, -h * 0.35],
        [w, h * 0.2],
        [w * 0.25, h],
        [-w * 0.45, h * 0.7],
      ],
      mix(0xc7a0c0, 0xffd0ae, warm),
    );
  }

  // The hills and the city around, paler as they recede.
  for (const [r, low, high, near, far] of [
    [318, 17, 27, 0xd2a0a6, 0xa58cae],
    [300, 9, 19, 0xb08793, 0x8b7a9a],
    [280, 4, 11, 0x87726f, 0x6e6a78],
  ]) {
    const n = 144,
      height = (j) => {
        const a = (tau * j) / n;
        return lerp(
          low,
          high,
          0.5 + 0.28 * Math.sin(3 * a + r) + 0.22 * Math.sin(7 * a + r * 2),
        );
      },
      at = (j, y) => [
        r * Math.sin((tau * j) / n),
        y,
        r * Math.cos((tau * j) / n),
      ];
    for (let j = 0; j < n; j++) {
      const a = (tau * (j + 0.5)) / n;
      face(
        mix(far, near, (1 + Math.cos(a - sunBearing)) / 2),
        [at(j, 0), at(j + 1, 0), at(j + 1, height(j + 1)), at(j, height(j))],
        [-Math.sin(a), 0, -Math.cos(a)],
      );
    }
  }
  for (let k = 0; k < 64; k++) {
    const random = chance("skyline " + k),
      a = (tau * (k + random() * 0.8)) / 64,
      r = 296 - k * 0.12,
      kind = random(),
      c = mix(0x82758f, 0xa98088, (1 + Math.cos(a - sunBearing)) / 2),
      h = 14 + random() * 7;
    if (kind < 0.18) {
      // A dome with its lantern.
      const w = 5 + random() * 3;
      facing(
        a,
        r,
        0,
        [
          [0, 0],
          [w, 0],
          [w, h],
          ...Array.from({ length: 9 }, (_, j) => [
            w * 0.92 * Math.cos((Math.PI * (j + 0.5)) / 10),
            h + w * 1.15 * Math.sin((Math.PI * (j + 0.5)) / 10),
          ]),
          [-w, h],
          [-w, 0],
        ],
        c,
      );
      facing(
        a,
        r - 0.05,
        h + w * 1.05,
        [
          [-0.6, 0],
          [0.6, 0],
          [0.4, 3],
          [0, 4.6],
          [-0.4, 3],
        ],
        c,
      );
    } else if (kind < 0.36)
      // A bell tower.
      facing(
        a,
        r,
        0,
        [
          [-1.7, 0],
          [1.7, 0],
          [1.7, h + 9],
          [0, h + 13],
          [-1.7, h + 9],
        ],
        c,
      );
    else {
      const w = 5 + random() * 8;
      facing(
        a,
        r,
        0,
        [
          [-w, 0],
          [w, 0],
          [w, h],
          [w * 0.7, h + 2],
          [-w * 0.7, h + 2],
          [-w, h],
        ],
        c,
      );
    }
  }
});

// Swifts wheeling over the ruin.
for (let k = 0; k < 44; k++) {
  const random = chance("swift " + k),
    a = random() * tau,
    r = 12 + random() * 46,
    x = r * Math.cos(a) - 8,
    y = 42 + random() * 34,
    z = r * Math.sin(a) - 10,
    s = 0.7 + random() * 0.5;
  local(x, z, random() * tau, () =>
    doubleSided(() => {
      for (const e of [-1, 1])
        face(
          0x4d4257,
          [
            [0, y, -0.25 * s],
            [e * 0.95 * s, y + 0.35 * s, 0.35 * s],
            [0, y, 0.3 * s],
          ],
          up,
        );
    }),
  );
}

console.log(
  save(
    process.argv[2] ?? new URL("../../docs/worlds/FLAVIA.TXT", import.meta.url),
    600,
  ),
);
