// Prints the triangles of a part with architectural points (Y up) and colours.
import { hex, readModel, showHelp } from "./cli.js";

showHelp(`node tools/part.js MODEL.TXT primo-triangolo [quanti]
Stampa vertici, colori e flag a partire dal triangolo indicato (indice da 0).
Parte da 1 triangolo o dalla quantità richiesta e include i successivi
finché condividono vertici con quelli già inclusi. Y verso l’alto.
Esempio: node tools/part.js docs/worlds/ARYAN.TXT 0 3`);

const [file, first, count = 1] = process.argv.slice(2);
const { vertices, faces } = readModel(file);
const p = (i) => {
  const [x, y, z] = vertices[i].split(",").map(Number);
  return `${i}(${x},${-y || 0},${z})`;
};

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
  console.log(`#${i} ${f.slice(0, 3).map(p).join(" ")} ${hex(f)} f${f[6]}`);
}
