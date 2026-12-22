// The TXT writes coordinates with four decimals: anything thinner than a
// tenth of a millimetre is below the written precision.
export const decimals = 4,
  precision = 10 ** -decimals;

// A point as reports write it, to the millimetre.
export const point = (p) => p.map((v) => +v.toFixed(3)).join(",");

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

// Match directed edges in generator coordinates. Only unmatched edges need
// the interval sweep, so a T-junction never changes the exported mesh.
export function topology(P, F) {
  const parent = F.map((_, i) => i),
    walks = new Map(),
    invalid = new Set(),
    tangled = new Map(),
    lines = new Map(),
    free = [],
    joined = new Set();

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
      const list = walks.get(key);
      if (!list) walks.set(key, [i]);
      else {
        join(i, list[0]);
        if (list.length > 1 || forward(list[0], a, b)) invalid.add(i);
        list.push(i);
      }
    }
  });
  for (const [key, list] of walks) {
    if (list.length !== 1) continue;
    const i = list[0];
    let [a, b] = key.split(" ").map(Number);
    if (!forward(i, a, b)) [a, b] = [b, a];
    const p = P[a],
      q = P[b],
      d = q.map((x, k) => x - p[k]),
      abs = d.map(Math.abs),
      axis = abs.indexOf(Math.max(...abs));
    if (!d[axis]) {
      invalid.add(i);
      continue;
    }
    const dir = d.map((x) => x / d[axis]),
      line = [...dir, ...p.map((x, k) => x - dir[k] * p[axis])]
        .map((x) => Math.round(x * 1e8))
        .join();
    if (!lines.has(line)) lines.set(line, []);
    lines.get(line).push({ a, b, i, key, axis });
    joined.add(key);
  }

  // Two faces walking one line the same way, both on the same side of it,
  // lie side by side, as a stone against a wall; on opposite sides, one of
  // them is turned the wrong way.
  function sideBySide(e, f) {
    const across = ({ a, b, i }) => {
      const p = P[a],
        d = P[b].map((v, k) => v - p[k]),
        c = P[F[i].find((v) => v !== a && v !== b)].map((v, k) => v - p[k]),
        t = dot(c, d) / dot(d, d);
      return c.map((v, k) => v - t * d[k]);
    };
    return root(e.i) !== root(f.i) && dot(across(e), across(f)) > 0;
  }
  for (const group of lines.values()) {
    const k = group[0].axis;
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
      if (active.length === 2 && positive(e) !== positive(active[1]))
        join(e.i, active[1].i);
      else if (
        active.length === 1 ||
        (active.length === 2 && sideBySide(active[0], active[1]))
      ) {
        // Two pieces side by side can run their rims along one line the
        // same way: each keeps its own free edge.
        for (const t of active) {
          joined.delete(t.key);
          free.push(positive(t) ? [t.i, a, b] : [t.i, b, a]);
        }
      } else
        for (const t of active) {
          invalid.add(t.i);
          joined.delete(t.key);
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
    if (!rims.has(s)) rims.set(s, []);
    rims.get(s).push([a, b]);
  }
  return {
    root,
    parent,
    walks,
    rims,
    joined,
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
      m = newell(points),
      length = Math.hypot(...m),
      flat = "apertura non piana, che save() non sa chiudere";
    if (length < 1e-12) return flat;
    const off = Math.max(
      ...points.map(
        (p) =>
          Math.abs(
            dot(
              m,
              p.map((x, k) => x - points[0][k]),
            ),
          ) / length,
      ),
    );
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
    const n = m.map((x) => -x / length);
    if (patches.some((t) => dot(normal(t), n) < 0))
      return "contorno che si interseca";
    loops.push({ patches, base: points[0], n });
  }

  // Two loops on one plane, turned opposite ways, are usually a ring with
  // its hole, which caps of single loops cannot describe.
  for (const a of loops)
    for (const b of loops)
      if (
        a !== b &&
        dot(a.n, b.n) < -1 + 1e-10 &&
        Math.abs(
          dot(
            a.n,
            b.base.map((x, k) => x - a.base[k]),
          ),
        ) < 1e-8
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

  // Project along the dominant component of the area vector.
  const area = [0, 0, 0];
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length];
    for (let k = 0; k < 3; k++) {
      const u = (k + 1) % 3,
        v = (k + 2) % 3;
      area[k] +=
        (p[u] - ring[0][u]) * (q[v] - ring[0][v]) -
        (p[v] - ring[0][v]) * (q[u] - ring[0][u]);
    }
  });
  const length = Math.hypot(...area);
  if (length < 1e-12) return null;
  const axis = area.map(Math.abs).indexOf(Math.max(...area.map(Math.abs)));
  const x = (axis + 1) % 3,
    y = (axis + 2) % 3,
    sign = Math.sign(area[axis]);
  if (
    ring.some(
      (p) =>
        Math.abs(
          dot(
            area,
            p.map((v, k) => v - ring[0][k]),
          ),
        ) >
        length * precision,
    )
  )
    return null;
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

// The unit right-hand normal of a triangle, or null when it is degenerate.
// The right-hand normal of a triangle, as long as twice its area.
export function cross([a, b, c]) {
  const u = b.map((v, k) => v - a[k]),
    w = c.map((v, k) => v - a[k]);
  return [
    u[1] * w[2] - u[2] * w[1],
    u[2] * w[0] - u[0] * w[2],
    u[0] * w[1] - u[1] * w[0],
  ];
}

export function normal(t) {
  const n = cross(t),
    l = Math.hypot(...n);
  return l < 1e-12 ? null : n.map((v) => v / l);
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
