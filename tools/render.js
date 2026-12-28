// Renders one frame with Future Software. Y is down in engine space: y = -10 is 10 m up.
import { readModel, showHelp } from "./cli.js";
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { Engine } from "../docs/engine/engine.js";
import { buildBSP } from "../docs/engine/bsp.js";
import { createFuture } from "../docs/engine/future.js";

showHelp(`node tools/render.js MODEL.TXT out.png x y z yaw pitch [VPoint|VWrFrm|VSolid|VLight|VShade] [distanza] [--mark x y z]… [--before PRIMA.TXT]
Salva un fotogramma PNG con il rasterizzatore software e stampa le statistiche.
Posizione in metri con Y verso il basso. Angoli in radianti: yaw 0 guarda verso +Z e π/2 verso +X, pitch positivo guarda in alto.
Modalità predefinita VSolid. La distanza, in metri, toglie tutto ciò che è più lontano: con VWrFrm isola una giunzione da ciò che le sta dietro.
Con --mark evidenzia in verde il pezzo che ha un vertice in quel punto, e in arancione quelli indicati da altri --mark. In wireframe il resto diventa grigio: si vede dove un pezzo attraversa l'altro.
Con --before affianca la stessa inquadratura di un altro modello: prima, dopo e, in bianco, i pixel cambiati, con la loro percentuale.
Esempio: node tools/render.js docs/worlds/ARYAN.TXT /tmp/vista.png 0 0 0 0 0 VSolid
         node tools/render.js docs/worlds/FLAVIA.TXT /tmp/volta.png -9.3 -9.1 -90.2 -2.6 0 VWrFrm 4`);

const args = process.argv.slice(2);

// The values after a flag, taken out of the arguments; null without it.
function take(flag, count) {
  const i = args.indexOf(flag);
  return i < 0 ? null : args.splice(i, count + 1).slice(1);
}
const marks = [],
  [before] = take("--before", 1) ?? [null];
for (let corner; (corner = take("--mark", 3)); ) marks.push(corner.map(Number));
if (before === undefined) {
  console.error("Manca il modello da confrontare dopo --before");
  process.exit(1);
}
if (marks.some((p) => p.length < 3 || !p.every(Number.isFinite))) {
  console.error("Dopo --mark servono le tre coordinate di un vertice");
  process.exit(1);
}
const [file, out, ...rest] = args;
if (!file || !out || rest.length < 5) {
  console.error(
    "Uso: node tools/render.js MODEL.TXT out.png x y z yaw pitch [modo] [distanza]",
  );
  process.exit(1);
}
const [x, y, z, yaw, pitch] = rest.slice(0, 5).map(Number),
  [mode = "VSolid", distance] = rest.slice(5),
  far = distance && Number(distance);
if (far !== undefined && !(far > 0)) {
  console.error("La distanza deve essere un numero di metri maggiore di zero");
  process.exit(1);
}

const w = 1024,
  h = 768;

// The faces of the piece with a corner at the point, joined through shared
// vertices.
function pieceAt(corner, { vertices, faces }) {
  const joined = new Set(),
    piece = new Set();
  vertices.forEach((v, i) => {
    if (v.split(",").every((n, k) => Math.abs(n - corner[k]) < 1e-3))
      joined.add(i);
  });
  for (let size = -1; size !== joined.size; ) {
    size = joined.size;
    for (const f of faces)
      if (!piece.has(f) && f.slice(0, 3).some((i) => joined.has(i))) {
        piece.add(f);
        f.slice(0, 3).forEach((i) => joined.add(i));
      }
  }
  return piece;
}

// The model with the marked pieces in colours of their own, the first in green
// and the others in orange. In wireframe all the rest turns grey, whatever its
// colour in the world, and the first is drawn last.
function highlight(model) {
  const pieces = marks.map((corner) => pieceAt(corner, model)),
    paint = (f, color) => [...f.slice(0, 3), ...color, f[6]],
    rest = model.faces.filter((f) => !pieces.some((piece) => piece.has(f)));
  return {
    found: pieces.map((piece) => piece.size),
    text: [
      ...model.text.split("\n").slice(0, 2),
      ...model.vertices,
      ...(mode === "VWrFrm" ? rest.map((f) => paint(f, [80, 88, 104])) : rest),
      ...pieces
        .slice(1)
        .flatMap((piece) => [...piece])
        .filter((f) => !pieces[0].has(f))
        .map((f) => paint(f, [255, 160, 60])),
      ...[...pieces[0]].map((f) => paint(f, [90, 255, 120])),
    ].join("\n"),
  };
}

// One frame of a model: its pixels, as RGBA, and the state of the engine.
function render(file) {
  let pixels;
  const ctx = {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData(image) {
      pixels = image.data;
    },
    strokeRect() {},
    clearRect() {},
  };
  const future = createFuture(
    { getContext: () => ctx },
    { getContext: () => null, addEventListener() {} },
    {},
    () => {},
  );
  const model = readModel(file),
    { text, found } = marks.length ? highlight(model) : model,
    input = text.split(/[\s,]+/).map(Number);
  const walk = { x, y, z, yaw, pitch };
  const engine = Engine(input, future, walk, far);
  engine.light.mode = mode;
  const state = engine.state();
  walk.world = state.Punti.slice(0, state.NPunti).map((p) => [
    p.X3D,
    p.Y3D,
    p.Z3D,
  ]);
  walk.tree = buildBSP(walk.world, state);
  engine.frame();
  return { pixels, tree: walk.tree, state: engine.state(), found };
}

// White where the two frames differ, black elsewhere.
function changes(a, b) {
  const pixels = new Uint8ClampedArray(a.length);
  let count = 0;
  for (let k = 0; k < a.length; k += 4)
    if (a[k] !== b[k] || a[k + 1] !== b[k + 1] || a[k + 2] !== b[k + 2]) {
      pixels.fill(255, k, k + 3);
      count++;
    }
  return { pixels, count };
}

const { pixels, tree, state, found } = render(file),
  previous = before && render(before).pixels,
  changed = previous && changes(previous, pixels),
  panels = changed ? [previous, pixels, changed.pixels] : [pixels];
const missing = found?.indexOf(0) ?? -1;
if (missing >= 0) {
  console.error("Nessun vertice in " + marks[missing].join(" ") + " (--mark)");
  process.exit(1);
}
let black = 0;
for (let j = 2; j < h - 2; j++)
  // Skip the red viewport border drawn by EMSPut.
  for (let i = 2; i < w - 2; i++) {
    const k = 4 * (j * w + i);
    if (!(pixels[k] | pixels[k + 1] | pixels[k + 2])) black++;
  }

// The panels side by side, a filter byte before each row.
const stride = w * panels.length * 3 + 1,
  raw = Buffer.alloc(stride * h);
panels.forEach((panel, n) => {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = 4 * (j * w + i),
        o = j * stride + 1 + (n * w + i) * 3;
      raw[o] = panel[k];
      raw[o + 1] = panel[k + 1];
      raw[o + 2] = panel[k + 2];
    }
});

const crcTable = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  let crc = ~0;
  for (const b of body) crc = crcTable[(crc ^ b) & 255] ^ (crc >>> 8);
  const head = Buffer.alloc(4),
    tail = Buffer.alloc(4);
  head.writeUInt32BE(data.length);
  tail.writeUInt32BE(~crc >>> 0);
  return Buffer.concat([head, body, tail]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(w * panels.length, 0);
ihdr.writeUInt32BE(h, 4);
ihdr[8] = 8;
ihdr[9] = 2;
writeFileSync(
  out,
  Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]),
);

const double = state.Poligoni.slice(0, state.NPoligoni).filter(
  (f) => f.Culled === 2,
).length;
console.log(
  [
    `vertici ${state.NPunti}`,
    `triangoli ${state.NPoligoni}`,
    `double-sided ${double} (${((100 * double) / state.NPoligoni).toFixed(1)}%)`,
    `triangoli BSP ${tree.tri.length / 4}`,
    `disegnati ${state.NPoliBuff}`,
    `pixel neri ${black}`,
    ...(found ? [`evidenziati ${found.join(" e ")}`] : []),
    ...(changed
      ? [`pixel cambiati ${((100 * changed.count) / (w * h)).toFixed(2)}%`]
      : []),
  ].join(" · "),
);
