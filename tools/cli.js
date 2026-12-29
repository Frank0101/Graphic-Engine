import { existsSync, readFileSync } from "node:fs";

// Print the help of a tool and stop, when it is asked with --help.
export function showHelp(text) {
  if (process.argv[2] !== "--help") return;
  console.log(text);
  process.exit(0);
}

// The lines of a TXT, its vertex lines and its faces as numbers.
export function readModel(file) {
  if (!file || !existsSync(file)) {
    console.error(file ? "File non trovato: " + file : "Manca il modello TXT");
    process.exit(1);
  }
  const text = readFileSync(file, "utf8").trim(),
    lines = text.split("\n"),
    [nv, nf] = lines[1].split(",").map(Number);
  return {
    text,
    nv,
    nf,
    vertices: lines.slice(2, 2 + nv),
    faces: lines.slice(2 + nv).map((l) => l.split(",").map(Number)),
  };
}

// The colour of a face, as 0xrrggbb.
export const hex = (f) =>
  "0x" + ((f[3] << 16) | (f[4] << 8) | f[5]).toString(16).padStart(6, "0");
