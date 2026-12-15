// The solids of a model: one-sided triangles joined by their edges.
// P holds the points with Y up, F the one-sided faces [a, b, c, ...] and
// D the double-sided ones.
//  - hidden(i): face i lies inside other solids, closed all round or on
//    the ground only, where it is never seen from outside;
//  - enclosure(i): the one solid face i lies all inside, if any;
//  - sunk(a, b, own): the edge from a to b of solid own lies in another
//    solid, which closes it;
//  - buried(t, n, own, sides) and covered(t, n, self, own): the same tests
//    for any triangle t, also double-sided, on the given sides of n;
//  - pieces(skip): the double-sided triangles in pieces joined by their
//    edges, leaving out those in skip;
//  - loose(s): solid s is a flat piece with open edges;
//  - laid(s): solid s is a flat piece laid on something, with a surface
//    right behind it, as a window on a wall, or sunk into a solid behind:
//    never seen from behind, it needs no thickness;
//  - turned(s): solid s is a flat piece laid on something in front of it,
//    drawn the wrong way round: never seen from the front, it is laid once
//    turned.

// The ground of every world lies at y = -6; paths and stones just over it.
export const ground = (p) => p[1] < -5.9;

// cover: more triangles, such as the background, that only cover others.
export function solids(P, F, D = [], cover = []) {
  const parent = F.map((_, i) => i);
  const root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  const walks = new Map();
  F.forEach((f, i) => {
    for (let k = 0; k < 3; k++) {
      const a = f[k],
        b = f[(k + 1) % 3],
        key = a < b ? `${a} ${b}` : `${b} ${a}`;
      if (walks.has(key)) parent[root(i)] = root(walks.get(key)[0]);
      else walks.set(key, []);
      walks.get(key).push(i);
    }
  });
  // An edge walked once is open, unless it lies on the ground.
  const open = new Set();
  for (const [key, list] of walks) {
    const [a, b] = key.split(" ").map(Number);
    if (list.length === 1 && !(ground(P[a]) && ground(P[b])))
      open.add(root(list[0]));
  }
  // With Y up, the right-hand normal of a one-sided face points into its
  // solid, and the volume of a solid comes out negative. A solid seen from
  // inside, as the sky, comes out positive: it holds the world, and is no
  // host.
  const corners = F.map((f) => f.slice(0, 3).map((i) => P[i]));
  const volume = new Map();
  corners.forEach(([a, b, c], i) => {
    const v =
      a[0] * (b[1] * c[2] - b[2] * c[1]) -
      a[1] * (b[0] * c[2] - b[2] * c[0]) +
      a[2] * (b[0] * c[1] - b[1] * c[0]);
    volume.set(root(i), (volume.get(root(i)) ?? 0) + v);
  });
  const host = (s) => volume.get(s) < 0 && !open.has(s);
  // The right-hand normal of a triangle, of length 1.
  const normal = ([a, b, c]) => {
    const u = b.map((v, k) => v - a[k]),
      w = c.map((v, k) => v - a[k]),
      n = [
        u[1] * w[2] - u[2] * w[1],
        u[2] * w[0] - u[0] * w[2],
        u[0] * w[1] - u[1] * w[0],
      ],
      l = Math.hypot(...n);
    return l < 1e-12 ? null : n.map((v) => v / l);
  };
  const normals = corners.map(normal);
  // Points over a face, on a grid of the given step that shrinks by 2%
  // towards the centre, keeping the corners a little inside.
  function* grid([a, b, c], step, least = 1) {
    const u = b.map((v, k) => v - a[k]),
      w = c.map((v, k) => v - a[k]),
      side = Math.max(
        Math.hypot(...u),
        Math.hypot(...w),
        Math.hypot(...b.map((v, k) => v - c[k])),
      ),
      steps = Math.max(least, Math.ceil(side / step)),
      f = 0.98 / steps;
    for (let s = 0; s <= steps; s++)
      for (let t = 0; s + t <= steps; t++) {
        const x = (s - steps / 3) * f + 1 / 3,
          y = (t - steps / 3) * f + 1 / 3;
        yield [0, 1, 2].map((k) => a[k] + x * u[k] + y * w[k]);
      }
  }
  // A point is inside a solid when a ray going up from it crosses the solid
  // an odd number of times; going up, a solid open at the ground counts too.
  // Triangles are binned by cells of 2 m seen from above.
  const cell = (x, z) => `${Math.floor(x / 2)} ${Math.floor(z / 2)}`;
  const cells = new Map();
  corners.forEach((t, i) => {
    if (!host(root(i))) return;
    const xs = t.map((p) => p[0]),
      zs = t.map((p) => p[2]);
    for (let x = Math.floor(Math.min(...xs) / 2); x <= Math.max(...xs) / 2; x++)
      for (
        let z = Math.floor(Math.min(...zs) / 2);
        z <= Math.max(...zs) / 2;
        z++
      ) {
        const key = `${x} ${z}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(i);
      }
  });
  function above([x, y, z], [a, b, c]) {
    const d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
    if (Math.abs(d) < 1e-12) return false;
    const u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / d,
      v = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / d;
    if (u < 0 || v < 0 || u + v > 1) return false;
    return a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]) > y;
  }
  // The solids other than own that hold point p.
  function holders(p, own) {
    const crossings = new Map();
    for (const j of cells.get(cell(p[0], p[2])) ?? []) {
      const s = root(j);
      if (s !== own && above(p, corners[j]))
        crossings.set(s, (crossings.get(s) ?? 0) + 1);
    }
    return [...crossings].filter(([, k]) => k % 2).map(([s]) => s);
  }
  const inside = (p, own) => holders(p, own).length > 0;
  // Whether the edge from a to b of solid own lies in another solid, or
  // against it, even along one of its corners: half a centimetre off its
  // middle, one way or another, is inside it. There, the other solid closes
  // it, as the roof closes a chimney without its foot.
  const ways = [-1, 0, 1]
    .flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => [x, y, z])))
    .filter((w) => w.some(Boolean));
  function sunk(a, b, own) {
    const m = a.map((v, k) => (v + b[k]) / 2 + [1.3e-5, 0, 2.9e-5][k]);
    return ways.some((w) =>
      inside(
        m.map((v, k) => v + 0.005 * w[k]),
        own,
      ),
    );
  }
  // Triangle t is buried when every point of a grid of 50 cm over it, half
  // a centimetre off it on each of the given sides of n, lies inside a
  // solid other than own.
  function buried(t, n, own, sides) {
    for (const q of grid(t, 0.5))
      for (const side of sides) {
        const p = q.map(
          (v, k) => v + side * 0.005 * n[k] + [1.3e-5, 0, 2.9e-5][k],
        );
        if (!inside(p, own)) return false;
      }
    return true;
  }
  // A face is hidden when it is buried on its outer side.
  function hidden(i) {
    const n = normals[i];
    if (!n || corners[i].every(ground)) return false;
    return buried(corners[i], n, root(i), [-1]);
  }
  // The solid that holds every point of a fine grid over face i, on its
  // outer side, if any: a face only partly in a solid, or between two, as a
  // stem from a stone to a cap, has none.
  function enclosure(i) {
    const n = normals[i];
    if (!n || corners[i].every(ground)) return null;
    let common = null;
    for (const q of grid(corners[i], 0.25, 8)) {
      const p = q.map((v, k) => v - 0.005 * n[k] + [1.3e-5, 0, 2.9e-5][k]),
        here = holders(p, root(i));
      common = common ? common.filter((s) => here.includes(s)) : here;
      if (!common.length) return null;
    }
    return common[0];
  }
  // Every triangle, one- and double-sided, binned by cubes of 2 m.
  const all = [...corners, ...D, ...cover],
    cubes = new Map(),
    cube = (p) => p.map((v) => Math.floor(v / 2));
  all.forEach((t, i) => {
    const lo = cube([0, 1, 2].map((k) => Math.min(...t.map((p) => p[k])))),
      hi = cube([0, 1, 2].map((k) => Math.max(...t.map((p) => p[k]))));
    for (let x = lo[0]; x <= hi[0]; x++)
      for (let y = lo[1]; y <= hi[1]; y++)
        for (let z = lo[2]; z <= hi[2]; z++) {
          const key = `${x} ${y} ${z}`;
          if (!cubes.has(key)) cubes.set(key, []);
          cubes.get(key).push(i);
        }
  });
  // Whether the segment from p to q crosses triangle t.
  function crosses(p, q, [a, b, c]) {
    const d = q.map((v, k) => v - p[k]),
      e1 = b.map((v, k) => v - a[k]),
      e2 = c.map((v, k) => v - a[k]),
      h = [
        d[1] * e2[2] - d[2] * e2[1],
        d[2] * e2[0] - d[0] * e2[2],
        d[0] * e2[1] - d[1] * e2[0],
      ],
      det = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2];
    if (Math.abs(det) < 1e-12) return false;
    const s = p.map((v, k) => v - a[k]),
      u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / det;
    if (u < 0 || u > 1) return false;
    const g = [
        s[1] * e1[2] - s[2] * e1[1],
        s[2] * e1[0] - s[0] * e1[2],
        s[0] * e1[1] - s[1] * e1[0],
      ],
      v = (d[0] * g[0] + d[1] * g[1] + d[2] * g[2]) / det;
    if (v < 0 || u + v > 1) return false;
    const t = (e2[0] * g[0] + e2[1] * g[1] + e2[2] * g[2]) / det;
    return t >= 0 && t <= 1;
  }
  // Triangle t, number self among the one- and double-sided ones, is
  // covered along n when, from every point of a grid of 1 m over it, a
  // segment of 50 cm going that way meets another triangle. Given the solid
  // own of t, a point just off t that way inside another solid counts too.
  function covered(t, n, self, own) {
    for (const p of grid(t, 1)) {
      if (
        own !== undefined &&
        inside(
          p.map((v, k) => v + 0.005 * n[k] + [1.3e-5, 0, 2.9e-5][k]),
          own,
        )
      )
        continue;
      const from = p.map((v, k) => v + 0.001 * n[k]),
        to = p.map((v, k) => v + 0.5 * n[k]),
        [lo, hi] = [from, to].map(cube),
        seen = new Set();
      let found = false;
      for (let x = Math.min(lo[0], hi[0]); x <= Math.max(lo[0], hi[0]); x++)
        for (let y = Math.min(lo[1], hi[1]); y <= Math.max(lo[1], hi[1]); y++)
          for (let z = Math.min(lo[2], hi[2]); z <= Math.max(lo[2], hi[2]); z++)
            for (const j of cubes.get(`${x} ${y} ${z}`) ?? [])
              if (j !== self && !seen.has(j)) {
                seen.add(j);
                if (crosses(from, to, all[j])) found = true;
              }
      if (!found) return false;
    }
    return true;
  }
  // Whether nothing is seen of face i from the side of n: a surface right
  // there, or a solid it is sunk into.
  const shut = (i, n) => covered(corners[i], n, i, root(i));
  // A face is laid when it is shut behind. With Y up, the right-hand
  // normal points behind a one-sided face.
  const behind = (i) => !normals[i] || shut(i, normals[i]);
  // The faces of each solid, and whether it is flat: all its faces on one
  // plane, turned the same way.
  const members = new Map();
  F.forEach((_, i) => {
    if (!members.has(root(i))) members.set(root(i), []);
    members.get(root(i)).push(i);
  });
  function flat(s) {
    const list = members.get(s).filter((i) => normals[i]);
    if (!list.length) return false;
    const n = normals[list[0]],
      a = corners[list[0]][0];
    return list.every(
      (i) =>
        n.reduce((sum, v, k) => sum + v * normals[i][k], 0) > 0.9999 &&
        corners[i].every(
          (p) =>
            Math.abs(n.reduce((sum, v, k) => sum + v * (p[k] - a[k]), 0)) <
            0.001,
        ),
    );
  }
  // A flat piece with open edges: laid on something, or a billboard.
  const loose = (s) => open.has(s) && flat(s),
    laid = (s) => loose(s) && members.get(s).every((i) => behind(i)),
    turned = (s) =>
      loose(s) &&
      members.get(s).every(
        (i) =>
          !normals[i] ||
          shut(
            i,
            normals[i].map((v) => -v),
          ),
      );
  // The double-sided triangles in pieces joined by their edges, each with
  // whether it is closed, whether it lies in solids on both sides, and,
  // for a flat piece, the side nothing of it is seen from, if any.
  function pieces(skip = new Set()) {
    const parent = D.map((_, i) => i),
      top = (i) => (parent[i] === i ? i : (parent[i] = top(parent[i]))),
      walked = new Map();
    D.forEach((t, i) => {
      if (skip.has(i)) return;
      for (let k = 0; k < 3; k++) {
        const [a, b] = [t[k], t[(k + 1) % 3]].map((p) => p.join(" ")),
          key = a < b ? `${a}|${b}` : `${b}|${a}`;
        if (walked.has(key)) parent[top(i)] = top(walked.get(key)[0]);
        else walked.set(key, []);
        walked.get(key).push(i);
      }
    });
    const open = new Set();
    for (const list of walked.values())
      if (list.length !== 2) open.add(top(list[0]));
    const groups = new Map();
    D.forEach((_, i) => {
      if (skip.has(i)) return;
      if (!groups.has(top(i))) groups.set(top(i), []);
      groups.get(top(i)).push(i);
    });
    return [...groups].map(([g, list]) => {
      const n0 = list.map((i) => normal(D[i])).find(Boolean),
        a = D[list[0]][0],
        dot = (u, v) => u.reduce((s, x, k) => s + x * v[k], 0),
        flat =
          n0 &&
          list.every((i) => {
            const n = normal(D[i]);
            return (
              !n ||
              (Math.abs(dot(n, n0)) > 0.9999 &&
                D[i].every(
                  (p) =>
                    Math.abs(
                      dot(
                        p.map((v, k) => v - a[k]),
                        n0,
                      ),
                    ) < 0.001,
                ))
            );
          });
      return {
        list,
        closed: !open.has(g),
        sunk:
          !!n0 &&
          list.every((i) => {
            const n = normal(D[i]);
            return !n || buried(D[i], n, -1, [-1, 1]);
          }),
        shut: flat
          ? ([1, -1]
              .map((side) => n0.map((v) => side * v))
              .find((n) =>
                list.every((i) => covered(D[i], n, corners.length + i, -1)),
              ) ?? null)
          : null,
      };
    });
  }
  return {
    pieces,
    enclosure,
    sunk,
    root,
    hidden,
    members,
    loose,
    laid,
    turned,
    normal,
    buried,
    covered,
  };
}
