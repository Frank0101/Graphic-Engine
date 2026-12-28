// Shared primitives for the world generators. Architectural coordinates in
// metres, Y up. The TXT keeps the 2003 format, with Y down for the engine.
import { writeFileSync } from "node:fs";
import { Engine } from "../docs/engine/engine.js";
import { detailed, diagnostics, readCommand } from "./diagnostics.js";
import { worlds } from "../docs/app/worlds.js";
import {
  centroid,
  cross,
  decimals,
  det,
  extent,
  flatTolerance,
  hangingGap,
  laidGap,
  newell,
  normal,
  point,
  reaches,
  solidAngle,
  topology,
} from "./shell.js";
import {
  along,
  overlaps,
  solids,
  toTriangle,
  validateWorld,
} from "./solids.js";

export const tau = 2 * Math.PI;

export function createWorld(id, options = {}) {
  const entry = worlds.find((w) => w.id === id);
  if (!entry) throw Error("Mondo non registrato: " + id);

  // A report that blocks the save reads as one, not inside a stack trace.
  process.once("uncaughtException", (error) => {
    console.error(
      /^(ERRORE|AVVISO|INFO|Opzione|Limiti) /.test(error.message)
        ? error.message
        : error.stack,
    );
    process.exitCode = 1;
  });
  const { spawn } = entry,
    file = readCommand(),
    model = createModel({
      ...options,
      eye: [spawn.x, -spawn.y, spawn.z],
      txt: file,
      published: "docs/worlds/" + entry.file.replace(/\?.*/, ""),
    });

  // The file comes from the command line: without one the world is only
  // checked, and the published one is never written by mistake.
  function save(zoom) {
    model.save(file, zoom);
    console.log(
      file ? "Scritto " + file : "Solo verifica: nessun file scritto",
    );
  }
  return { ...model, save };
}

// A distance in words, in metres from one up. One just past laidGap must not
// be rounded to laidGap itself.
function measure(d) {
  if (d >= 1) return +d.toFixed(2) + " m";
  const cm = +(100 * d).toFixed(2);
  return (
    (d > laidGap && cm <= 100 * laidGap ? "poco più di " : "") + cm + " cm"
  );
}

// shadePolygon: optional color adjustment using world coordinates before triangulation.
// txt: the file being written, for the commands the reports suggest; without
// one they show the published world, which may be older than the generator.
export function createModel({ eye, shadePolygon, txt, published } = {}) {
  const vertices = [],
    faces = [],
    ids = new Map(),
    // One-sided polygons by their corners, to find those that face each other.
    polygons = new Map(),
    backgroundFaces = new Set(),
    unlitFaces = new Set(),
    boundaryFaces = new Set(),
    fanEnds = [];

  // Each face remembers where the generator drew it, and reports name those
  // lines, read once.
  const sites = new Map(),
    lines = new Map(),
    // The same for a report about a whole volume, by its triangle.
    titles = new Map();
  let drawing = null,
    located = null;
  const construction = diagnostics(undefined, undefined, locate);
  let transform = (p) => p,
    culling = 0,
    isUnlit = false,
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

  // What shines by itself, as a lamp or the sky: the light leaves its colour as
  // it is. The background is always so.
  function unlit(draw) {
    const prev = isUnlit;
    isUnlit = true;
    try {
      draw();
    } finally {
      isUnlit = prev;
    }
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

  // Where a polygon is drawn from. The stack is only taken here: writing it
  // out costs far more, and few are read.
  function callSite() {
    const limit = Error.stackTraceLimit;
    Error.stackTraceLimit = 16;
    const site = new Error();
    Error.stackTraceLimit = limit;
    return site;
  }

  // The lines of the world generator at a site, innermost first, if any.
  function linesOf(site) {
    if (!site) return null;
    if (!lines.has(site)) {
      const frames = [
        ...site.stack.matchAll(
          /at (?:([\w$.]+) \()?[^\s()]*worlds\/([\w-]+\.js):(\d+)/g,
        ),
      ];
      const written = ([, name, , line]) =>
        name && !name.startsWith("Object.") ? line + " " + name : line;
      lines.set(
        site,
        frames.length
          ? { file: frames[0][2], frames: frames.map(written) }
          : null,
      );
    }
    return lines.get(site);
  }

  // A site as the reports write it, the four innermost lines at most.
  const brief = ({ file, frames }) =>
    file + ":" + frames.slice(0, 4).join(" ← ");
  const named = (f) => {
    const found = linesOf(sites.get(f));
    return found ? brief(found) : undefined;
  };

  // The generator lines of the face with the reported points (Y up), or of
  // the polygon being drawn. An edge names one of the faces along it.
  function locate(points) {
    const site = linesOf(drawing);
    if (site) return brief(site);
    if (titles.has(points)) return titles.get(points);
    if (!located) {
      located = new Map();
      for (const f of sites.keys()) {
        const corners = f.slice(0, 3).sort((a, b) => a - b);
        located.set(corners.join(" "), f);
        for (const [a, b] of [
          [0, 1],
          [1, 2],
          [0, 2],
        ])
          if (!located.has(corners[a] + " " + corners[b]))
            located.set(corners[a] + " " + corners[b], f);
      }
    }
    const id = (p) =>
      ids.get(
        [p[0], -p[1], p[2]].map((n) => +n.toFixed(decimals) || 0).join(","),
      );
    return named(
      located.get(
        points
          .map(id)
          .sort((a, b) => a - b)
          .join(" "),
      ),
    );
  }

  // Convex polygon, fanned from its first point. The order decides the face.
  // A triangle whose corners meet in one vertex is left out.
  function poly(color, ...points) {
    if (points.length < 3)
      throw Error("ERRORE Poligono con meno di tre vertici");

    // Named first: a report made while drawing must not look among the faces,
    // still incomplete.
    drawing = callSite();

    // A corner that rounds to the vertex before it, or the last one to the
    // first, is left out: the polygon keeps its shape and its first point.
    const drawn = points.map(transform),
      ids = drawn.map(vertex),
      n = ids.length,
      kept = ids.map(
        (v, i) =>
          i === 0 || (v !== ids[i - 1] && !(i === n - 1 && v === ids[0])),
      );
    kept.forEach((k, i) => {
      if (!k)
        construction.report(
          "vertici ripetuti tolti",
          drawn[i === n - 1 && ids[i] === ids[0] ? 0 : i - 1],
          drawn[i],
        );
    });
    const worldPoints = drawn.filter((_, i) => kept[i]),
      indices = ids.filter((_, i) => kept[i]),
      first = faces.length;
    if (shadePolygon && worldPoints.length > 2)
      color = shadePolygon(color, worldPoints);
    folded(worldPoints);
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
    else construction.report("poligoni collassati scartati", ...drawn);
    for (let i = first; i < faces.length; i++) sites.set(faces[i], drawing);
    drawing = null;
    if (isUnlit)
      for (let i = first; i < faces.length; i++) unlitFaces.add(faces[i]);
    if (isBackground) {
      for (let i = first; i < faces.length; i++) backgroundFaces.add(faces[i]);
    } else if (culling !== 2 && faces.length > first) {
      const key = [...indices].sort((a, b) => a - b).join(" ");
      if (!polygons.has(key)) polygons.set(key, []);
      polygons.get(key).push({ indices, faces: faces.slice(first) });
    }
  }

  // A fan from the first point covers the polygon only when every triangle
  // turns the same way as the whole outline. A concave outline, or a fan
  // started from the wrong corner, folds triangles back over the others.
  function folded(points) {
    if (points.length < 4) return;
    const n = newell(points);
    for (let i = 2; i < points.length; i++) {
      const t = [points[0], points[i - 1], points[i]],
        m = cross(t),
        area = Math.hypot(...m) / 2;
      if (area > 1e-8 && m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0)
        construction.reportPiece(
          "ventagli ripiegati",
          [t],
          "triangolo ripiegato di " +
            Number(area.toPrecision(3)) +
            " m² · ventaglio da " +
            point(points[0]),
        );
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

  // Check the model, leave out what is never seen and write the TXT, if a file
  // is given.
  function save(file, zoom = 520) {
    const checks = construction.forSave();
    if (!faces.length) throw Error("ERRORE modello senza triangoli validi");
    const result = unseen(checks);
    if (!result.length) throw Error("ERRORE modello senza triangoli visibili");
    const totals = [
      "poligoni collassati scartati",
      "vertici ripetuti tolti",
      "triangoli con vertici ripetuti scartati",
      "coincidenti",
      "interni",
      "coperti",
      "convertiti a una faccia",
      "convertiti a due facce",
      "riorientati",
    ];
    const used = [...new Set(result.flatMap((f) => f.slice(0, 3)))].sort(
      (a, b) => a - b,
    );
    checks.finish({
      ...Object.fromEntries(totals.map((kind) => [kind, checks.total(kind)])),
      vertici: used.length,
      triangoli: result.length,
    });
    return write(file, zoom, result, used);
  }

  // What is never seen is left out: a face inside another closed solid or
  // beyond the shell of the world, a double-sided triangle with a solid on
  // both sides, a face covered by coplanar ones drawn after it.
  // A flat piece is drawn on both sides, unless it is laid on something
  // that hides it from behind, as a window on a wall, or in front, when it
  // is turned round. Closed pieces are turned to be seen from outside.
  function unseen({ report, reportPiece }) {
    const P = vertices.map((key) => {
        const [x, y, z] = key.split(",").map(Number);
        return [x, -y, z];
      }),
      corners = (f) => f.slice(0, 3).map((i) => P[i]),
      remaining = touching(reportPiece, corners),
      F = remaining.filter((f) => f[6] !== 2 && !backgroundFaces.has(f)),
      twoSided = remaining.filter((f) => f[6] === 2),
      D = twoSided.map(corners),
      // The background is no solid, but it covers what lies against it.
      scenery = remaining.filter(
        (f) => backgroundFaces.has(f) && !boundaryFaces.has(f),
      ),
      cover = scenery.map(corners),
      shell = remaining.filter((f) => boundaryFaces.has(f));
    const world =
      eye || shell.length ? validateWorld(P, shell, eye ?? [0, 0, 0]) : [];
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
        farthest,
        backing,
        blind,
        crossings,
        outside,
      } = solids(P, F, D, cover, world),
      gone = new Set(),
      degenerate = new Set();

    const ground = shell.filter((f) => !unlitFaces.has(f)).map(corners);
    checkBackground(P, scenery, ground, { backing, outside }, reportPiece);

    // The solid holding each face left inside, the world beyond the shell
    // included, named after its face nearest to it.
    const holder = new Map();
    const inside = (f) => () => {
      const s = holder.get(f);
      if (!members.has(s)) return "oltre l'involucro del mondo";
      return corners(
        closest(
          members.get(s).map((j) => F[j]),
          corners(f),
          corners,
        ),
      );
    };
    F.forEach((f, i) => {
      if (!normals[i]) degenerate.add(f);
      const s = enclosure(i);
      if (s !== null) {
        gone.add(f);
        holder.set(f, s);
      }
    });

    // A whole piece never seen: nothing of it shows, so the generator
    // draws it for nothing, or it lies where it was not meant to be.
    for (const list of members.values())
      if (list.every((i) => gone.has(F[i]) || !normals[i])) {
        const f = F[list.find((i) => normals[i]) ?? list[0]];
        reportPiece(
          "pezzi nascosti",
          [corners(f)],
          list.length + " triangoli",
          inside(f),
        );
      }
    const reoriented = new Set();
    for (const [s, list] of members)
      if (loose(s) && list.some((i) => !gone.has(F[i])) && !laid(s)) {
        const round = turned(s);
        if (round) reoriented.add(s);
        for (const i of list)
          if (round) {
            [F[i][1], F[i][2]] = [F[i][2], F[i][1]];
            if (!gone.has(F[i]))
              reportPiece(
                "riorientati",
                [corners(F[i])],
                "supporto dal lato visibile",
              );
          } else F[i][6] = 2;
      }

    // A closed piece turned inside out, as the sky, is seen only from
    // within: unless the eye is there, it is turned round. Pieces in the
    // background count too, but not the shell of the world.
    const backdrop = scenery.filter((f) => f[6] !== 2);
    for (const list of [...insideOut(P, F), ...insideOut(P, backdrop)]) {
      if (eye && Math.abs(solidAngle(list.map(corners), eye)) > 6) continue;
      for (const f of list) {
        [f[1], f[2]] = [f[2], f[1]];
        if (!gone.has(f))
          reportPiece("riorientati", [corners(f)], "solido chiuso al rovescio");
      }
    }

    // A double-sided triangle inside a solid on both sides is never seen.
    const sunk = new Set();
    twoSided.forEach((f, i) => {
      const n = normal(D[i]);
      if (!n) degenerate.add(f);
      const s = container(D[i], n, -1);
      if (s !== null) {
        gone.add(f);
        sunk.add(i);
        holder.set(f, s);
      }
    });

    // A flat double-sided piece never seen from one side is laid on it:
    // one-sided, its right-hand normal pointing to that side.
    // Why each double-sided face keeps one side only.
    const single = new Map();
    const originalPieces = pieces(sunk);
    for (const { list, shut } of originalPieces)
      if (shut)
        for (const i of list) {
          const f = twoSided[i],
            n = normal(D[i]);
          if (n && n.reduce((s, v, k) => s + v * shut[k], 0) < 0)
            [f[1], f[2]] = [f[2], f[1]];
          f[6] = 0;
          single.set(f, "appoggiato: un lato non si vede mai");
        }

    // A closed double-sided piece is a solid, never seen from inside.
    for (const { list, closed } of originalPieces)
      if (closed) {
        orient(
          P,
          list.map((i) => twoSided[i]),
        );
        for (const i of list)
          single.set(twoSided[i], "pezzo chiuso, visto solo da fuori");
      }

    // A face whose whole polygon is gone could be left out of the generator
    // without splitting the polygon.
    const kept = new Set(remaining.filter((f) => !gone.has(f)));
    let start = 0;
    const whole = new Set();
    for (const end of fanEnds) {
      const polygon = faces.slice(start, end);
      if (!polygon.some((f) => kept.has(f)))
        for (const f of polygon) whole.add(f);
      start = end;
    }
    for (const f of gone)
      reportPiece(
        "interni",
        [corners(f)],
        "",
        inside(f),
        whole.has(f) && "in poligoni interi",
      );
    const visible = remaining.filter((f) => !gone.has(f));

    // Coplanar faces are drawn in file order: one covered by later ones is
    // never seen. Where colours differ, the order decides what shows.
    const { hidden, partial } = overlaps(
      visible.map(corners),
      visible.map((f) => f[6] === 2),
      visible.map((f) => f.slice(3, 6).join()),
      visible.map((f) => backgroundFaces.has(f)),
    );

    // The same three corners drawn twice, by two polygons sharing a
    // triangle, say so.
    const same = (f, g) =>
      f.slice(0, 3).every((v) => g.slice(0, 3).includes(v));
    for (const [k, j] of hidden) {
      gone.add(visible[k]);
      reportPiece(
        "coperti",
        [corners(visible[k])],
        same(visible[k], visible[j])
          ? "lo stesso triangolo disegnato due volte"
          : "coperto da facce sullo stesso piano disegnate dopo",
        corners(visible[j]),
      );
    }

    // Coplanar faces are drawn in file order: the later one shows. As for
    // a window on a wall, a surface right in front of the visible side
    // hides the overlap from every reachable point.
    const index = new Map(F.map((f, i) => [f, i]));

    // A one-sided face shows the overlap on its visible side, against
    // its right-hand normal. A double-sided one shows it where the other
    // face looks from, or on both sides if that one is double-sided too.
    // Only the region they share needs a surface in front of it.
    const unseen = (f, g, region) => {
      const n = normal(corners(f)),
        m = normal(corners(g));
      if (!n) return false;
      const sides =
        f[6] !== 2
          ? [n.map((v) => -v)]
          : g[6] !== 2 && m
            ? [m.map((v) => -v)]
            : [n, n.map((v) => -v)];
      return sides.every((side) => blind(region, side, index.get(f)));
    };

    // Each triangle once, named after the face it shares most with. Silent
    // when every region it shares is hidden, as for a window on a wall.
    const shared = new Map();
    for (const { i, j, overlap, region } of partial) {
      const s = shared.get(i) ?? {
        faces: 0,
        area: 0,
        j,
        most: 0,
        region,
        seen: false,
      };
      s.faces++;
      s.area += overlap;
      if (overlap > s.most) [s.j, s.most, s.region] = [j, overlap, region];
      s.seen ||= !unseen(visible[i], visible[j], region);
      shared.set(i, s);
    }
    for (const [i, { faces, area, j, region, seen }] of shared)
      if (seen)
        reportPiece(
          "sovrapposti",
          [corners(visible[i])],
          "sovrapposizione " +
            area.toPrecision(3) +
            " m²" +
            (faces > 1 ? " con " + faces + " facce" : "") +
            " · attorno a " +
            point(centroid(region)) +
            " · " +
            (j > i ? "coperto dall'altro" : "copre l'altro"),
          corners(visible[j]),
        );
    const result = visible.filter((f) => !gone.has(f));
    const attached = result.filter(
      (f) => f[6] !== 2 && backgroundFaces.has(f) && !boundaryFaces.has(f),
    );
    const promoted = [];
    F.forEach((f, i) => {
      if (!gone.has(f) && f[6] === 2) promoted.push(i);
    });
    twoSided.forEach((f, i) => {
      if (gone.has(f)) sunk.add(i);
      else if (f[6] !== 2) {
        sunk.add(i);
        attached.push(f);
        reportPiece("convertiti a una faccia", [corners(f)], single.get(f));
      }
    });
    checkEdges(gone, attached, { report, reportPiece }, reoriented);
    const buried = checkNear(gone, twoSided, reportPiece);
    checkSunken(F, corners, { members, crossings, buried }, gone, reportPiece);
    for (const f of backgroundFaces) if (!normal(corners(f))) degenerate.add(f);
    checkFans(degenerate, reportPiece, corners);

    // Only promoted triangles can join previously separate pieces.
    const finalPieces = promoted.length
      ? pieces(sunk, promoted)
      : originalPieces.filter((p) => !p.shut && twoSided[p.list[0]][6] === 2);
    for (const { list, closed, hanging, near } of finalPieces) {
      const triangles = list.map((i) =>
        corners(i < D.length ? twoSided[i] : F[promoted[i - D.length]]),
      );
      if (closed) reportPiece("doppi chiusi", triangles);
      if (near) reportPiece("quasi appoggiati", triangles, near);

      // A decoration left hanging: whether to bring it closer is not for
      // save() to say. A free sheet has just to be drawn on both sides.
      if (hanging && !near) {
        let widest;
        const behind = () =>
          (widest ??= triangles
            .filter(normal)
            .map((t) => farthest(t, hanging))
            .reduce((a, b) => (b.d > a.d ? b : a)));
        reportPiece(
          "decorazioni staccate",
          [triangles[0]],
          // Laid at the points looked at, it hangs somewhere in between.
          (by) =>
            (behind().d > laidGap
              ? "a " +
                measure(behind().d) +
                " (massimo " +
                100 * laidGap +
                ") da "
              : "solo in parte entro " + 100 * laidGap + " cm da ") +
            (by ?? "ciò che ha dietro"),
          () => behind().u,
        );
      } else
        for (const i of list)
          if (i >= D.length)
            reportFree(
              reportPiece,
              corners(F[promoted[i - D.length]]),
              farthest,
            );
    }
    return result;
  }

  // A sheet free on both sides, with what stands within a metre of it, if
  // anything does: a decoration can hang too far off its wall to be taken
  // for one.
  function reportFree(reportPiece, t, farthest) {
    let found;
    const nearest = () => {
      if (found) return found;
      const n = normal(t);
      return (found = [n, n?.map((v) => -v)]
        .map((side) => (side ? farthest(t, side, 1) : {}))
        .filter(({ whole }) => whole)
        .reduce((a, b) => (b.d < a.d ? b : a), { d: Infinity }));
    };
    reportPiece(
      "convertiti a due facce",
      [t],
      (by) =>
        nearest().u
          ? "a " + measure(nearest().d) + " da " + (by ?? "un altro pezzo")
          : "niente entro 1 m",
      () => nearest().u,
    );
  }

  // The generator lines that all these faces share, outermost last: those of
  // the shape they make. A function that drew them on several of its lines is
  // named without one.
  function siteOf(list) {
    let shared;
    for (const f of list) {
      const frames = linesOf(sites.get(f))?.frames;
      if (!frames) return;
      shared ??= frames;
      const common = [];
      for (let n = 1; n <= Math.min(shared.length, frames.length); n++) {
        const [a, b] = [shared.at(-n), frames.at(-n)],
          [name, other] = [a, b].map((v) => v.replace(/^\d+ ?/, ""));
        if (a === b) common.unshift(a);
        else {
          if (name && name === other) common.unshift(name);
          break;
        }
      }
      shared = common;
    }

    // It starts from the innermost function with a name, whatever its line.
    const first = shared.findIndex((v) => /\D/.test(v));
    if (first >= 0)
      shared = [shared[first].replace(/^\d+ /, ""), ...shared.slice(first + 1)];
    return shared.length
      ? brief({ ...linesOf(sites.get(list[0])), frames: shared })
      : undefined;
  }

  // The face of the list nearest to triangle t.
  function closest(list, t, corners) {
    const c = centroid(t);
    let best = Infinity,
      by;
    for (const f of list) {
      const d = toTriangle(c, corners(f));
      if (d < best) [best, by] = [d, f];
    }
    return by;
  }

  // A piece sunk in another one still shows: whether it was meant to stand
  // there, only the generator knows. Pieces of the same object, drawn within
  // one call, were put together on purpose. The almost buried triangles are
  // told once for each pair: with the piece sunk there, or by themselves.
  function checkSunken(
    F,
    corners,
    { members, crossings, buried },
    gone,
    reportPiece,
  ) {
    const calls = new Map(),
      pairs = new Map();
    for (const one of buried) {
      const key = one.s + " " + one.by;
      if (!pairs.has(key)) pairs.set(key, []);
      pairs.get(key).push(one);
    }

    // Takes the almost buried triangles of s in by out of those to tell.
    function taken(s, by) {
      const key = s + " " + by,
        list = pairs.get(key) ?? [];
      pairs.delete(key);
      return list;
    }
    const count = (n) => n + (n === 1 ? " triangolo" : " triangoli"),
      each = (list) =>
        list
          .map(
            ({ t, note }) =>
              "\n    quasi sepolto " +
              t.map((p) => p.join(",")).join(" → ") +
              " · " +
              [note, locate(t)].filter(Boolean).join(" · "),
          )
          .join("");

    // The calls that drew the faces of a piece: each function by the lines
    // it was called from.
    function callsOf(s) {
      if (!calls.has(s)) {
        const found = new Set(),
          chains = new Set();
        for (const i of members.get(s)) {
          const { frames } = linesOf(sites.get(F[i])) ?? { frames: [] },
            key = frames.join(" ← ");
          if (chains.has(key)) continue;
          chains.add(key);
          frames.forEach((v, n) => {
            const name = v.replace(/^\d+ ?/, "");
            if (name) found.add([name, ...frames.slice(n + 1)].join(" ← "));
          });
        }
        calls.set(s, found);
      }
      return calls.get(s);
    }
    const facesOf = (s) => members.get(s).map((i) => F[i]),
      shows = (s) => members.get(s).some((i) => !gone.has(F[i])),
      apart = (a, b) =>
        shows(a) &&
        shows(b) &&
        ![...callsOf(a)].some((call) => callsOf(b).has(call)),
      names = new Map();

    // A piece goes by the lines its faces share; one made of several drawn
    // pieces that touch may have none, and goes by the face asked for.
    function nameOf(s, face) {
      if (!names.has(s)) names.set(s, siteOf(facesOf(s)));
      return names.get(s) ?? named(face());
    }
    for (const { s, by, share } of crossings(apart)) {
      const [faces, host] = [s, by].map(facesOf),
        t = corners(faces[0]),
        own = nameOf(s, () => faces[0]),
        other = nameOf(by, () => closest(host, t, corners));
      if (own && other)
        titles.set(t, own + " dentro " + other.replace(/^.*?:/, ""));
      const near = [...taken(s, by), ...taken(by, s)];
      reportPiece(
        "pezzi compenetrati",
        [t],
        (near.length
          ? count(near.length) +
            (near.length === 1 ? " quasi sepolto · " : " quasi sepolti · ")
          : "") +
          Math.round(100 * share) +
          "% del volume" +
          (detailed() ? detail(faces, host, corners, gone) + each(near) : ""),
        undefined,
        near.length ? "con triangoli quasi sepolti" : undefined,
      );
    }

    // The others, each pair by its least covered triangle.
    for (const list of pairs.values()) {
      const [{ t, note, face }] = list;
      reportPiece(
        "quasi sepolti",
        [t],
        list.length === 1
          ? note
          : count(list.length) +
              ", il meno coperto: " +
              note +
              (detailed() ? each(list) : ""),
        face,
      );
    }
  }

  // Where a piece stands, how far it comes out of its host, and the command
  // that shows them both.
  function detail(faces, host, corners, gone) {
    const box = ({ lo, hi }) => "da " + point(lo) + " a " + point(hi),
      own = extent(faces.flatMap(corners)),
      other = extent(host.flatMap(corners)),
      ways = [
        ["verso x+", "in alto", "verso z+"],
        ["verso x-", "in basso", "verso z-"],
      ],
      sides = [
        own.hi.map((v, k) => v - other.hi[k]),
        own.lo.map((v, k) => other.lo[k] - v),
      ];

    // Upwards, what counts is the surface right there, as the slope of a roof
    // under its ridge. Not downwards: a solid may be open on the ground.
    sides[0][1] = Math.max(sides[0][1], overhang(faces, host, corners, 1, 0));

    // Out of a slanted face, and still within the box of the host.
    if (!sides.flat().some((d) => d > flatTolerance))
      for (const side of [0, 1])
        for (const k of [0, 2])
          sides[side][k] = overhang(faces, host, corners, k, side);
    const out = [0, 1, 2]
      .flatMap((k) => sides.map((side, i) => [side[k], ways[i][k]]))
      .filter(([d]) => d > flatTolerance)
      .map(([d, way]) => measure(d) + " " + way);

    // A face of each that stays in the TXT.
    const marks = [faces, host].map(
      (list) => corners(list.find((f) => !gone.has(f)))[0],
    );
    return [
      "",
      "ingombro " + box(own),
      "dentro un pezzo " +
        box(other) +
        (out.length ? ", ne esce di " + out.join(", ") : ""),
      (txt || !published
        ? "vista: "
        : "vista del mondo pubblicato (se hai modificato il generatore, indica un file di prova): ") +
        view(own, marks, sides),
    ].join("\n    ");
  }

  // How far the corners of a piece go beyond its host along axis k, towards
  // the greater values for side 0 and the lesser for side 1: from the last
  // surface facing that way that a line through the corner meets.
  function overhang(faces, host, corners, k, side) {
    const [u, v] = [0, 1, 2].filter((n) => n !== k),
      way = side ? -1 : 1,
      list = host.map(corners);
    let far = 0;
    for (const p of new Set(faces.flatMap(corners))) {
      let last = -Infinity;
      for (const [a, b, c] of list) {
        const turn = (q, r) =>
            (q[u] - p[u]) * (r[v] - p[v]) - (q[v] - p[v]) * (r[u] - p[u]),
          weights = [turn(b, c), turn(c, a), turn(a, b)],
          area = weights[0] + weights[1] + weights[2];

        // Flat along the line, turned the other way or not on the line.
        if ((k === 1 ? -area : area) * way >= 0) continue;
        if (weights.some((w) => w / area < 0)) continue;
        const at =
          (weights[0] * a[k] + weights[1] * b[k] + weights[2] * c[k]) / area;
        last = Math.max(last, way * at);
      }
      if (last > -Infinity) far = Math.max(far, way * p[k] - last);
    }
    return far;
  }

  // The command that frames a box in wireframe, with the pieces that have these
  // corners marked, and little of what stands behind.
  // It looks from the side where the piece comes out the most.
  function view({ lo, hi }, marks, [more, less]) {
    const size = hi.map((v, k) => v - lo[k]),
      [, k, way, yaw] = [
        [less[2], 2, -1, 0],
        [more[2], 2, 1, 3.1416],
        [less[0], 0, -1, 1.5708],
        [more[0], 0, 1, -1.5708],
      ].reduce((a, b) => (b[0] > Math.max(a[0], flatTolerance) ? b : a)),
      away = Math.max(2, 1.3 * Math.max(size[1], 0.75 * size[2 - k])),
      eye = lo.map((v, n) => (v + hi[n]) / 2);
    eye[1] *= -1;
    eye[k] = (way > 0 ? hi : lo)[k] + way * away;
    return [
      "node tools/render.js",
      txt ?? published ?? "MODEL.TXT",
      "vista.png",
      ...eye.map((v) => +v.toFixed(2)),
      yaw,
      "0 VWrFrm",
      +(away + size[k] + 1).toFixed(2),
      ...marks.map(([x, y, z]) => ["--mark", x, -y || 0, z].join(" ")),
    ].join(" ");
  }

  // The background is made of open sheets, flat or bent, seen from one side.
  // It stands at the edge of the world: behind it there may be only the sky
  // or more of the background, however far, and nothing goes through it. The
  // foot of a mountain may touch the ground, the part of the shell that does
  // not shine, but a sheet laid on it is a decoration, and one hanging right
  // over it a decoration too or a free sheet, as a leaf.
  function checkBackground(P, list, ground, { backing, outside }, reportPiece) {
    const { root, rims } = topology(P, list),
      pieces = new Map();
    list.forEach((f, i) => {
      const s = root(i);
      if (!pieces.has(s)) pieces.set(s, []);
      pieces.get(s).push(f);
    });
    const corners = (f) => f.slice(0, 3).map((i) => P[i]);

    // Whether triangle t lies beyond the shell: a mountain that the sky cuts
    // may have its corners there, but not its centre.
    const beyond = (t) => [centroid(t), ...t].every(outside);

    // How far the ground is at most behind the centre of triangle t and behind
    // its corners, looked at just inside it: Infinity past hangingGap. The
    // boxes round the ground leave most of it out at once.
    const boxes = ground.map(extent);
    const height = (t) => {
      const c = centroid(t),
        n = normal(t) ?? [0, 0, 0],
        inner = t.map((p) => p.map((v, k) => v + 0.01 * (c[k] - v)));
      let far = 0;
      for (const p of [c, ...inner]) {
        let near = Infinity;
        const { lo, hi } = extent([
          p.map((v, k) => v - 2 * flatTolerance * n[k]),
          p.map((v, k) => v + 2 * hangingGap * n[k]),
        ]);
        ground.forEach((u, i) => {
          if (!reaches(boxes[i], lo, hi, flatTolerance)) return;
          const d = along(p, n, u);
          if (d > -flatTolerance && d <= hangingGap) near = Math.min(near, d);
        });
        far = Math.max(far, near);
        if (far === Infinity) break;
      }
      return far;
    };
    for (const [s, sheet] of pieces) {
      const refuse = (f, note, other) =>
        reportPiece("sfondi non validi", [corners(f)], note, other);
      const double = sheet.find((f) => f[6] === 2);
      if (double) refuse(double, "a due facce");
      else if (!rims.has(s))
        refuse(sheet[0], "volume chiuso di " + sheet.length + " triangoli");
      else if (sheet.every((f) => beyond(corners(f))))
        refuse(sheet[0], "tutto fuori da boundary(), oltre il cielo");
      else {
        const far = Math.max(...sheet.map((f) => height(corners(f))));
        if (far <= laidGap + flatTolerance) {
          refuse(
            sheet[0],
            "appoggiato a terreno o acqua, a " +
              measure(far) +
              ": è una decorazione",
          );
          continue;
        }
        const hit = sheet.some((f) => {
          const t = corners(f),
            n = normal(t),
            behind = n && backing(t, n);
          if (!behind) return false;
          refuse(
            f,
            (by) =>
              (behind.d > 2 * flatTolerance
                ? "ha dietro, a " + measure(behind.d) + ", "
                : "attraversato, fino a " + measure(behind.end) + ", da ") +
              (by ?? "un altro pezzo"),
            () => behind.u,
          );
          return true;
        });
        if (!hit && far < Infinity)
          reportPiece(
            "sfondi vicini al suolo",
            [corners(sheet[0])],
            "a " + measure(far) + " da terreno o acqua",
          );
      }
    }
  }

  // Where two solids touch face to face, the two faces lie inside: they
  // are left out, and the solids close up into one.
  function touching(reportPiece, corners) {
    const drop = new Map();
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
            drop.set(list[i], list[j]).set(list[j], list[i]);
        }
    const gone = new Set([...drop.keys()].flatMap((p) => p.faces));
    for (const [p, other] of drop)
      for (const f of p.faces)
        reportPiece(
          "coincidenti",
          [corners(f)],
          "a contatto con una faccia opposta",
          corners(other.faces[0]),
        );
    return faces.filter((f) => !gone.has(f));
  }

  // The closed pieces among faces turned inside out: with Y up their
  // signed volume comes out positive, as the sky's.
  function insideOut(P, list) {
    const { root, rims, broken } = topology(P, list),
      pieces = new Map();
    list.forEach((f, i) => {
      const s = root(i);
      if (!pieces.has(s)) pieces.set(s, { faces: [], volume: 0 });
      const piece = pieces.get(s);
      piece.faces.push(f);
      piece.volume += det(...f.slice(0, 3).map((j) => P[j]));
    });
    return [...pieces]
      .filter(
        ([s, { volume }]) => volume > 1e-9 && !rims.has(s) && !broken.has(s),
      )
      .map(([, { faces }]) => faces);
  }

  // Wind a closed piece as a one-sided solid: each edge walked once each
  // way and, with Y up, a negative signed volume, as box() draws it. A
  // piece whose sides cannot agree stays double-sided.
  function orient(P, list) {
    const key = (a, b) => (a < b ? a + " " + b : b + " " + a),
      forward = (f, a, b) => f[(f.indexOf(a) + 1) % 3] === b,
      edges = new Map(),
      flip = new Map([[list[0], false]]),
      queue = [list[0]];
    for (const f of list)
      for (let k = 0; k < 3; k++) {
        const edge = key(f[k], f[(k + 1) % 3]);
        if (!edges.has(edge)) edges.set(edge, []);
        edges.get(edge).push(f);
      }
    while (queue.length) {
      const f = queue.pop();
      for (let k = 0; k < 3; k++) {
        const a = f[k],
          b = f[(k + 1) % 3],
          way = forward(f, a, b) !== flip.get(f);
        for (const g of edges.get(key(a, b))) {
          if (g === f) continue;
          const turn = forward(g, a, b) === way;
          if (!flip.has(g)) {
            flip.set(g, turn);
            queue.push(g);
          } else if (flip.get(g) !== turn) return;
        }
      }
    }
    let volume = 0;
    for (const f of list)
      volume += det(
        ...(flip.get(f) ? [f[0], f[2], f[1]] : f.slice(0, 3)).map((j) => P[j]),
      );
    for (const f of list) {
      if (flip.get(f) !== volume > 0) [f[1], f[2]] = [f[2], f[1]];
      f[6] = 0;
    }
  }

  // Collinear corners may split a boundary shared with a neighbour.
  // Distinguish a zero-area fan triangle from a whole collapsed polygon.
  function checkFans(degenerate, reportPiece, corners) {
    if (!degenerate.size) return;
    let first = 0;
    for (const end of fanEnds) {
      let count = 0;
      for (let i = first; i < end; i++) if (degenerate.has(faces[i])) count++;
      if (count) {
        const kind = count === end - first ? "degeneri" : "allineati";
        for (let i = first; i < end; i++)
          if (degenerate.has(faces[i]))
            reportPiece(
              kind,
              [corners(faces[i])],
              kind === "degeneri"
                ? "poligono senza area"
                : "triangolo del ventaglio senza area: il primo vertice è " +
                    "in linea con altri due · ventaglio da " +
                    point(corners(faces[i])[0]),
            );
      }
      first = end;
    }
  }

  // Recover the original visibility flags only after validation succeeds.
  // Every vertex is projected each frame, so write only the used ones, in
  // their original order.
  function write(file, zoom, result, used) {
    const index = new Map(used.map((v, i) => [v, i])),
      points = used.map((v) => vertices[v]),
      faces = result.map((f) => [
        ...f.slice(0, 3).map((v) => index.get(v)),
        ...f.slice(3),
      ]);
    const header = [3, 1024, 768, zoom, 2, points.length, faces.length];
    const input = header.concat(
      points.join(",").split(",").map(Number),
      faces.flat(),
    );
    const { Poligoni } = Engine(input, { video() {} }, {}).state();
    faces.forEach((f, i) => {
      if (f[6] !== 2 && f[0] !== Poligoni[i].Punto1) f[6] = 1;

      // Four more for what the light leaves as it is.
      const drawn = result[i];
      if (
        unlitFaces.has(drawn) ||
        (backgroundFaces.has(drawn) && !boundaryFaces.has(drawn))
      )
        f[6] += 4;
    });
    if (file)
      writeFileSync(
        file,
        [header.slice(0, 5), header.slice(5), ...points, ...faces].join("\n") +
          "\n",
      );
    return header;
  }

  return {
    local,
    doubleSided,
    unlit,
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
