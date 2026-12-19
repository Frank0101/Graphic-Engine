// Shared primitives for the world generators. Architectural coordinates in
// metres, Y up. The TXT keeps the 2003 format, with Y down for the engine.
import { writeFileSync } from "node:fs";
import { Engine } from "../docs/engine/engine.js";
import { diagnostics } from "./diagnostics.js";
import { worlds } from "../docs/app/worlds.js";
import { normal } from "./shell.js";
import { solids, validateWorld } from "./solids.js";

export const tau = 2 * Math.PI;

export function createWorld(id, options = {}) {
  const entry = worlds.find((w) => w.id === id);
  if (!entry) throw Error("Mondo non registrato: " + id);
  const { spawn } = entry;
  return createModel({ ...options, eye: [spawn.x, -spawn.y, spawn.z] });
}

// decimals: precision of the written coordinates.
// shadePolygon: optional color adjustment using world coordinates before triangulation.
export function createModel({ eye, decimals = 4, shadePolygon } = {}) {
  const vertices = [],
    faces = [],
    ids = new Map(),
    // One-sided polygons by their corners, to find those that face each other.
    polygons = new Map(),
    backgroundFaces = new Set(),
    boundaryFaces = new Set(),
    fanEnds = [];
  const construction = diagnostics();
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

  // Faces drawn inside are visible from both sides (flag 2): surfaces without
  // thickness made of pieces on different planes, such as banners, roofs or
  // hills. A relief supported by a wall can stay one-sided.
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

  // Only the actual enclosing surfaces participate in world validation.
  function boundary(draw) {
    const start = faces.length;
    background(draw);
    for (let j = start; j < faces.length; j++) boundaryFaces.add(faces[j]);
  }

  // Coincident vertices are shared, so neighbouring faces meet exactly.
  function vertex(p) {
    const q = [...p];
    if (q.length !== 3 || !q.every(Number.isFinite))
      throw Error("ERRORE Vertice non valido: " + q);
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
    if (points.length < 3)
      throw Error("ERRORE Poligono con meno di tre vertici");
    const worldPoints = points.map(transform);
    if (shadePolygon) color = shadePolygon(color, worldPoints);
    const indices = worldPoints.map(vertex),
      first = faces.length;
    for (let i = 2; i < indices.length; i++) {
      const t = [indices[0], indices[i - 1], indices[i]];
      if (new Set(t).size < 3) {
        construction.report(
          "triangoli con vertici ripetuti scartati",
          worldPoints[0],
          worldPoints[i - 1],
          worldPoints[i],
        );
        continue;
      }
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
    if (faces.length > first) fanEnds.push(faces.length);
    else construction.report("poligoni collassati scartati", ...worldPoints);
    if (isBackground) {
      for (let i = first; i < faces.length; i++) backgroundFaces.add(faces[i]);
    } else if (culling !== 2 && faces.length > first) {
      const key = [...indices].sort((a, b) => a - b).join(" ");
      if (!polygons.has(key)) polygons.set(key, []);
      polygons.get(key).push({ indices, faces: faces.slice(first) });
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

  // Check the model, leave out what is never seen and write the TXT.
  function save(file, zoom = 520) {
    const checks = construction.forSave();
    if (!faces.length) throw Error("ERRORE modello senza triangoli validi");
    const result = unseen(checks);
    if (!result.length) throw Error("ERRORE modello senza triangoli visibili");
    const totals = [
      "poligoni collassati scartati",
      "triangoli con vertici ripetuti scartati",
      "coincidenti",
      "interni",
      "convertiti a una faccia",
      "convertiti a due facce",
      "riorientati",
    ];
    checks.finish({
      ...Object.fromEntries(totals.map((kind) => [kind, checks.total(kind)])),
      vertici: vertices.length,
      triangoli: result.length,
    });
    return write(file, zoom, result);
  }

  // A face inside another, closed solid is never seen: left out, and so is
  // a double-sided triangle inside one.
  // A flat piece is drawn on both sides, unless it is laid on something
  // that hides it from behind, as a window on a wall, or in front, when it
  // is turned round.
  function unseen({ report, reportPiece }) {
    const P = vertices.map((key) => {
        const [x, y, z] = key.split(",").map(Number);
        return [x, -y, z];
      }),
      corners = (f) => f.slice(0, 3).map((i) => P[i]),
      remaining = touching(report, corners),
      F = remaining.filter((f) => f[6] !== 2 && !backgroundFaces.has(f)),
      twoSided = remaining.filter((f) => f[6] === 2),
      D = twoSided.map(corners),
      // The background is no solid, but it covers what lies against it.
      cover = remaining
        .filter((f) => backgroundFaces.has(f) && !boundaryFaces.has(f))
        .map(corners),
      shell = remaining.filter((f) => boundaryFaces.has(f));
    if (eye || shell.length) validateWorld(P, shell, eye ?? [0, 0, 0]);
    const {
        checkEdges,
        checkNear,
        normals,
        enclosure,
        container,
        members,
        loose,
        laid,
        turned,
        pieces,
      } = solids(P, F, D, cover, shell.map(corners)),
      gone = new Set(),
      degenerate = new Set();
    F.forEach((f, i) => {
      if (!normals[i]) degenerate.add(f);
      if (enclosure(i) !== null) gone.add(f);
    });
    const reoriented = new Set();
    for (const [s, list] of members)
      if (loose(s) && list.some((i) => !gone.has(F[i])) && !laid(s)) {
        const round = turned(s);
        if (round) reoriented.add(s);
        for (const i of list)
          if (round) {
            [F[i][1], F[i][2]] = [F[i][2], F[i][1]];
            if (!gone.has(F[i])) report("riorientati", ...corners(F[i]));
          } else F[i][6] = 2;
      }

    // A double-sided triangle inside a solid on both sides is never seen.
    const sunk = new Set();
    twoSided.forEach((f, i) => {
      const n = normal(D[i]);
      if (!n) degenerate.add(f);
      if (container(D[i], n, -1) !== null) {
        gone.add(f);
        sunk.add(i);
      }
    });

    // A flat double-sided piece never seen from one side is laid on it:
    // one-sided, its right-hand normal pointing to that side.
    const originalPieces = pieces(sunk);
    for (const { list, shut } of originalPieces)
      if (shut)
        for (const i of list) {
          const f = twoSided[i],
            n = normal(D[i]);
          if (n && n.reduce((s, v, k) => s + v * shut[k], 0) < 0)
            [f[1], f[2]] = [f[2], f[1]];
          f[6] = 0;
        }
    for (const f of gone) report("interni", ...corners(f));
    const result = remaining.filter((f) => !gone.has(f));
    const attached = result.filter(
      (f) => f[6] !== 2 && backgroundFaces.has(f) && !boundaryFaces.has(f),
    );
    const promoted = [];
    F.forEach((f, i) => {
      if (!gone.has(f) && f[6] === 2) {
        promoted.push(i);
        report("convertiti a due facce", ...corners(f));
      }
    });
    twoSided.forEach((f, i) => {
      if (f[6] !== 2) {
        sunk.add(i);
        attached.push(f);
        report("convertiti a una faccia", ...corners(f));
      }
    });
    checkEdges(gone, attached, report, reoriented);
    checkNear(gone, twoSided, reportPiece);
    for (const f of backgroundFaces) if (!normal(corners(f))) degenerate.add(f);
    checkFans(degenerate, report, corners);

    // Only promoted triangles can join previously separate pieces.
    const finalPieces = promoted.length
      ? pieces(sunk, promoted)
      : originalPieces.filter((p) => !p.shut);
    for (const { list, closed, sunk: inside, shut, near } of finalPieces) {
      const kind = closed
        ? "doppi chiusi"
        : inside
          ? "doppi dentro"
          : shut
            ? "doppi appoggiati"
            : "doppi";
      const originals = list.map((i) =>
        i < D.length ? twoSided[i] : F[promoted[i - D.length]],
      );
      const triangles = originals.map(corners);
      reportPiece(kind, triangles);
      if (near) reportPiece("quasi appoggiati", triangles, near);
    }
    return result;
  }

  // Where two solids touch face to face, the two faces lie inside: they
  // are left out, and the solids close up into one.
  function touching(report, corners) {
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
    for (const f of gone) report("coincidenti", ...corners(f));
    return faces.filter((f) => !gone.has(f));
  }

  // Collinear corners may split a boundary shared with a neighbour.
  // Distinguish a zero-area fan triangle from a whole collapsed polygon.
  function checkFans(degenerate, report, corners) {
    if (!degenerate.size) return;
    let first = 0;
    for (const end of fanEnds) {
      let count = 0;
      for (let i = first; i < end; i++) if (degenerate.has(faces[i])) count++;
      if (count) {
        const kind = count === end - first ? "degeneri" : "allineati";
        for (let i = first; i < end; i++)
          if (degenerate.has(faces[i])) report(kind, ...corners(faces[i]));
      }
      first = end;
    }
  }

  // Recover the original visibility flags only after validation succeeds.
  function write(file, zoom, faces) {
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
    local,
    doubleSided,
    background,
    boundary,
    poly,
    panel,
    paving,
    box,
    disk,
    save,
  };
}
