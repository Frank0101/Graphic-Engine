// Describes how a TXT was built: number formats, vertex order, sharing,
// colours and flags. With --parti it lists the connected parts, in file order,
// with architectural coordinates (Y up), colours and bounding boxes.
import { showHelp } from "./cli.js";
import { readFileSync } from "node:fs";

showHelp(`node tools/analyze.js MODEL.TXT [--parti [filtro]]
Mostra formato, vertici, colori e flag del modello.
--parti elenca le parti connesse con ingombri e colori (Y verso l’alto).
Il filtro opzionale seleziona le righe che contengono il testo indicato.
Esempio: node tools/analyze.js docs/worlds/ARYAN.TXT --parti f2`);

const [file, option, filter] = process.argv.slice(2);
const lines = readFileSync(file, "utf8").trim().split("\n");
const [nv, nf] = lines[1].split(",").map(Number);
const verts = lines.slice(2, 2 + nv),
  points = verts.map((v) => {
    const [x, y, z] = v.split(",").map(Number);
    return [x, -y, z];
  }),
  faces = lines.slice(2 + nv).map((l) => l.split(",").map(Number));
const hex = (f) =>
  "0x" + ((f[3] << 16) | (f[4] << 8) | f[5]).toString(16).padStart(6, "0");

if (option !== "--parti") {
  let inOrder = 0,
    next = 0;
  for (const f of faces)
    for (const i of f.slice(0, 3))
      if (i === next) {
        next++;
        inOrder++;
      }
  const formats = new Map();
  for (const v of verts)
    for (const n of v.split(",")) {
      const k = n.includes(".")
        ? "decimali " + n.split(".")[1].length
        : "interi";
      formats.set(k, (formats.get(k) ?? 0) + 1);
    }
  console.log({
    vertici: nv,
    triangoli: nf,
    "vertici duplicati": nv - new Set(verts).size,
    "riferimenti in ordine d'uso": inOrder,
    formati: Object.fromEntries(formats),
    colori: new Set(faces.map(hex)).size,
    flag: [0, 1, 2].map((k) => faces.filter((f) => f[6] === k).length),
  });
  process.exit(0);
}

// Parts are faces connected through shared vertices.
const parent = Array.from({ length: nv }, (_, i) => i);
const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
for (const f of faces) {
  parent[find(f[1])] = find(f[0]);
  parent[find(f[2])] = find(f[0]);
}
const parts = new Map();
faces.forEach((f, i) => {
  const r = find(f[0]);
  if (!parts.has(r)) parts.set(r, []);
  parts.get(r).push(i);
});
const round = (n) => +n.toFixed(3);
for (const list of parts.values()) {
  const used = [...new Set(list.flatMap((i) => faces[i].slice(0, 3)))];
  const lo = [0, 1, 2].map((k) =>
      round(Math.min(...used.map((i) => points[i][k]))),
    ),
    hi = [0, 1, 2].map((k) =>
      round(Math.max(...used.map((i) => points[i][k]))),
    );
  const colours = [...new Set(list.map((i) => hex(faces[i])))];
  const flags = [...new Set(list.map((i) => faces[i][6]))];
  const line = `#${list[0]} ${list.length}t ${used.length}v ${colours.join("/")} f${flags.join("")} [${lo}]..[${hi}]`;
  if (!filter || line.includes(filter)) console.log(line);
}
