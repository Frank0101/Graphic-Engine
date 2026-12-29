// The solids of a model: one-sided triangles joined by their edges.
// P holds the points with Y up, F the one-sided faces [a, b, c, ...] and
// D the double-sided ones; cover the background, which only covers others,
// and world the certified shell of the world: when closed, all beyond it
// is solid, which hides and closes what lies there.
//  - enclosure(i), container(t, n, own): the one solid that hides a whole
//    triangle, inside it or resting on it, if any;
//  - sunk(a, b, own): the edge from a to b of solid own lies in another
//    solid, which closes it;
//  - pieces(skip, promoted): the double-sided triangles in pieces joined by
//    their edges, leaving out those in skip;
//  - loose(s): solid s is a flat piece with open edges;
//  - laid(s): solid s is a flat piece laid on something, with a surface
//    right behind it, as a window on a wall, or sunk into a solid behind:
//    never seen from behind, it needs no thickness;
//  - blind(t, n, i): nothing is seen of polygon t, on face i or on no
//    solid face, from the side of n, as for a window with the wall right
//    behind it;
//  - turned(s): solid s is a flat piece laid on something in front of it,
//    drawn the wrong way round: never seen from the front, it is laid once
//    turned;
//  - farthest(t, n): the surface that a hanging triangle t has behind it on
//    the side of n, and how far it is at most;
//  - backing(t, n): the nearest surface of the model behind triangle t on
//    the side of n, anywhere over it, and from how far to how far, if any;
//  - crossings(apart): the solids with much of their volume in others;
//  - outside(p): point p lies beyond the closed shell of the world;
//  - checkEdges, checkNear: report open, laid, inverted and shared edges,
//    gaps, and what is nearly closed, buried or laid.
// validateWorld certifies the shell round the eye; overlaps finds coplanar
// triangles that are covered, or overlap with a different colour.

import {
  almostShare,
  cap,
  centroid,
  counted,
  decimals,
  distance,
  extent,
  flatTolerance,
  hangingGap,
  laidGap,
  leastPart,
  leastShown,
  openings,
  point,
  precision,
  put,
  reaches,
  seamGap,
  sunkShare,
  squared,
  topology,
  normal,
  dot,
  det,
  touchTolerance,
  validateShell,
} from "./shell.js";

// Points closer than epsilon lie on a plane, and shares closer than it are the
// same.
const epsilon = 1e-7;

// The volume two solids share is measured along this many vertical lines a
// side: within a few hundredths, enough to warn but not to remove a piece.
const columns = 24;

// The place of a cell in an index: a number is found much sooner than a text.
const at = (x, z) => x * 2 ** 17 + z;

// The air inside the world is never a solid host: the sky comes out as a
// solid seen from inside, and only what lies beyond it is solid.
export function solids(P, F, D = [], cover = [], world = []) {
  const { parent, root, walks, rims, joined, leaning, broken, tangled } =
    topology(P, F);
  const open = new Set(rims.keys());

  // With Y up, the right-hand normal of a one-sided face points into its
  // solid, and the volume of a solid comes out negative. A solid seen from
  // inside, as the sky, comes out positive: it holds the world, and is no
  // host.
  const corners = F.map((f) => f.slice(0, 3).map((i) => P[i]));
  const volume = new Map();
  corners.forEach((t, i) =>
    volume.set(root(i), (volume.get(root(i)) ?? 0) + det(...t)),
  );
  const supported = new Set();

  // Beyond a closed shell lies a solid too, with no faces of its own:
  // its surface is the shell, whose normals already point out of the world.
  const exterior = -2,
    sealed = world.length > 0 && closedShell(world);
  const host = (s) =>
    (s === exterior && sealed) ||
    supported.has(s) ||
    (volume.get(s) < 0 && !open.has(s) && !broken.has(s));

  const normals = corners.map(normal);

  // Index only certified material. Temporary caps participate in parity
  // and boundary tests but never become exported faces.
  // Triangles are binned by cells of 2 m seen from above, and there by solid.
  const cell = (x, z) => at(Math.floor(x / 2), Math.floor(z / 2));
  const cells = new Map();
  const bounds = new Map();

  function indexFace(t, i) {
    const s = root(i);
    if (!host(s)) return;
    if (!bounds.has(s)) bounds.set(s, { lo: [...t[0]], hi: [...t[0]] });
    const { lo, hi } = bounds.get(s),
      box = extent(t);
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], box.lo[k]);
      hi[k] = Math.max(hi[k], box.hi[k]);
    }
    for (const key of footprint(box)) {
      if (!cells.has(key)) cells.set(key, new Map());
      put(cells.get(key), s, i);
    }
  }
  corners.forEach(indexFace);

  // Any enclosing box must include the cell of the first vertex. Index
  // whole host footprints, including empty cells between their walls.
  const hosts = new Map();

  function* footprint({ lo, hi }) {
    for (let x = Math.floor(lo[0] / 2); x <= Math.floor(hi[0] / 2); x++)
      for (let z = Math.floor(lo[2] / 2); z <= Math.floor(hi[2] / 2); z++)
        yield at(x, z);
  }

  function indexBounds(index, s, box) {
    for (const key of footprint(box)) put(index, key, s);
  }

  function above([x, y, z], [a, b, c]) {
    // A ray going up never meets a triangle that lies all below it.
    if (a[1] <= y && b[1] <= y && c[1] <= y) return false;
    const d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
    if (Math.abs(d) < 1e-12) return false;
    const u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / d,
      v = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / d;

    // A ray on a shared diagonal counts exactly one incident triangle.
    const owns = (p, q) =>
      d > 0
        ? q[2] > p[2] || (q[2] === p[2] && q[0] < p[0])
        : q[2] < p[2] || (q[2] === p[2] && q[0] > p[0]);
    const accepts = (w, p, q) => w > 1e-12 || (w >= -1e-12 && owns(p, q));
    if (!accepts(u, c, a) || !accepts(v, a, b) || !accepts(1 - u - v, b, c))
      return false;
    return a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]) > y;
  }

  // The solids other than own that hold point p, or only the one asked.
  function holders(p, own, only) {
    const found = cells.get(cell(p[0], p[2])),
      held = [];

    // Its box alone rules out most solids.
    const holds = (s) => {
      const { lo, hi } = bounds.get(s);
      if (
        s === own ||
        p[1] >= hi[1] ||
        p[0] < lo[0] - epsilon ||
        p[0] > hi[0] + epsilon ||
        p[2] < lo[2] - epsilon ||
        p[2] > hi[2] + epsilon
      )
        return false;
      let odd = false;
      for (const j of found.get(s)) if (above(p, corners[j])) odd = !odd;
      return odd;
    };
    for (const s of only === undefined ? (found?.keys() ?? []) : [only])
      if (found?.has(s) && holds(s)) held.push(s);
    if (
      own !== exterior &&
      (only === undefined || only === exterior) &&
      outside(p)
    )
      held.push(exterior);
    return held;
  }

  // The one solid that hides all of face i, if any.
  function enclosure(i) {
    return container(corners[i], normals[i], solid[i]);
  }

  // A face of a solid shows only the side away from it, so it may just rest
  // on its host. Any other triangle must be hidden from both sides: an open
  // decoration laid on a wall may only need turning. Less than leastShown out
  // of the host is as good as nothing.
  function container(t, n, own) {
    if (!n) return null;
    const back = n.map((x) => -x),
      sides = host(own) ? [back] : [back, n],
      centers = sides.map((side) => centroid(push(t, side))),
      box = extent(t),
      size = area([t]);

    // Its centre tells most triangles apart before clipping them.
    const hides = (s) =>
      centers.every((p) => holders(p, own, s).length) &&
      sides.every((side) => area(uncoveredBy(t, side, own, s)) < leastShown);

    for (const s of hosts.get(cell(centers[0][0], centers[0][2])) ?? []) {
      if (s === own) continue;
      if (juts(box, bounds.get(s)) ** 2 * size >= leastShown) continue;
      if (hides(s)) return s;
    }
    return sealed && hides(exterior) ? exterior : null;
  }

  // The faces of each solid, and whether it is flat: all its faces on one
  // plane, turned the same way.
  const members = new Map();
  F.forEach((_, i) => {
    put(members, root(i), i);
  });

  // The openings of each piece still to close, or why they cannot be.
  const pending = new Map(),
    uncapped = new Map();
  for (const [s, edges] of rims) {
    if (broken.has(s)) continue;
    const loops = openings(P, edges);
    if (typeof loops === "string") {
      uncapped.set(s, loops);
      continue;
    }
    const { base } = loops[0];
    pending.set(s, {
      loops: loops.map((loop) => ({ ...loop, depth: 0 })),
      patches: loops.flatMap(({ patches }) => patches),
      lo: [...base],
      hi: [...base],
    });
  }

  // The piece lies on the inner side of every opening, and away from it,
  // within the precision openings() allows for the corners of the rim.
  corners.forEach((t, i) => {
    const item = pending.get(root(i));
    if (!item) return;
    for (const p of t) {
      for (let k = 0; k < 3; k++) {
        item.lo[k] = Math.min(p[k], item.lo[k]);
        item.hi[k] = Math.max(p[k], item.hi[k]);
      }
      for (const loop of item.loops) {
        const d = distance(p, loop.base, loop.n);
        if (d < -precision) {
          pending.delete(root(i));
          uncapped.set(root(i), "pezzo da entrambi i lati di un'apertura");
          return;
        }
        loop.depth = Math.max(loop.depth, d);
      }
    }
  });
  for (const [s, item] of pending) {
    if (item.loops.some(({ depth }) => depth <= precision)) {
      pending.delete(s);
      continue;
    }
    item.start = corners.length;
    for (const t of item.patches) {
      parent.push(s);
      corners.push(t);
      normals.push(normal(t));
    }
  }

  // The solid of every triangle, caps included, read without walking the
  // forest each time.
  const solid = Int32Array.from(parent, (_, j) => root(j));

  // Every triangle, one- and double-sided, binned by cubes of 2 m. The
  // shell, whose triangles span hundreds of metres, by cubes of 16 m.
  const worldStart = corners.length + D.length + cover.length;
  const all = [...corners, ...D, ...cover, ...world],
    boxes = all.map(extent),
    cubes = new Map(),
    worldCubes = new Map();

  function bin(index, i, size) {
    const lo = boxes[i].lo.map((v) => Math.floor(v / size)),
      hi = boxes[i].hi.map((v) => Math.floor(v / size));
    for (let x = lo[0]; x <= hi[0]; x++)
      for (let y = lo[1]; y <= hi[1]; y++)
        for (let z = lo[2]; z <= hi[2]; z++) put(index, at(at(x, y), z), i);
  }
  all.forEach((_, i) =>
    i < worldStart ? bin(cubes, i, 2) : bin(worldCubes, i, 16),
  );

  // The same cubes with the triangles of one piece, caps included, made the
  // first time it is asked for.
  const pieceCubes = new Map(),
    caps = new Map();
  for (let j = F.length; j < corners.length; j++) put(caps, solid[j], j);

  function cubesOf(s) {
    if (!pieceCubes.has(s)) {
      const index = new Map();
      for (const list of [members, caps])
        for (const j of list.get(s) ?? []) bin(index, j, 2);
      pieceCubes.set(s, index);
    }
    return pieceCubes.get(s);
  }

  // The certified shell is a solid seen from inside: its normals point
  // out of the world, and all that lies beyond it is never seen. It holds
  // a point when a ray going up crosses it an even number of times.
  const worldNormals = world.map(normal),
    worldCells = new Map();
  world.forEach((t, i) => {
    for (const key of footprint(extent(t))) put(worldCells, key, t);
  });

  function outside(p) {
    if (!sealed) return false;
    const list = worldCells.get(cell(p[0], p[2])) ?? [];
    return list.filter((t) => above(p, t)).length % 2 === 0;
  }

  // The corners and normal of a solid triangle or of a shell one.
  const surface = (j) =>
    j >= worldStart
      ? [all[j], worldNormals[j - worldStart]]
      : [corners[j], normals[j]];

  // Visit each potentially relevant surface once, even across cell
  // boundaries: the solids' triangles first, then the shell's.
  function* nearby(points, owner) {
    const room = extent(points),
      lo = room.lo.map((v) => v - epsilon),
      hi = room.hi.map((v) => v + epsilon),
      seen = new Set();

    function* search(index, size) {
      const a = lo.map((v) => Math.floor(v / size)),
        b = hi.map((v) => Math.floor(v / size));
      for (let x = a[0]; x <= b[0]; x++)
        for (let y = a[1]; y <= b[1]; y++)
          for (let z = a[2]; z <= b[2]; z++)
            for (const j of index.get(at(at(x, y), z)) ?? []) {
              if (!reaches(boxes[j], lo, hi) || seen.has(j)) continue;
              seen.add(j);
              yield j;
            }
    }
    if (owner !== exterior)
      yield* search(owner === undefined ? cubes : cubesOf(owner), 2);
    if (owner === undefined || owner === exterior)
      yield* search(worldCubes, 16);
  }

  // Split at every possible change of solid membership. Between boundary
  // planes the entire interval or convex polygon has one classification.
  function enclosed(parts, own, direction, misses, only) {
    if (!parts.length) return true;

    // Subtract only actual coplanar world triangles, never a height band.
    if (world.length && only === undefined)
      for (const j of nearby(parts.flat(), exterior)) {
        const u = all[j],
          m = normal(u);
        if (!m || (direction && dot(direction, m) < 0)) continue;
        parts = parts.flatMap((part) =>
          part.every((p) => Math.abs(distance(p, u[0], m)) < epsilon)
            ? subtract(part, u, m)
            : [part],
        );
        if (!parts.length) return true;
      }
    const facingAway = new Map();
    for (const j of nearby(parts.flat(), only)) {
      const shell = j >= worldStart,
        [u, m] = surface(j),
        owner = shell ? exterior : solid[j];
      if (
        (!shell && j >= corners.length) ||
        !m ||
        owner === own ||
        !host(owner)
      )
        continue;
      const plane = (p) => distance(p, u[0], m);
      const next = [];
      for (const part of parts) {
        const [front, back] = split(part, plane);
        if (!front.length && !back.length) {
          // A coplanar patch covers only its actual footprint.
          if (direction && dot(direction, m) < 0) {
            facingAway.set(j, owner);
            next.push(part);
          } else next.push(...subtract(part, u, m));
        } else {
          if (front.length) next.push(front);
          if (back.length) next.push(back);
        }
      }
      parts = next;
      if (!parts.length) return true;
    }
    const inside = (part) => {
      const center = centroid(part);
      return holders(center, own, only).some((s) => {
        if (only !== undefined && s !== only) return false;

        // A ray starting on a wall can count its far side. Reject that
        // host if the requested direction actually points out of it.
        for (const [j, owner] of facingAway) {
          const [u, m] = surface(j);
          if (
            owner === s &&
            Math.abs(distance(center, u[0], m)) < epsilon &&
            !subtract([center], u, m).length
          )
            return false;
        }
        return true;
      });
    };
    if (!misses) return parts.every(inside);
    for (const part of parts) if (!inside(part)) misses.push(part);
    return !misses.length;
  }

  // The parts of triangle t with no solid right in front of the given side,
  // or not the one asked. What rests on a turned wall may stray from it once
  // rounded: unless covered as it is, t is tried pushed into the wall, and
  // what sticks out by less is no part, unless t itself is that thin.
  function uncoveredBy(t, side, own, only) {
    if (enclosed([t], own, side, undefined, only)) return [];
    const misses = [];
    enclosed([push(t, side)], own, side, misses, only);
    return width(t) > touchTolerance &&
      misses.every((part) => width(part) < touchTolerance)
      ? []
      : misses;
  }

  // The parts of an opening no solid closes.
  function unclosed({ patches, n }, s) {
    const back = n.map((x) => -x);
    return patches.flatMap((t) => uncoveredBy(t, back, s));
  }

  // Wake a dependent only when a potential support actually closes.
  // Cycles without an independently certified support cannot bootstrap.
  const candidates = new Map();
  for (const [s, box] of pending) indexBounds(candidates, s, box);
  const stack = [...pending.keys()],
    waiting = new Map(),
    queued = new Set(stack);
  while (stack.length) {
    const s = stack.pop(),
      item = pending.get(s);
    queued.delete(s);
    if (!item) continue;
    if (item.loops.some((loop) => unclosed(loop, s).length)) {
      // An opening may be entirely inside a future host, away from
      // every boundary triangle. Register overlapping bounds as well.
      for (const key of footprint(item))
        for (const other of candidates.get(key) ?? []) {
          if (!pending.has(other)) continue;
          const { lo, hi } = pending.get(other);
          if (
            other === s ||
            lo.some((v, k) => v > item.hi[k] || hi[k] < item.lo[k])
          )
            continue;
          if (!waiting.has(other)) waiting.set(other, new Set());
          waiting.get(other).add(s);
        }
      continue;
    }
    pending.delete(s);
    open.delete(s);
    supported.add(s);
    for (const j of members.get(s)) indexFace(corners[j], j);
    item.patches.forEach((t, k) => indexFace(t, item.start + k));
    for (const other of waiting.get(s) ?? [])
      if (pending.has(other) && !queued.has(other)) {
        queued.add(other);
        stack.push(other);
      }
  }
  for (const [s, box] of bounds) indexBounds(hosts, s, box);

  function sunk(a, b, own) {
    return enclosed([[a, b]], own);
  }

  // Project the union of nearby supports along the normal. Only the
  // uncovered fragments survive each subtraction, never entering the TXT.
  function covered(t, n, self, own, misses, reach = laidGap) {
    let remaining = [t];
    const far = t.map((p) => p.map((v, k) => v + reach * n[k]));
    const depth = (p) => distance(p, t[0], n);
    for (const j of nearby([...t, ...far])) {
      if (
        j === self ||
        (j >= F.length && j < corners.length && !host(solid[j]))
      )
        continue;
      let patch = all[j];
      const h = patch.map(depth);
      if (Math.max(...h) < touchTolerance || Math.min(...h) > reach) continue;
      if (Math.min(...h) < touchTolerance)
        patch = split(patch, (p) => depth(p) - touchTolerance)[0];
      if (Math.max(...h) > reach)
        patch = split(patch, (p) => reach - depth(p))[0];
      if (patch.length < 3) continue;
      const m = normal(all[j]);
      if (!m) continue;
      const facing = dot(m, n);
      if (Math.abs(facing) < 1e-12) continue;
      if (facing < 0) patch = [...patch].reverse();
      remaining = remaining.flatMap((part) => subtract(part, patch, n));
      if (!remaining.length) return true;
    }

    // A sliver left along an edge shared with the support is rounding.
    if (width(t) > touchTolerance && negligible(remaining)) return true;
    return enclosed(remaining, own, n, misses);
  }

  // Whether nothing is seen of face i from the side of n: a surface right
  // there, or a solid it is sunk into.
  const shut = (i, n) => covered(corners[i], n, i, solid[i]);

  // The same for a polygon t on face i, or on no solid face at all, as a
  // double-sided one.
  const blind = (t, n, i) =>
    i === undefined ? covered(t, n, -1, -1) : covered(t, n, i, solid[i]);

  // The model in blocks of triangles drawn one after the other, which mostly
  // stand close together, each with the box round it.
  const blocks = [];
  for (let i = 0; i < corners.length + D.length; i += 32) {
    const list = all.slice(i, Math.min(i + 32, corners.length + D.length));
    blocks.push({ list, ...extent(list.flat()) });
  }

  // The nearest surface of the model behind triangle t, on the side of n,
  // anywhere over it and however far: from d to end metres. Neither the
  // background nor the shell counts.
  function backing(t, n) {
    const c = centroid(t);

    // What lies behind t is above its plane and above the three planes
    // through its sides, turned inwards.
    const planes = [[n, dot(n, t[0]) + flatTolerance]];
    t.forEach((a, i) => {
      const b = t[(i + 1) % 3],
        side = normal([a, b, a.map((v, k) => v + n[k])]),
        m = distance(c, a, side) < 0 ? side.map((v) => -v) : side;
      planes.push([m, dot(m, a) + flatTolerance]);
    });
    let near = null;
    for (const { list, lo, hi } of blocks) {
      const outside = planes.some(
        ([m, h]) =>
          m.reduce((s, v, k) => s + v * (v > 0 ? hi[k] : lo[k]), 0) < h,
      );
      if (outside) continue;
      for (const u of list) {
        let part = u;
        for (const [m, h] of planes)
          if (part.length) part = split(part, (p) => dot(p, m) - h)[0];
        if (!part.length) continue;
        const far = part.map((p) => distance(p, t[0], n)),
          d = Math.min(...far);
        if (!near || d < near.d) near = { d, end: Math.max(...far), u };
      }
    }
    return near;
  }

  // The surface that triangle t hangs off, on the side of n, where it is
  // farthest from it: looked for, up to reach, behind its centre and just
  // inside its corners. whole tells whether there is one behind each of them.
  function farthest(t, n, reach = hangingGap) {
    const c = centroid(t),
      from = [c, ...t.map((p) => p.map((v, k) => v + 0.01 * (c[k] - v)))];
    let far = { d: 0 },
      whole = true;
    for (const p of from) {
      let near = { d: Infinity };
      const end = p.map((v, k) => v + reach * n[k]);
      for (const j of nearby([p, end])) {
        const d = along(p, n, all[j]);
        if (d > touchTolerance && d <= reach && d < near.d)
          near = { d, u: all[j] };
      }
      if (!near.u) whole = false;
      else if (near.d > far.d) far = near;
    }
    return { ...far, whole };
  }

  // A face is laid when it is shut behind. With Y up, the right-hand
  // normal points behind a one-sided face.
  const behind = (i) => !normals[i] || shut(i, normals[i]);

  function flat(s) {
    const list = members.get(s).filter((i) => normals[i]);
    if (!list.length) return false;
    const n = normals[list[0]],
      a = corners[list[0]][0];
    return list.every(
      (i) =>
        dot(n, normals[i]) > 0.9999 &&
        corners[i].every((p) => Math.abs(distance(p, a, n)) < flatTolerance),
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
  // whether it is closed and, for a flat piece, the side nothing of it is
  // seen from, if any.
  function pieces(skip = new Set(), promoted = []) {
    // Keep the original spatial index even when save promotes a flat piece.
    const triangles = promoted.length
      ? D.concat(promoted.map((i) => corners[i]))
      : D;
    const self = (i) =>
      i < D.length ? corners.length + i : promoted[i - D.length];
    const parent = triangles.map((_, i) => i),
      top = (i) => (parent[i] === i ? i : (parent[i] = top(parent[i]))),
      walked = new Map();
    triangles.forEach((t, i) => {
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
    triangles.forEach((_, i) => {
      if (skip.has(i)) return;
      put(groups, top(i), i);
    });
    return [...groups].map(([g, list]) => {
      const n0 = list.map((i) => normal(triangles[i])).find(Boolean),
        a = triangles[list[0]][0],
        flat =
          n0 &&
          list.every((i) => {
            const n = normal(triangles[i]);
            return (
              !n ||
              (Math.abs(dot(n, n0)) > 0.9999 &&
                triangles[i].every(
                  (p) => Math.abs(distance(p, a, n0)) < flatTolerance,
                ))
            );
          });
      let support = null,
        near;
      if (flat)
        for (const direction of [n0, n0.map((x) => -x)]) {
          const misses = [];
          for (const i of list)
            covered(triangles[i], direction, self(i), -1, misses);
          if (!misses.length) {
            support = direction;
            near = undefined;
            break;
          }
          near ??= coverage(
            list.map((i) => triangles[i]),
            misses,
            "del pezzo",
          );
        }

      // Not laid, but with something behind all of it a little farther: the
      // side where it is.
      const hanging =
        flat &&
        !support &&
        [n0, n0.map((x) => -x)].find((direction) =>
          list.every((i) =>
            covered(
              triangles[i],
              direction,
              self(i),
              -1,
              undefined,
              hangingGap,
            ),
          ),
        );
      return {
        list,
        closed: !open.has(g),
        hanging,
        shut: support,
        near,
      };
    });
  }

  // A free rim can miss a closed lid even when both pieces pass their
  // individual checks. Require a complete matching loop on one solid.
  function checkSeams(twoSided, gone, reportPiece) {
    const delta = (a, b) => a.map((v, k) => v - b[k]);
    const length = (a, b) => Math.hypot(...delta(a, b));

    // A separate coplanar trim can already bridge the seam.
    function exposed(quad, face, n) {
      let strip = [quad];
      for (const k of nearby(quad)) {
        if (
          k === face ||
          (k >= F.length && k < corners.length) ||
          (k < F.length && gone.has(F[k]))
        )
          continue;
        const patch = all[k];
        if (!patch.every((p) => Math.abs(distance(p, quad[0], n)) <= epsilon))
          continue;
        const facing = normal(patch);
        if (!facing) continue;
        const cut = dot(facing, n) > 0 ? patch : patch.toReversed();
        strip = strip.flatMap((part) => subtract(part, cut, n));
        if (!strip.length) return false;
      }
      return !negligible(strip);
    }

    function match(a, b, n, owner) {
      // Allow for the longer diagonal at corners.
      const radius = Math.min(2 * seamGap, length(a, b) * 0.05);
      const box = [a.map((v) => v - radius), a.map((v) => v + radius)];
      for (const j of nearby(box)) {
        if (
          j >= F.length ||
          gone.has(F[j]) ||
          !host(solid[j]) ||
          solid[j] === owner
        )
          continue;
        const t = corners[j],
          m = normals[j];
        if (
          !m ||
          Math.abs(dot(n, m)) < 1 - 1e-8 ||
          Math.abs(distance(a, t[0], m)) > epsilon
        )
          continue;
        for (let i = 0; i < 3; i++) {
          const u = t[i];
          if (length(a, u) > radius) continue;
          for (const step of [1, 2]) {
            const v = t[(i + step) % 3],
              w = t[(i + 3 - step) % 3];
            if (length(b, v) > radius) continue;
            const edge = delta(v, u),
              inside = delta(w, u);
            const projection = dot(inside, edge) / dot(edge, edge);
            const offset = inside.map((x, k) => x - edge[k] * projection);
            const scale = Math.hypot(...offset);
            const gap = (p) => -dot(delta(p, u), offset) / scale;
            const d = gap(a),
              e = gap(b);
            if (
              Math.min(d, e) <= epsilon ||
              Math.max(d, e) > seamGap ||
              Math.abs(d - e) > 0.002
            )
              continue;
            if (!exposed([a, b, v, u], j, m)) continue;
            return { s: solid[j], u, v, width: Math.max(d, e) };
          }
        }
      }
    }

    function check(edges, owner) {
      const next = new Map(edges);
      if (next.size !== edges.length) return;
      while (next.size) {
        const start = next.keys().next().value,
          loop = [];
        let i = start;
        while (next.has(i)) {
          const j = next.get(i);
          next.delete(i);
          loop.push([i, j]);
          i = j;
        }
        if (i !== start || loop.length < 3) continue;
        const n = normal(loop.slice(0, 3).map(([a]) => P[a]));
        if (
          !n ||
          loop.some(([a]) => Math.abs(distance(P[a], P[start], n)) > epsilon)
        )
          continue;
        const matches = [];
        for (const [a, b] of loop) {
          const hit = match(P[a], P[b], n, owner);
          if (
            !hit ||
            (matches.length &&
              (hit.s !== matches[0].s || hit.u !== matches.at(-1).v))
          )
            break;
          matches.push(hit);
        }
        if (
          matches.length === loop.length &&
          matches.at(-1).v === matches[0].u
        ) {
          const width = Math.max(...matches.map((hit) => hit.width));
          reportPiece(
            "fessure",
            [[P[start], P[loop[0][1]], matches[0].u]],
            "larghezza massima " +
              width.toFixed(decimals) +
              " m · " +
              loop.length +
              " lati",
          );
        }
      }
    }
    for (const [s, edges] of rims) if (!host(s) && !flat(s)) check(edges, s);
    const sheets = twoSided.filter((f) => !gone.has(f) && f[6] === 2);
    const sheetTopology = topology(P, sheets);
    for (const edges of sheetTopology.rims.values()) check(edges, -1);
  }

  // Pieces with an open edge reported by checkEdges.
  const unsupported = new Set();

  // The solids with at least sunkShare of their volume inside another one, or
  // inside several together, the deepest first: which, how much, and how much
  // in each. Of two that cross, the smaller has the larger share inside and
  // speaks for both. apart tells the pairs worth telling.
  function crossings(apart) {
    const sunken = (share) => share >= sunkShare - epsilon,
      sizes = new Map(),
      around = new Map(),
      flats = new Map(),
      found = [];

    // Many pieces meet the same few large ones.
    function full(s) {
      if (!flats.has(s)) flats.set(s, flat(s));
      return !flats.get(s);
    }
    corners.forEach((t, j) => {
      const s = solid[j];
      if (bounds.has(s)) sizes.set(s, (sizes.get(s) ?? 0) - det(...t) / 6);
    });
    for (const list of hosts.values())
      for (const a of list)
        for (const b of list) {
          if (a >= b) continue;
          const [s, by] = sizes.get(a) <= sizes.get(b) ? [a, b] : [b, a];
          if (!around.has(s)) around.set(s, new Set());
          around.get(s).add(by);
        }
    for (const [s, others] of around) {
      const size = sizes.get(s),
        box = bounds.get(s),
        measured = (list, room, lines = columns) =>
          shared(s, list, room, lines).map((v) => v / size),
        near = [];

      // The boxes alone rule out most pairs.
      for (const by of others) {
        const { lo, hi } = bounds.get(by),
          from = box.lo.map((v, k) => Math.max(v, lo[k])),
          to = box.hi.map((v, k) => Math.max(from[k], Math.min(v, hi[k]))),
          most = to.reduce((v, n, k) => v * (n - from[k]), 1 / size);
        if (most) near.push({ by, most, room: { lo: from, hi: to } });
      }
      if (!sunken(near.reduce((sum, { most }) => sum + most, 0)) || !full(s))
        continue;

      // Most of the others stop at a glance, with fewer lines.
      const glimpsed = (list, room) =>
        measured(list, room, columns / 3)[0] >= sunkShare / 2;
      let parts = near
          .filter(
            ({ by, most, room }) =>
              sunken(most) && full(by) && glimpsed([by], room),
          )
          .map(({ by, room }) => ({ by, share: measured([by], room)[0] }))
          .filter(({ by, share }) => sunken(share) && apart(s, by)),
        share = Math.max(...parts.map((part) => part.share));
      if (parts.length > 1)
        share = Math.max(
          share,
          measured(
            parts.map(({ by }) => by),
            box,
          )[0],
        );

      // Not deep enough in any, it may be in several together. To tell the
      // pieces apart takes longer than a glance.
      if (!parts.length) {
        let list = near.map(({ by }) => by).filter(full);
        if (list.length < 2 || !glimpsed(list, box)) continue;
        list = list.filter((by) => apart(s, by));
        if (list.length < 2) continue;
        const [all, ...each] = measured(list, box);
        if (!sunken(all)) continue;
        share = all;
        parts = list
          .map((by, i) => ({ by, share: each[i] }))
          .filter((part) => part.share >= leastPart);
      }
      parts.sort((a, b) => b.share - a.share);
      found.push({ s, share, parts });
    }
    return found.sort((a, b) => b.share - a.share);
  }

  // The volume of solid s inside the others within a box, by the lengths of
  // vertical lines, so many a side: in all of them, where they overlap counted
  // once, and then in each. The lines stand off the middle of their squares,
  // where the edges of regular shapes often lie, and off both diagonals of the
  // box, where its faces are split: the two shares must not add up to one.
  function shared(s, others, { lo, hi }, lines) {
    const faces = new Map([s, ...others].map((v) => [v, new Set()]));
    for (const key of footprint({ lo, hi }))
      for (const [v, list] of faces)
        for (const j of cells.get(key)?.get(v) ?? []) list.add(j);
    const [dx, dz] = [0, 2].map((k) => (hi[k] - lo[k]) / lines),
      [x, z] = [lo[0] + 0.5013 * dx, lo[2] + 0.4969 * dz],
      [own, ...rest] = [...faces.values()].map((list) => {
        const found = new Map();
        for (const j of list) crossed(corners[j], x, z, dx, dz, lines, found);
        for (const heights of found.values()) heights.sort((a, b) => a - b);
        return found;
      }),
      sums = [0, ...others.map(() => 0)];
    for (const [key, u] of own)
      for (let n = 1; n < u.length; n += 2) {
        const spans = [];
        rest.forEach((found, i) => {
          const v = found.get(key) ?? [];
          for (let m = 1; m < v.length; m += 2) {
            const from = Math.max(u[n - 1], v[m - 1]),
              to = Math.min(u[n], v[m]);
            if (to <= from) continue;
            sums[i + 1] += to - from;
            spans.push([from, to]);
          }
        });
        let end = -Infinity;
        for (const [from, to] of spans.sort((a, b) => a[0] - b[0])) {
          sums[0] += Math.max(0, to - Math.max(from, end));
          end = Math.max(end, to);
        }
      }
    return sums.map((v) => v * dx * dz);
  }

  // Only measure retained geometry. Residual fragments never enter the model.
  // Returns the almost buried triangles of the solids, with the solid of each
  // and the one that holds it: they are told together, a pair at a time.
  function checkNear(gone, twoSided, reportPiece) {
    const buried = [];
    checkSeams(twoSided, gone, reportPiece);

    // A piece with openings that no certified solid closes is no solid: it
    // hides nothing it holds. Its edges rest on other pieces, so no open
    // edge tells; a piece with open edges is reported by those already.
    for (const s of rims.keys())
      if (
        !host(s) &&
        !broken.has(s) &&
        !flat(s) &&
        members.has(s) &&
        !unsupported.has(s)
      )
        reportPiece(
          "pezzi non chiusi",
          [corners[members.get(s)[0]]],
          [counted(members.get(s).length), uncapped.get(s)]
            .filter(Boolean)
            .join(" · "),
          closers(s),
        );

    // Rims overlapping along one line, neither side by side nor joined,
    // leave the piece out of the solids: say so rather than drop it. A
    // flat piece is no solid anyway.
    for (const [s, p] of tangled)
      if (members.has(s) && !flat(s))
        reportPiece(
          "pezzi non chiusi",
          [corners[members.get(s)[0]]],
          members.get(s).length +
            " triangoli · bordi sovrapposti lungo una retta attorno a " +
            point(p),
        );

    // The pieces where the openings of s end: faces its rims lie on, and
    // other unclosed pieces holding an opening, the other side of a cycle.
    // Each is named once, by its face nearest to the openings.
    function closers(s) {
      const found = new Map();
      const meet = (o, d, t) => {
        if (o !== s && !(found.get(o)?.d <= d)) found.set(o, { d, t });
      };
      for (const [a, b] of rims.get(s)) {
        const middle = P[a].map((v, k) => (v + P[b][k]) / 2);
        for (const j of nearby([middle]))
          if (j < F.length && toTriangle(middle, corners[j]) < touchTolerance)
            meet(solid[j], 0, corners[j]);
      }
      for (const t of pending.get(s)?.patches ?? []) {
        const center = centroid(t);
        for (const o of candidates.get(cell(center[0], center[2])) ?? []) {
          const other = pending.get(o);
          if (o === s || !other) continue;
          const faces = members
            .get(o)
            .map((i) => corners[i])
            .concat(other.patches);
          if (faces.filter((u) => above(center, u)).length % 2 === 0) continue;
          for (const i of members.get(o))
            meet(o, toTriangle(center, corners[i]), corners[i]);
        }
      }
      return found.size ? [...found.values()].map(({ t }) => t) : undefined;
    }

    for (const [s, { loops, patches }] of pending) {
      const misses = loops.flatMap((loop) => unclosed(loop, s));
      const note = coverage(patches, misses, "dell'apertura");
      if (note) reportPiece("quasi chiusi", [misses[0]], note);
    }

    // The face of solid s nearest to the uncovered part: a solid can join
    // several drawn pieces, and its first face may lie far away.
    function nearest(s, misses) {
      const spot = uncovered(misses);
      let best,
        distance = Infinity;
      for (const i of members.get(s)) {
        const d = toTriangle(spot, corners[i]);
        if (d < distance) [best, distance] = [corners[i], d];
      }
      return best;
    }

    function check(t, own) {
      // If the centroid is outside the box, at least 4/9 of the area is outside.
      const center = centroid(t);
      for (const s of hosts.get(cell(center[0], center[2])) ?? []) {
        if (s === own) continue;
        const { lo, hi } = bounds.get(s);
        if (center.some((v, k) => v <= lo[k] || v >= hi[k])) continue;
        const misses = [];
        enclosed([t], own, undefined, misses, s);
        const note = coverage([t], misses, "del triangolo");
        if (note) {
          const by = nearest(s, misses);
          if (bounds.has(own) && !flat(own))
            buried.push({
              s: own,
              by: s,
              t,
              note,
              face: by,
              left: area(misses),
            });
          else reportPiece("quasi sepolti", [t], note, by);
          return;
        }
      }
      if (!sealed || !outside(center)) return;
      const misses = [];
      enclosed([t], own, undefined, misses, exterior);
      const note = coverage([t], misses, "del triangolo");
      if (note)
        reportPiece("quasi sepolti", [t], note, "oltre l'involucro del mondo");
    }
    F.forEach((f, i) => {
      if (!gone.has(f) && normals[i]) check(corners[i], solid[i]);
    });
    twoSided.forEach((f, i) => {
      if (!gone.has(f)) check(D[i], -1);
    });
    return buried.sort((a, b) => b.left - a.left);
  }

  // Reuse the original edge walks and intact hosts. An edge exposed by
  // removing an enclosed neighbour already has a known support.
  function checkEdges(
    gone,
    attached,
    { report, reportPiece },
    reoriented = new Set(),
  ) {
    const extra = new Map();
    for (const f of attached) {
      for (let k = 0; k < 3; k++) {
        const a = f[k],
          b = f[(k + 1) % 3];
        const key = a < b ? a + " " + b : b + " " + a;
        put(extra, key, f);
      }
    }

    // Whether the free edge a–b of face i is closed: by its own solid, by
    // one it is sunk into or rests on, or by the support of a flat piece.
    // turned() already verified the support using the corrected direction:
    // keep the original normals for containment tests.
    function closed(i, a, b) {
      const s = solid[i];
      if (host(s) || sunk(P[a], P[b], s)) return true;
      if (!supports.has(s)) supports.set(s, reoriented.has(s) || laid(s));
      if (!supports.get(s)) unsupported.add(s);
      return supports.get(s);
    }

    function check(key, list, added = []) {
      const kept = list.filter((i) => !gone.has(F[i]) && F[i][6] !== 2);
      const count = kept.length + added.length;
      if (!count) return;
      const [a, b] = key.split(" ").map(Number);

      // Solids touching along an edge are no error, nor is a piece leaning
      // there, as long as something closes it.
      const lone = added.length ? undefined : leaning.get(key);
      if (lone) {
        const held = (i) =>
          gone.has(F[i]) || joined.has(key + " " + i) || closed(i, a, b);
        if (lone.every(held)) return;
      } else if (count === 1) {
        if (added.length || list.some((i) => gone.has(F[i]))) return;
        if (!joined.has(key) && !closed(kept[0], a, b))
          report("aperti", P[a], P[b]);
        return;
      }
      const faces = lone ? list.length : count;
      if (faces > 2) {
        reportPiece(
          "condivisi",
          [[P[a], P[b]]],
          faces + " triangoli sullo spigolo",
          kept
            .map((i) => corners[i])
            .concat(added.map((f) => f.slice(0, 3).map((i) => P[i]))),
        );
        return;
      }
      const [f, g] = kept.map((i) => F[i]).concat(added);
      const forward = (t) => t[(t.indexOf(a) + 1) % 3] === b;
      if (lone || forward(f) === forward(g)) report("invertiti", P[a], P[b]);
    }
    const supports = new Map();
    for (const [key, list] of walks) check(key, list, extra.get(key));
    for (const [key, added] of extra)
      if (!walks.has(key)) check(key, [], added);
  }

  return {
    crossings,
    checkEdges,
    checkNear,
    normals,
    blind,
    pieces,
    farthest,
    backing,
    enclosure,
    container,
    outside,
    sunk,
    root,
    members,
    loose,
    laid,
    turned,
  };
}

// How far triangle u is from point p in the direction of n, below zero on
// the other side, or NaN when it is not met.
export function along(p, n, u) {
  const m = normal(u),
    slope = m && dot(m, n);
  if (!slope) return NaN;
  const d = -distance(p, u[0], m) / slope,
    hit = p.map((v, k) => v + d * n[k]);
  return toTriangle(hit, u) < epsilon ? d : NaN;
}

// The certified shell comes back as triangles, closed round the eye.
export function validateWorld(P, F, eye) {
  const trimmed = trimShell(P, F, eye);
  if (trimmed) return trimmed;
  validateShell(P, F, eye);
  return F.map((f) => f.slice(0, 3).map((j) => P[j]));
}

// Planar surfaces, as the ground and a flat ceiling, can extend beyond the
// walls. Clip only the analysis copy and prove coverage of each entire
// opening before accepting its cap. Null when the shell is not of this kind.
function trimShell(P, F, eye) {
  const mesh = topology(P, F);
  if (mesh.broken.size || F.some((f) => f[6] === 2)) return null;
  const pieces = new Map(),
    sheets = [];
  let walls = [];
  F.forEach((f, i) => {
    const s = mesh.root(i);
    put(
      pieces,
      s,
      f.slice(0, 3).map((j) => P[j]),
    );
  });

  // Whether triangles lie on the plane through a, on the side of its normal.
  const flat = (triangles, a, n) =>
    triangles.every(
      (t) =>
        t.every((p) => Math.abs(distance(p, a, n)) <= epsilon) &&
        normal(t) &&
        dot(normal(t), n) >= 1 - epsilon,
    );
  for (const triangles of pieces.values()) {
    const a = triangles[0][0],
      n = normal(triangles[0]);
    if (n && distance(eye, a, n) < 0 && flat(triangles, a, n))
      sheets.push({ triangles, a, n });
    else walls.push(...triangles);
  }
  if (!sheets.length) return null;
  for (const { a, n } of sheets)
    walls = walls.flatMap((t) => {
      const part = split(t, (p) => distance(p, a, n))[1];
      return part.slice(2).map((p, j) => [part[0], part[j + 1], p]);
    });
  const points = [],
    ids = new Map();

  function index(p) {
    const key = p.map((v) => Math.round(v * 1e8)).join();
    if (!ids.has(key)) {
      ids.set(key, points.length);
      points.push(p);
    }
    return ids.get(key);
  }
  const faces = walls.map((t) => t.map(index)),
    { rims, broken } = topology(points, faces);
  if (broken.size || rims.size !== 1) return null;
  const [edges] = rims.values(),
    closed = [...faces];
  let left = edges.length;
  for (const { triangles, a, n } of sheets) {
    const rim = edges.filter((edge) =>
        edge.every((i) => Math.abs(distance(points[i], a, n)) <= epsilon),
      ),
      patch = cap(points, rim);
    if (!patch || !flat(patch, a, n)) return null;
    let rest = patch;
    for (const t of triangles)
      rest = rest.flatMap((part) => subtract(part, t, n));
    if (rest.length) return null;
    closed.push(...patch.map((t) => t.map(index)));
    left -= rim.length;
  }
  if (left) return null;
  validateShell(points, closed, eye);
  return closed.map((f) => f.map((j) => points[j]));
}

// Coplanar triangles end up in one BSP node and are drawn in file order.
// A triangle whose visible side is covered by later ones is never seen:
// those come back as hidden. Partial overlaps of different colours, not
// both in the background, show what the order decides.
export function overlaps(triangles, twoSided, colors, backdrop) {
  const planes = new Map();
  triangles.forEach((t, i) => {
    const n = normal(t);
    if (!n) return;
    const k = n.findIndex((v) => Math.abs(v) > 1e-9),
      m = n[k] < 0 ? n.map((v) => -v) : n,
      d = dot(m, t[0]);
    const key =
      m.map((v) => Math.round(v * 1e3)).join(" ") + "|" + Math.round(d * 1e3);
    put(planes, key, { i, n, ...extent(t) });
  });

  // The part of a that b covers, seen from the side a faces.
  const patch = (a, b) =>
    dot(a.n, b.n) > 0 ? triangles[b.i] : triangles[b.i].toReversed();
  const pairs = [];
  for (const list of planes.values()) {
    list.sort((a, b) => a.lo[0] - b.lo[0]);
    for (let x = 0; x < list.length; x++)
      for (
        let y = x + 1;
        y < list.length && list[y].lo[0] <= list[x].hi[0] + touchTolerance;
        y++
      ) {
        const [a, b] = [list[x], list[y]].sort((u, v) => u.i - v.i);
        if (
          a.lo.some(
            (v, k) =>
              v > b.hi[k] + touchTolerance ||
              b.lo[k] > a.hi[k] + touchTolerance,
          )
        )
          continue;
        const gap = Math.max(
          ...triangles[b.i].map((p) =>
            Math.abs(distance(p, triangles[a.i][0], a.n)),
          ),
        );
        if (gap <= touchTolerance)
          pairs.push({
            a,
            b,
            exact: sameNode(triangles[a.i], triangles[b.i]),
          });
      }
  }

  // Only triangles in one BSP node keep the file order. A later one-sided
  // triangle hides only the side it faces.
  const covers = new Map();
  for (const { a, b, exact } of pairs)
    if (exact && (twoSided[b.i] || (!twoSided[a.i] && dot(a.n, b.n) > 0))) {
      put(covers, a, b);
    }

  // Each hidden triangle with the first one covering it.
  const hidden = new Map();
  for (const [a, list] of covers) {
    let rest = [triangles[a.i]];
    for (const b of list) {
      rest = rest.flatMap((part) => subtract(part, patch(a, b), a.n));
      if (!rest.length) break;
    }
    if (negligible(rest)) hidden.set(a.i, list[0].i);
  }
  const partial = [];
  for (const { a, b } of pairs) {
    if (hidden.has(a.i) || hidden.has(b.i)) continue;
    if (colors[a.i] === colors[b.i] || (backdrop[a.i] && backdrop[b.i]))
      continue;
    if (dot(a.n, b.n) < 0 && !twoSided[a.i] && !twoSided[b.i]) continue;
    const t = triangles[a.i],
      overlap = area([t]) - area(subtract(t, patch(a, b), a.n));
    if (overlap > 1e-6)
      partial.push({
        i: a.i,
        j: b.i,
        overlap,
        region: common(t, patch(a, b), a.n),
      });
  }
  return { hidden, partial };
}

// The unit normal of edge k of triangle u, in its plane of normal n,
// pointing inside u; none for a degenerate edge.
function inward(u, k, n) {
  const a = u[k],
    edge = u[(k + 1) % 3].map((v, i) => v - a[i]);
  const e = [
      n[1] * edge[2] - n[2] * edge[1],
      n[2] * edge[0] - n[0] * edge[2],
      n[0] * edge[1] - n[1] * edge[0],
    ],
    toC = u[(k + 2) % 3].map((v, i) => v - a[i]),
    length = Math.hypot(...e) * Math.sign(dot(e, toC));
  return length ? e.map((v) => v / length) : null;
}

// How far point p lies inside edge k of triangle u, along e.
const within = (p, u, k, e) =>
  dot(
    p.map((v, i) => v - u[k][i]),
    e,
  );

// The part of triangle t inside the coplanar triangle u.
function common(t, u, n) {
  let part = t;
  for (let k = 0; k < 3 && part.length > 2; k++) {
    const e = inward(u, k, n);
    if (e) [part] = split(part, (p) => within(p, u, k, e));
  }
  return part.length > 2 ? part : t;
}

// Whether triangles given by their corners close up, T-junctions included.
function closedShell(triangles) {
  const points = [],
    ids = new Map();
  const faces = triangles.map((t) =>
    t.map((p) => {
      const key = p.join(" ");
      if (!ids.has(key)) ids.set(key, points.push(p) - 1);
      return ids.get(key);
    }),
  );
  const { rims, broken } = topology(points, faces);
  return !rims.size && !broken.size;
}

// Whether the BSP puts two triangles in one node: each lies on the plane of
// the other as bsp.js measures it, through the three corners and by 1e-6.
function sameNode(t, u) {
  function on(t, u) {
    const [a, b, c] = t,
      x = b[0] - a[0],
      y = b[1] - a[1],
      z = b[2] - a[2],
      s = c[0] - a[0],
      w = c[1] - a[1],
      r = c[2] - a[2];
    const A = y * r - z * w,
      B = z * s - x * r,
      C = x * w - y * s,
      D = Math.hypot(A, B, C);
    if (D <= 1e-10) return false;
    const d = -(A * a[0] + B * a[1] + C * a[2]) / D;
    return u.every(
      (p) =>
        Math.abs((A / D) * p[0] + (B / D) * p[1] + (C / D) * p[2] + d) <= 1e-6,
    );
  }
  return on(t, u) && on(u, t);
}

// Adds to found where the vertical lines of a grid cross a triangle: lines a
// side, the first at (x, z), dx and dz apart.
function crossed([a, b, c], x, z, dx, dz, lines, found) {
  const d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
  if (Math.abs(d) < 1e-12) return;
  const range = (k, from, step) => [
    Math.max(0, Math.ceil((Math.min(a[k], b[k], c[k]) - from) / step)),
    Math.min(lines - 1, Math.floor((Math.max(a[k], b[k], c[k]) - from) / step)),
  ];
  const [i0, i1] = range(0, x, dx),
    [k0, k1] = range(2, z, dz);
  for (let i = i0; i <= i1; i++)
    for (let k = k0; k <= k1; k++) {
      const p = x + i * dx - a[0],
        q = z + k * dz - a[2],
        u = (p * (c[2] - a[2]) - (c[0] - a[0]) * q) / d,
        v = ((b[0] - a[0]) * q - p * (b[2] - a[2])) / d;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const key = i * lines + k,
        y = a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]);
      if (found.has(key)) found.get(key).push(y);
      else found.set(key, [y]);
    }
}

// A triangle moved by the touch tolerance towards one side.
function push(t, side) {
  return t.map((p) => p.map((v, k) => v + touchTolerance * side[k]));
}

// How wide a thin polygon is, as twice its area over its outline.
function width(part) {
  const outline = part.reduce(
    (sum, p, i) =>
      sum + Math.hypot(...p.map((v, k) => v - part[(i + 1) % part.length][k])),
    0,
  );
  return (2 * area([part])) / outline;
}

// Whether what is left of a face is thinner than the written coordinates, a
// tenth of a millimetre: that is rounding, not a part to be seen.
const negligible = (parts) => parts.every((part) => width(part) < precision);

// How much of its length a box comes out of another by, at most. A triangle in
// it leaves outside at least that share of its area, squared.
function juts(a, { lo, hi }) {
  let share = 0;
  for (let k = 0; k < 3; k++) {
    const out = Math.max(lo[k] - a.lo[k], a.hi[k] - hi[k]);
    if (out > touchTolerance)
      share = Math.max(share, Math.min(1, out / (a.hi[k] - a.lo[k])));
  }
  return share;
}

// A note on how much of parts, named by what, is covered, when misses
// leave little.
function coverage(parts, misses, what) {
  if (negligible(misses)) return;
  const residual = area(misses),
    fraction = residual / area(parts);
  if (fraction > almostShare + epsilon) return;
  return (
    "copertura " +
    what +
    " " +
    (100 * (1 - fraction)).toFixed(3) +
    "% · residuo " +
    squared(residual) +
    " attorno a " +
    point(uncovered(misses))
  );
}

// The centre of the largest uncovered part.
function uncovered(misses) {
  return centroid(misses.reduce((a, b) => (area([b]) > area([a]) ? b : a)));
}

// Distance from a point to a triangle, through its closest point.
export function toTriangle(p, [a, b, c]) {
  const sub = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]],
    to = (q) => Math.hypot(...sub(p, q)),
    along = (u, v, t) => u.map((x, k) => x + t * (v[k] - x));
  const ab = sub(b, a),
    ac = sub(c, a),
    ap = sub(p, a),
    d1 = dot(ab, ap),
    d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return to(a);
  const bp = sub(p, b),
    d3 = dot(ab, bp),
    d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return to(b);
  if (d1 * d4 - d3 * d2 <= 0 && d1 >= 0 && d3 <= 0)
    return to(along(a, b, d1 / (d1 - d3)));
  const cp = sub(p, c),
    d5 = dot(ab, cp),
    d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return to(c);
  if (d5 * d2 - d1 * d6 <= 0 && d2 >= 0 && d6 <= 0)
    return to(along(a, c, d2 / (d2 - d6)));
  if (d3 * d6 - d5 * d4 <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0)
    return to(along(b, c, (d4 - d3) / (d4 - d3 + (d5 - d6))));

  // Inside the triangle: the distance from its plane.
  const n = [
      ab[1] * ac[2] - ab[2] * ac[1],
      ab[2] * ac[0] - ab[0] * ac[2],
      ab[0] * ac[1] - ab[1] * ac[0],
    ],
    l = Math.hypot(...n);
  return l ? Math.abs(dot(n, ap)) / l : to(a);
}

// Clipping leaves convex polygons. Sum their areas in the original 3D plane.
function area(parts) {
  let total = 0;
  for (const points of parts) {
    const a = points[0];
    for (let i = 2; i < points.length; i++) {
      const [x, y, z] = points[i - 1].map((v, k) => v - a[k]);
      const [u, v, w] = points[i].map((value, k) => value - a[k]);
      total += Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u) / 2;
    }
  }
  return total;
}

// Clip a convex polygon or an edge against one plane. Two empty lists
// denote a coplanar input. Avoid duplicating the cut on an open segment.
function split(points, plane) {
  const d = points.map((p) => {
    const h = plane(p);
    return Math.abs(h) < epsilon ? 0 : h;
  });
  const pos = d.some((h) => h > 0),
    neg = d.some((h) => h < 0);
  if (!pos || !neg) return [pos ? points : [], neg ? points : []];
  const front = [],
    back = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i],
      j = (i + 1) % points.length;
    if (d[i] >= 0) front.push(a);
    if (d[i] <= 0) back.push(a);
    if (d[i] * d[j] < 0 && !(points.length === 2 && i === 1)) {
      const t = d[i] / (d[i] - d[j]);
      const q = a.map((v, k) => v + t * (points[j][k] - v));
      front.push(q);
      back.push(q);
    }
  }
  return [front, back];
}

// Each side of the projected patch bounds an inward half-space.
// Save the outside strip and pass only the inside on to the next side.
function subtract(part, patch, n) {
  const original = part,
    outside = [];
  for (let i = 0; i < patch.length; i++) {
    const a = patch[i],
      b = patch[(i + 1) % patch.length];
    const x = b[0] - a[0],
      y = b[1] - a[1],
      z = b[2] - a[2];
    const side = [
      n[1] * z - n[2] * y,
      n[2] * x - n[0] * z,
      n[0] * y - n[1] * x,
    ];
    const len = Math.hypot(...side);
    if (len < 1e-12) continue;
    const [inner, outer] = split(part, (p) => distance(p, a, side) / len);
    if (outer.length) outside.push(outer);
    if (!inner.length && outer.length) return [original];
    if (inner.length) part = inner;
  }
  return outside;
}
