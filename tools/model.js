// Shared primitives for the world generators. Architectural coordinates in
// metres, Y up. The TXT keeps the 2003 format, with Y down for the engine.
import { writeFileSync } from "node:fs";
import { Engine } from "../docs/src/engine.js";
import { solids } from "./solids.js";

export const tau = 2 * Math.PI;

// decimals: precision of the written coordinates.
// shadePolygon: optional color adjustment using world coordinates before triangulation.
export function createModel({ decimals = 4, shadePolygon } = {}) {
  const vertices = [],
    faces = [],
    ids = new Map(),
    // One-sided polygons by their corners, to find those that face each other.
    polygons = new Map(),
    backgroundFaces = new Set();
  let transform = (p) => p,
    culling = 0,
    isBackground = false;

  // Draw in a frame translated to (x, z) and turned by a around Y.
  function local(x, z, a, draw) {
    const prev = transform,
      c = Math.cos(a),
      s = Math.sin(a);
    transform = ([u, y, v]) => prev([x + c * u - s * v, y, z + s * u + c * v]);
    draw();
    transform = prev;
  }

  // Coincident vertices are shared, so neighbouring faces meet exactly.
  function vertex(p) {
    const q = [...p];
    if (!q.every(Number.isFinite)) throw Error("Vertice non valido: " + q);
    q[1] *= -1;
    const key = q.map((n) => +n.toFixed(decimals) || 0).join(",");
    if (!ids.has(key)) {
      ids.set(key, vertices.length);
      vertices.push(key);
    }
    return ids.get(key);
  }

  // Convex polygon, fanned from its first point. The order decides the face.
  // A triangle whose corners meet in one vertex is left out.
  function poly(color, ...points) {
    const worldPoints = points.map(transform);
    if (shadePolygon) color = shadePolygon(color, worldPoints);
    const indices = worldPoints.map(vertex),
      first = faces.length;
    for (let i = 2; i < indices.length; i++) {
      const t = [indices[0], indices[i - 1], indices[i]];
      if (new Set(t).size < 3) continue;
      faces.push([
        indices[0],
        indices[i - 1],
        indices[i],
        color >> 16,
        (color >> 8) & 255,
        color & 255,
        culling,
      ]);
    }
    if (isBackground) {
      for (let i = first; i < faces.length; i++) backgroundFaces.add(faces[i]);
    } else if (culling !== 2 && faces.length > first) {
      const key = [...indices].sort((a, b) => a - b).join(" ");
      if (!polygons.has(key)) polygons.set(key, []);
      polygons.get(key).push({ indices, faces: faces.slice(first) });
    }
  }

  // Where two solids touch face to face, the two faces lie inside: they
  // are left out, and the solids close up into one.
  function touching() {
    const drop = new Set();
    for (const list of polygons.values())
      for (let i = 0; i < list.length; i++)
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i].indices,
            b = [...list[j].indices].reverse(),
            k = b.indexOf(a[0]);
          if (
            !drop.has(list[i]) &&
            !drop.has(list[j]) &&
            a.every((v, n) => b[(k + n) % b.length] === v)
          )
            drop.add(list[i]).add(list[j]);
        }
    const gone = new Set([...drop].flatMap((p) => p.faces));
    return faces.filter((f) => !gone.has(f));
  }

  // A face inside another, closed solid is never seen: left out, and so is
  // a double-sided triangle inside one.
  // A flat piece is drawn on both sides, unless it is laid on something
  // that hides it from behind, as a window on a wall, or in front, when it
  // is turned round.
  function unseen(faces) {
    const P = vertices.map((key) => {
        const [x, y, z] = key.split(",").map(Number);
        return [x, -y, z];
      }),
      F = faces.filter((f) => f[6] !== 2 && !backgroundFaces.has(f)),
      twoSided = faces.filter((f) => f[6] === 2),
      corners = (f) => f.slice(0, 3).map((i) => P[i]),
      D = twoSided.map(corners),
      // The background is no solid, but it covers what lies against it.
      cover = faces.filter((f) => backgroundFaces.has(f)).map(corners),
      {
        root,
        hidden,
        enclosure,
        members,
        loose,
        laid,
        turned,
        normal,
        buried,
        pieces,
      } = solids(P, F, D, cover),
      seen = new Set();
    F.forEach((f, i) => {
      if (!hidden(i)) seen.add(root(i));
    });
    for (const [s, list] of members)
      if (seen.has(s) && loose(s) && !laid(s)) {
        const round = turned(s);
        for (const i of list)
          if (round) [F[i][1], F[i][2]] = [F[i][2], F[i][1]];
          else F[i][6] = 2;
      }

    // A whole solid inside others goes, and so does a face all inside one
    // closed solid, which hides the gap, as the roof the foot of a chimney;
    // only if that solid stays whole, so that it still closes the gap.
    const holder = F.map((f, i) => (seen.has(root(i)) ? enclosure(i) : null)),
      losing = new Set(holder.flatMap((s, i) => (s === null ? [] : [root(i)])));
    const gone = new Set(
      F.filter(
        (f, i) =>
          !seen.has(root(i)) || (holder[i] !== null && !losing.has(holder[i])),
      ),
    );

    // A double-sided triangle inside a solid on both sides is never seen.
    const sunk = new Set();
    twoSided.forEach((f, i) => {
      const n = normal(D[i]);
      if (n && buried(D[i], n, -1, [-1, 1])) {
        gone.add(f);
        sunk.add(i);
      }
    });

    // A flat double-sided piece never seen from one side is laid on it:
    // one-sided, its right-hand normal pointing to that side.
    for (const { list, shut } of pieces(sunk))
      if (shut)
        for (const i of list) {
          const f = twoSided[i],
            n = normal(D[i]);
          if (n && n.reduce((s, v, k) => s + v * shut[k], 0) < 0)
            [f[1], f[2]] = [f[2], f[1]];
          f[6] = 0;
        }
    return faces.filter((f) => !gone.has(f));
  }

  // Faces drawn inside are visible from both sides (flag 2): surfaces without
  // thickness made of pieces on different planes, such as banners, roofs or
  // hills. Every one-sided face belongs to a closed solid, or to a flat
  // piece, which save() leaves one-sided only when it is laid on something;
  // a flat piece drawn inside and laid on one side is made one-sided too.
  function doubleSided(draw) {
    const prev = culling;
    culling = 2;
    draw();
    culling = prev;
  }

  // Distant silhouettes and celestial details intentionally face the playable area.
  function background(draw) {
    const prev = isBackground;
    isBackground = true;
    try {
      draw();
    } finally {
      isBackground = prev;
    }
  }

  // Vertical rectangle facing -Z, centred on x.
  function panel(x, y, z, w, h, col) {
    poly(
      col,
      [x - w / 2, y, z],
      [x + w / 2, y, z],
      [x + w / 2, y + h, z],
      [x - w / 2, y + h, z],
    );
  }

  // Horizontal rectangle facing up, centred on (x, z).
  function paving(x, z, w, d, y, col) {
    poly(
      col,
      [x - w / 2, y, z - d / 2],
      [x + w / 2, y, z - d / 2],
      [x + w / 2, y, z + d / 2],
      [x - w / 2, y, z + d / 2],
    );
  }

  // Closed box from y to y + h. openEnds leaves out the two faces across Z.
  function box(x, y, z, w, h, d, col, side, top, openEnds = false) {
    const ring = (b) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([i, j]) => [x + (i * w) / 2, b, z + (j * d) / 2]);
    const a = ring(y),
      b = ring(y + h);
    for (let i = 0; i < 4; i++) {
      if (openEnds && i % 2 === 0) continue;
      const j = (i + 1) % 4;
      poly([col, side, col, side][i], a[i], a[j], b[j], b[i]);
    }
    poly(top, ...b);
    poly(side, ...a.reverse());
  }

  // Vertical disk facing -Z.
  function disk(x, y, z, r, col, n = 16) {
    const p = (i) => [
      x + r * Math.cos((i * tau) / n),
      y + r * Math.sin((i * tau) / n),
      z,
    ];
    for (let i = 0; i < n; i++) poly(col, [x, y, z], p(i), p(i + 1));
  }

  // Recover the 2003 initial visibility flags from the engine's own projection,
  // then write the TXT. Faces flagged 2 stay double-sided.
  function save(file, zoom = 520) {
    const faces = unseen(touching());
    const header = [3, 1024, 768, zoom, 2, vertices.length, faces.length];
    const input = header.concat(
      vertices.join(",").split(",").map(Number),
      faces.flat(),
    );
    const { Poligoni } = Engine(
      input,
      { video() {}, ChangePal() {} },
      {},
    ).state();
    faces.forEach((f, i) => {
      if (f[6] !== 2 && f[0] !== Poligoni[i].Punto1) f[6] = 1;
    });
    writeFileSync(
      file,
      [header.slice(0, 5), header.slice(5), ...vertices, ...faces].join("\n") +
        "\n",
    );
    return header;
  }

  return {
    background,
    local,
    doubleSided,
    poly,
    panel,
    paving,
    box,
    disk,
    save,
  };
}
