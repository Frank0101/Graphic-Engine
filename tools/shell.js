// The TXT writes coordinates with four decimals: anything thinner than a
// tenth of a millimetre is below the written precision.
export const decimals = 4,
  precision = 10 ** -decimals;

// The tolerances absorb the rounding, the gaps measure a real empty space.
// Two surfaces that touch are both rounded when written: they may stand
// apart by twice the precision.
export const touchTolerance = 2 * precision;

// The corners of a flat piece, rounded one by one, stray a little from the
// plane of its first triangle: the more, the larger the piece.
export const flatTolerance = 0.001;

// A decoration laid on a wall, or on another one, stands about a centimetre
// in front of it. Any farther it hangs in the air, and its back can be seen.
export const laidGap = 0.02;

// A sheet with a surface behind it, but only this near, is likely a
// decoration left hanging off its wall. With nothing there it is free.
export const hangingGap = 0.2;

// A piece with at least this share of its volume inside another one may stand
// where it was not meant to.
export const sunkShare = 0.3;

// Of a piece sunk in several others, those with less of it are not named.
export const leastPart = 0.01;

// What is left uncovered counts as a small mistake up to this share, and as a
// choice beyond it.
export const almostShare = 0.01;

// A triangle inside a solid that shows less than this many square metres, ten
// square millimetres, counts as all covered: it is less than a pixel from two
// metres.
export const leastShown = 0.00001;

// A lid smaller than the opening it was meant to close leaves a seam all
// round. A wider strip can be there on purpose.
export const seamGap = 0.1;

// A point as reports write it, to the millimetre.
export const point = (p) => p.map((v) => +v.toFixed(3)).join(",");

// So many triangles, as reports write them.
export const counted = (n) => n + (n === 1 ? " triangolo" : " triangoli");

// An area as reports write it, in square centimetres up to a hundred of them.
export const squared = (v) =>
  v < 0.01 ? +(1e4 * v).toPrecision(3) + " cm²" : +v.toPrecision(3) + " m²";

// Adds a value to the list of a key.
export function put(index, key, value) {
  const list = index.get(key);
  if (list) list.push(value);
  else index.set(key, [value]);
}

// The centre of a polygon, as the mean of its corners.
export function centroid(points) {
  return [0, 1, 2].map(
    (k) => points.reduce((sum, p) => sum + p[k], 0) / points.length,
  );
}

// Newell's normal of a closed outline, as long as twice its area.
export function newell(points) {
  const n = [0, 0, 0];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    for (let k = 0; k < 3; k++) {
      const [u, v] = [(k + 1) % 3, (k + 2) % 3];
      n[k] += (p[u] - q[u]) * (p[v] + q[v]);
    }
  });
  return n;
}

// How far p lies from the plane through a, on the side of its unit normal n.
export function distance(p, a, n) {
  return (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1] + (p[2] - a[2]) * n[2];
}

// The plane that best fits a closed outline: its centre, and the unit normal
// on the side of Newell's. Rounded corners tilt Newell's normal along a thin
// outline, so the least-squares slope left over it is taken away. Null for
// an outline without area.
export function plane(points) {
  const m = newell(points),
    length = Math.hypot(...m);
  if (length < 1e-12) return null;
  const n = m.map((v) => v / length),
    base = centroid(points),
    axis = n.map(Math.abs).indexOf(Math.min(...n.map(Math.abs))),
    t = [0, 1, 2].map((k) => (k === axis ? 1 : 0) - n[k] * n[axis]),
    size = Math.hypot(...t),
    e = t.map((v) => v / size),
    f = [
      n[1] * e[2] - n[2] * e[1],
      n[2] * e[0] - n[0] * e[2],
      n[0] * e[1] - n[1] * e[0],
    ];
  let [xx, xy, yy, xh, yh] = [0, 0, 0, 0, 0];
  for (const p of points) {
    const [x, y, h] = [e, f, n].map((v) => distance(p, base, v));
    xx += x * x;
    xy += x * y;
    yy += y * y;
    xh += x * h;
    yh += y * h;
  }
  const d = xx * yy - xy * xy,
    a = (xh * yy - yh * xy) / d,
    b = (yh * xx - xh * xy) / d,
    tilted = n.map((v, k) => v - a * e[k] - b * f[k]),
    l = Math.hypot(...tilted);
  return { base, n: tilted.map((v) => v / l) };
}

// The axis along which two points lie farthest apart.
function longest(p, q) {
  const d = p.map((v, k) => Math.abs(q[k] - v));
  return d.indexOf(Math.max(...d));
}

// Edges { a, b } grouped by the line they run along. A corner that splits an
// edge strays from its line once rounded: edges that lead from one end of a
// longer one to the other, no farther from it than that, go with it.
function alongLines(P, edges) {
  const parent = edges.map((_, i) => i),
    top = (i) => (parent[i] === i ? i : (parent[i] = top(parent[i]))),
    lines = new Map(),
    ends = new Map();
  edges.forEach(({ a, b }, i) => {
    const p = P[a],
      axis = longest(p, P[b]),
      d = P[b].map((v, k) => v - p[k]),
      dir = d.map((v) => v / d[axis]),
      line = [...dir, ...p.map((v, k) => v - dir[k] * p[axis])]
        .map((v) => Math.round(v * 1e8))
        .join();
    if (lines.has(line)) parent[i] = top(lines.get(line));
    else lines.set(line, i);
    for (const [v, w] of [
      [a, b],
      [b, a],
    ]) {
      put(ends, v, { i, w });
    }
  });
  edges.forEach(({ a, b }, i) => {
    const p = P[a],
      d = P[b].map((v, k) => v - p[k]),
      size = Math.hypot(...d);

    // Whether edges lead on from corner v, so far along, to b.
    function chain(v, along) {
      let found = false;
      for (const { i: j, w } of ends.get(v)) {
        if (j === i) continue;
        const c = P[w].map((x, k) => x - p[k]),
          t = dot(c, d) / size;
        if (
          t <= along ||
          Math.hypot(...c.map((x, k) => x - (t * d[k]) / size)) > touchTolerance
        )
          continue;
        if (w === b || (t < size && chain(w, t))) {
          parent[top(j)] = top(i);
          found = true;
        }
      }
      return found;
    }
    chain(a, 0);
  });
  const groups = new Map();
  edges.forEach((edge, i) => {
    put(groups, top(i), edge);
  });
  return groups.values();
}

// Match directed edges in generator coordinates. Only unmatched edges need
// the interval sweep, so a T-junction never changes the exported mesh.
// Where more than two faces meet, solids touch: each face joins the one that
// closes the same material, and those left over are rims of pieces leaning
// there, listed in leaning by the edge they share.
export function topology(P, F) {
  const parent = F.map((_, i) => i),
    walks = new Map(),
    invalid = new Set(),
    tangled = new Map(),
    unmatched = [],
    leaning = new Map(),
    free = [];

  function root(i) {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  }
  const join = (a, b) => {
    parent[root(a)] = root(b);
  };
  const forward = (i, a, b) => {
    const f = F[i];
    return f[(f.indexOf(a) + 1) % 3] === b;
  };
  F.forEach((f, i) => {
    for (let k = 0; k < 3; k++) {
      const a = f[k],
        b = f[(k + 1) % 3],
        key = a < b ? a + " " + b : b + " " + a;
      put(walks, key, i);
    }
  });

  // From an edge of face i, straight across to its third corner.
  function across({ a, b, i }) {
    const p = P[a],
      d = P[b].map((v, k) => v - p[k]),
      c = P[F[i].find((v) => v !== a && v !== b)].map((v, k) => v - p[k]),
      t = dot(c, d) / dot(d, d);
    return c.map((v, k) => v - t * d[k]);
  }

  // Edges of several faces along one line, sorted round it: a face whose
  // material lies ahead pairs with the next one, if it closes that material.
  // Null when two faces lie on each other, turned the same way.
  function pair(edges) {
    const along = ({ a, b }) => P[b].map((v, k) => v - P[a][k]),
      d = along(edges[0]),
      x = across(edges[0]),
      y = cross([[0, 0, 0], d, x]).map((v) => v / Math.hypot(...d));
    const turns = edges.map((edge) => {
      const c = across(edge),
        slack = touchTolerance / Math.hypot(...c),
        angle = Math.atan2(dot(c, y), dot(c, x));
      return {
        edge,
        slack,
        angle: angle < -slack ? angle + 2 * Math.PI : angle,
        ahead: dot(along(edge), d) > 0,
      };
    });
    const level = (s, t) =>
      Math.abs(s.angle - t.angle) <= Math.max(s.slack, t.slack);
    turns.sort((s, t) => (level(s, t) ? s.ahead - t.ahead : s.angle - t.angle));
    const loose = new Set(edges),
      pairs = [];
    for (const [k, s] of turns.entries()) {
      const t = turns[(k + 1) % turns.length];
      if (s.ahead === t.ahead && level(s, t)) return null;
      if (!s.ahead || t.ahead) continue;
      pairs.push([s.edge, t.edge]);
      loose.delete(s.edge);
      loose.delete(t.edge);
    }
    return { pairs, loose: [...loose] };
  }

  for (const [key, list] of walks) {
    const [a, b] = key.split(" ").map(Number),
      edges = list.map((i) =>
        forward(i, a, b) ? { a, b, i } : { a: b, b: a, i },
      );
    if (P[a].every((v, k) => v === P[b][k])) {
      for (const i of list) invalid.add(i);
      continue;
    }
    if (list.length === 1) {
      unmatched.push({ ...edges[0], key });
      continue;
    }

    if (list.length === 2 && edges[0].a !== edges[1].a) {
      join(...list);
      continue;
    }

    // Two faces walking an edge the same way may still meet others that
    // walk only a part of it.
    const met = list.length > 2 ? pair(edges) : { pairs: [], loose: edges };
    if (!met) {
      for (const i of list) {
        join(i, list[0]);
        invalid.add(i);
      }
      continue;
    }
    for (const [e, f] of met.pairs) join(e.i, f.i);
    for (const e of met.loose)
      unmatched.push({ ...e, key: key + " " + e.i, shared: key });
    leaning.set(
      key,
      met.loose.map(({ i }) => i),
    );
  }

  // Two faces walking one line the same way, both on the same side of it,
  // lie side by side, as a stone against a wall; on opposite sides, or along
  // the very same edge, one of them is turned the wrong way.
  function sideBySide(e, f) {
    return (
      root(e.i) !== root(f.i) &&
      (e.a !== f.a || e.b !== f.b) &&
      dot(across(e), across(f)) > 0
    );
  }
  const joined = new Set(unmatched.map(({ key }) => key));
  for (const group of alongLines(P, unmatched)) {
    const [{ a, b }] = group,
      k = longest(P[a], P[b]);
    const ids = [...new Set(group.flatMap((e) => [e.a, e.b]))].sort(
      (a, b) => P[a][k] - P[b][k],
    );
    for (let j = 1; j < ids.length; j++) {
      const a = ids[j - 1],
        b = ids[j],
        x = P[a][k],
        y = P[b][k];
      const active = group.filter(
        (e) =>
          Math.min(P[e.a][k], P[e.b][k]) <= x &&
          Math.max(P[e.a][k], P[e.b][k]) >= y,
      );
      if (!active.length) continue;
      const e = active[0],
        positive = (e) => P[e.a][k] < P[e.b][k];

      // Two pieces side by side can run their rims along one line the same
      // way: each keeps its own free edge.
      const met =
        active.length > 2
          ? pair(active)
          : active.length === 2 && positive(e) !== positive(active[1])
            ? { pairs: [active], loose: [] }
            : (active.length === 1 || sideBySide(...active)) && {
                pairs: [],
                loose: active,
              };
      if (met) {
        for (const [s, t] of met.pairs) join(s.i, t.i);
        for (const t of met.loose) {
          joined.delete(t.key);
          free.push(positive(t) ? [t.i, a, b] : [t.i, b, a]);
        }
      } else
        for (const t of active) {
          invalid.add(t.i);
          joined.delete(t.key);
          if (t.shared && leaning.delete(t.shared))
            for (const i of walks.get(t.shared)) join(t.i, i);
          tangled.set(
            t.i,
            P[a].map((v, n) => (v + P[b][n]) / 2),
          );
        }
    }
  }
  const rims = new Map();
  for (const [i, a, b] of free) {
    const s = root(i);
    put(rims, s, [a, b]);
  }
  return {
    root,
    parent,
    walks,
    rims,
    joined,
    leaning,
    broken: new Set([...invalid].map(root)),

    // Pieces broken by rims that overlap along one line, where they meet.
    tangled: new Map([...tangled].map(([i, p]) => [root(i), p])),
  };
}

// The signed solid angle distinguishes the playable side of the shell
// from a closed building or a shell that misses the initial viewpoint.
export function validateShell(P, F, eye) {
  if (!F.length || F.some((f) => f[6] === 2))
    throw Error("ERRORE involucro assente o a due facce");
  const { root, rims, broken } = topology(P, F);
  if (broken.size)
    throw Error("ERRORE involucro con spigoli invertiti o condivisi");
  for (const edges of rims.values()) {
    const [a, b] = edges[0];
    throw Error("ERRORE involucro aperto: " + P[a] + " → " + P[b]);
  }
  const triangles = F.map((f, i) => {
    if (root(i) !== root(0)) throw Error("ERRORE involucro disconnesso");
    const t = f.slice(0, 3).map((j) => P[j]);
    if (!normal(t)) throw Error("ERRORE involucro degenere");
    return t;
  });
  const sum = solidAngle(triangles, eye);
  if (!Number.isFinite(sum) || Math.abs(sum - 4 * Math.PI) > 1e-6)
    throw Error("ERRORE involucro invertito o vista iniziale esterna");
}

// The signed solid angle of closed triangles seen from eye: 4π from inside
// a surface that faces it, -4π from inside one turned away, 0 outside.
export function solidAngle(triangles, eye) {
  let sum = 0;
  for (const t of triangles) {
    const [a, b, c] = t.map((p) => p.map((x, k) => x - eye[k])),
      [A, B, C] = [a, b, c].map((p) => Math.hypot(...p));
    sum +=
      2 *
      Math.atan2(
        det(a, b, c),
        A * B * C + dot(a, b) * C + dot(b, c) * A + dot(c, a) * B,
      );
  }
  return sum;
}

// Each loop of free edges is capped on its own plane: the feet of a
// tunnel, or the two ends of a tower open above and below. The plane of an
// opening passes through base and has normal n, into the piece. A rim that
// cannot be capped gives the reason instead.
export function openings(P, edges) {
  const next = new Map(edges);
  if (next.size !== edges.length) return "contorno ramificato";
  const loops = [];
  while (next.size) {
    const start = next.keys().next().value,
      loop = [];
    let a = start;
    while (next.has(a)) {
      const b = next.get(a);
      loop.push([a, b]);
      next.delete(a);
      a = b;
    }
    if (a !== start) return "contorno non chiuso";

    // A loop off its own plane cannot be capped. Corners written with
    // four decimals may stray from the plane by up to the precision.
    const points = loop.map(([i]) => P[i]),
      fit = plane(points),
      flat = "apertura non piana, che save() non sa chiudere";
    if (!fit) return flat;
    const { base } = fit,
      n = fit.n.map((v) => -v),
      off = Math.max(...points.map((p) => Math.abs(distance(p, base, n))));
    if (off > precision)
      return (
        flat +
        ": si scosta di " +
        +off.toFixed(decimals) +
        " m dal piano, piegando su più facce o uscendone"
      );
    const patches = cap(P, loop);
    if (!patches) return "contorno che si interseca";

    // A cap folding over itself means the loop crosses itself; corners
    // within the precision of the plane tilt its triangles only slightly.
    if (patches.some((t) => dot(normal(t), n) < 0))
      return "contorno che si interseca";
    loops.push({ patches, base, n });
  }

  // Two loops on one plane, turned opposite ways, are usually a ring with
  // its hole, which caps of single loops cannot describe.
  for (const a of loops)
    for (const b of loops)
      if (
        a !== b &&
        dot(a.n, b.n) < 0 &&
        b.patches
          .flat()
          .every((p) => Math.abs(distance(p, a.base, a.n)) <= precision)
      )
        return "apertura con un foro";
  return loops;
}

// Reverse the rim to form a temporary cap, keeping the original vertices.
export function cap(P, edges) {
  const next = new Map(edges.map(([a, b]) => [b, a]));
  if (next.size !== edges.length || edges.length < 3) return null;
  const start = edges[0][1],
    ring = [];
  let i = start;
  while (next.has(i)) {
    ring.push(P[i]);
    const j = next.get(i);
    next.delete(i);
    i = j;
  }
  if (i !== start || next.size) return null;

  // Project along the dominant component of the normal.
  const fit = plane(ring);
  if (!fit) return null;
  const { base, n } = fit;
  if (ring.some((p) => Math.abs(distance(p, base, n)) > precision)) return null;
  const axis = n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs))),
    x = (axis + 1) % 3,
    y = (axis + 2) % 3,
    sign = Math.sign(n[axis]);
  const turn = (a, b, c) =>
    sign * ((b[x] - a[x]) * (c[y] - a[y]) - (b[y] - a[y]) * (c[x] - a[x]));
  const eps = 1e-12;
  const between = (a, b, c) =>
    (b[x] - a[x]) * (b[x] - c[x]) + (b[y] - a[y]) * (b[y] - c[y]) <= 0;
  const side = (a, b, c) =>
    Math.abs(turn(a, b, c)) <= eps ? 0 : Math.sign(turn(a, b, c));

  // Reject crossings, backtracking edges and non-adjacent contacts.
  const size = ring.length;
  for (let i = 0; i < size; i++) {
    const a = ring[i],
      b = ring[(i + 1) % size],
      c = ring[(i + 2) % size];
    if (!side(a, b, c) && !between(a, b, c)) return null;
    for (let j = i + 2; j < size; j++) {
      if (!i && j === size - 1) continue;
      const u = ring[j],
        v = ring[(j + 1) % size];
      const l = side(a, b, u),
        r = side(a, b, v),
        s = side(u, v, a),
        t = side(u, v, b);
      if (
        (l * r < 0 && s * t < 0) ||
        (!l && between(a, u, b)) ||
        (!r && between(a, v, b)) ||
        (!s && between(u, a, v)) ||
        (!t && between(u, b, v))
      )
        return null;
    }
  }
  const tris = [];
  if (
    ring.every(
      (p, i) => side(p, ring[(i + 1) % size], ring[(i + 2) % size]) >= 0,
    )
  ) {
    for (let j = 2; j < size; j++)
      if (side(ring[0], ring[j - 1], ring[j]))
        tris.push([ring[0], ring[j - 1], ring[j]]);
    return tris.length ? tris : null;
  }

  // Clip a convex ear only if no other vertex touches its interior or diagonal.
  while (ring.length > 3) {
    const ear = ring.findIndex((b, i) => {
      const a = ring.at(i - 1),
        c = ring[(i + 1) % ring.length];
      return (
        side(a, b, c) > 0 &&
        !ring.some(
          (p) =>
            p !== a &&
            p !== b &&
            p !== c &&
            side(a, b, p) >= 0 &&
            side(b, c, p) >= 0 &&
            side(c, a, p) >= 0,
        )
      );
    });
    if (ear < 0) return null;
    tris.push([ring.at(ear - 1), ring[ear], ring[(ear + 1) % ring.length]]);
    ring.splice(ear, 1);
  }
  if (side(...ring) <= 0) return null;
  tris.push(ring);
  return tris;
}

// The right-hand normal of a triangle, as long as twice its area.
export function cross([a, b, c]) {
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2],
    wx = c[0] - a[0],
    wy = c[1] - a[1],
    wz = c[2] - a[2];
  return [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
}

// The unit right-hand normal of a triangle, or null when it is degenerate.
export function normal(t) {
  const [x, y, z] = cross(t),
    l = Math.hypot(x, y, z);
  return l < 1e-12 ? null : [x / l, y / l, z / l];
}

// The box round some points.
export function extent(points) {
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  for (const p of points)
    for (let k = 0; k < 3; k++) {
      if (p[k] < lo[k]) lo[k] = p[k];
      if (p[k] > hi[k]) hi[k] = p[k];
    }
  return { lo, hi };
}

// Whether a box comes within reach of the one from lo to hi.
export function reaches(a, lo, hi, reach = 0) {
  for (let k = 0; k < 3; k++)
    if (a.hi[k] < lo[k] - reach || a.lo[k] > hi[k] + reach) return false;
  return true;
}

export function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

// The triple product a · (b × c), six times the signed volume of the
// tetrahedron from the origin.
export function det(a, b, c) {
  return (
    a[0] * (b[1] * c[2] - b[2] * c[1]) +
    a[1] * (b[2] * c[0] - b[0] * c[2]) +
    a[2] * (b[0] * c[1] - b[1] * c[0])
  );
}
