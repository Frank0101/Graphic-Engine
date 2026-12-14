// Shared primitives for the world generators. Architectural coordinates in
// metres, Y up. The TXT keeps the 2003 format, with Y down for the engine.
import { writeFileSync } from "node:fs";
import { Engine } from "../docs/src/engine.js";

export const tau = 2 * Math.PI;

// decimals: precision of the written coordinates.
export function createModel({ decimals = 4 } = {}) {
  const vertices = [],
    faces = [],
    ids = new Map();
  let transform = (p) => p,
    culling = 0;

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
    const q = [...transform(p)];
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
  function poly(color, ...points) {
    const indices = points.map(vertex);
    for (let i = 2; i < indices.length; i++)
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
  // Faces drawn inside are visible from both sides (flag 2). Use it only for
  // surfaces without thickness, such as banners, sails or thin foliage.
  function doubleSided(draw) {
    const prev = culling;
    culling = 2;
    draw();
    culling = prev;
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
  // Pointed arch facing -Z, from the springing line y to the apex y + h.
  function arch(x, y, z, w, h, col, n = 6) {
    const r = w / 2,
      b = y + h - Math.min(w * 0.79, h * 0.65);
    const points = [
      [x - r, y, z],
      [x + r, y, z],
    ];
    for (let i = 0; i <= n; i++) {
      const t = (2 * i) / n - 1;
      points.push([
        x - r * t,
        b + (y + h - b) * Math.sqrt(1 - Math.abs(t) * 0.62 - t * t * 0.38),
        z,
      ]);
    }
    poly(col, ...points);
  }

  // Recover the 2003 initial visibility flags from the engine's own projection,
  // then write the TXT. Faces flagged 2 stay double-sided.
  function save(file, zoom = 520) {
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
    vertex,
    poly,
    panel,
    paving,
    box,
    disk,
    arch,
    save,
  };
}
