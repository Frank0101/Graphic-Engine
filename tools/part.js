// Prints the triangles of a part with architectural points (Y up) and colours.
import { showHelp } from "./cli.js";
import { readFileSync } from "node:fs";

showHelp(`node tools/part.js MODEL.TXT primo-triangolo [quanti]
Stampa vertici, colori e flag a partire dal triangolo indicato (indice da 0).
Parte da 1 triangolo o dalla quantità richiesta e include i successivi
finché condividono vertici con quelli già inclusi. Y verso l’alto.
Esempio: node tools/part.js docs/worlds/ARYAN.TXT 0 3`);

const [file, first, count = 1] = process.argv.slice(2);
const lines = readFileSync(file, "utf8").trim().split("\n");
const nv = +lines[1].split(",")[0];
const p = (i) => {
  const [x, y, z] = lines[2 + i].split(",").map(Number);
  return `${i}(${x},${-y || 0},${z})`;
};
const faces = lines.slice(2 + nv).map((l) => l.split(",").map(Number));

// Expand to whole parts: faces connected to the first ones.
const start = +first;
let end = start + +count;
const used = new Set(faces.slice(start, end).flatMap((f) => f.slice(0, 3)));
while (end < faces.length && faces[end].slice(0, 3).some((i) => used.has(i))) {
  faces[end].slice(0, 3).forEach((i) => used.add(i));
  end++;
}
for (let i = start; i < end; i++) {
  const f = faces[i];
  const c = ((f[3] << 16) | (f[4] << 8) | f[5]).toString(16).padStart(6, "0");
  console.log(`#${i} ${f.slice(0, 3).map(p).join(" ")} 0x${c} f${f[6]}`);
}
