// Renders one frame with Future Software. Y is down in engine space: y = -10 is 10 m up.
import { readModel, showHelp } from "./cli.js";
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { Engine, Depth } from "../docs/engine/engine.js";
import { buildBSP } from "../docs/engine/bsp.js";
import { createFuture } from "../docs/engine/future.js";

showHelp(`node tools/render.js MODEL.TXT out.png x y z yaw pitch [VPoint|VWrFrm|VSolid|VLight|VShade] [distanza]
Salva un fotogramma PNG con il rasterizzatore software e stampa le statistiche.
Posizione in metri con Y verso il basso. Angoli in radianti: yaw 0 guarda verso +Z e π/2 verso +X, pitch positivo guarda in alto.
Modalità predefinita VSolid. La distanza, in metri, toglie tutto ciò che è più lontano: con VWrFrm isola una giunzione da ciò che le sta dietro.
Esempio: node tools/render.js docs/worlds/ARYAN.TXT /tmp/vista.png 0 0 0 0 0 VSolid
         node tools/render.js docs/worlds/FLAVIA.TXT /tmp/volta.png -9.3 -9.1 -90.2 -2.6 0 VWrFrm 4`);

const [file, out, ...rest] = process.argv.slice(2);
if (!file || !out || rest.length < 5) {
  console.error(
    "Uso: node tools/render.js MODEL.TXT out.png x y z yaw pitch [modo] [distanza]",
  );
  process.exit(1);
}
const [x, y, z, yaw, pitch] = rest.slice(0, 5).map(Number);
const mode = rest[5] ?? "VSolid",
  far = rest[6] === undefined ? undefined : Number(rest[6]);
if (far !== undefined && !(far > 0)) {
  console.error("La distanza deve essere un numero di metri maggiore di zero");
  process.exit(1);
}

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
const input = readModel(file)
  .text.split(/[\s,]+/)
  .map(Number);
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

// The same camera transform as updateWalk in main.js.
const {
  horizontal: { cos: c, sin: t },
  vertical: { cos: u, sin: v },
} = engine.cameraAngles();
for (let i = 0; i < state.NPunti; i++) {
  const p = state.Punti[i],
    [X, Y, Z] = walk.world[i].map((n, k) => n - [x, y, z][k]),
    d = X * t + Z * c;
  p.X3D = Math.fround(X * c - Z * t);
  p.Y3D = Math.fround(Y * u + d * v);
  p.Z3D = Math.fround(d * u - Y * v - Depth - state.TrsZ);
}
engine.frame();

const w = 1024,
  h = 768;
let black = 0;
const raw = Buffer.alloc((w * 3 + 1) * h);
for (let j = 0; j < h; j++)
  for (let i = 0; i < w; i++) {
    const k = 4 * (j * w + i),
      o = j * (w * 3 + 1) + 1 + i * 3;
    raw[o] = pixels[k];
    raw[o + 1] = pixels[k + 1];
    raw[o + 2] = pixels[k + 2];

    // Skip the red viewport border drawn by EMSPut.
    const border = i < 2 || j < 2 || i >= w - 2 || j >= h - 2;
    if (!border && !(pixels[k] | pixels[k + 1] | pixels[k + 2])) black++;
  }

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
ihdr.writeUInt32BE(w, 0);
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
    `triangoli BSP ${walk.tree.tri.length / 4}`,
    `disegnati ${engine.state().NPoliBuff}`,
    `pixel neri ${black}`,
  ].join(" · "),
);
