import { mkdtempSync, rmSync, existsSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const options = {};

function format(points) {
  return points.map((p) => p.join(",")).join(" → ");
}

// Keep diagnostics out of the TXT and bound the output for large scenes.
export function diagnostics({ bounds, groups } = options, initial) {
  const issues = new Map(initial);
  const errors = new Set([
    "fessure",
    "invertiti",
    "condivisi",
    "doppi chiusi",
    "degeneri",
  ]);
  const warnings = new Set([
    "aperti",
    "quasi appoggiati",
    "quasi sepolti",
    "quasi chiusi",
    "doppi dentro",
    "doppi appoggiati",
    "allineati",
  ]);

  function inBounds([x, , z]) {
    const [x0, x1, z0, z1] = bounds;
    return x >= x0 && x <= x1 && z >= z0 && z <= z1;
  }

  function report(kind, ...points) {
    record(kind, points, !bounds || points.every(inBounds));
  }

  // The bounds apply to an entire connected double-sided piece.
  function reportPiece(kind, triangles, note = "") {
    const selected = !bounds || triangles.every((t) => t.every(inBounds));
    triangles.forEach((triangle) => record(kind, triangle, selected, note));
  }

  function record(kind, points, selected, note) {
    const example = () => format(points) + (note ? " · " + note : "");
    if (!issues.has(kind))
      issues.set(kind, { count: 0, total: 0, examples: [], cubes: new Map() });
    const entry = issues.get(kind);
    entry.total++;
    if (!selected) return;
    entry.count++;
    if (groups) {
      // Round both endpoints to centimetres, then bin their midpoint by 8 m.
      const [a, b] = points;
      const key = a
        .map((v, k) => {
          const midpoint = (Number(v.toFixed(2)) + Number(b[k].toFixed(2))) / 2;
          return Math.floor(midpoint / 8) * 8;
        })
        .join(",");
      if (!entry.cubes.has(key))
        entry.cubes.set(key, { count: 0, example: example() });
      entry.cubes.get(key).count++;
      return;
    }
    if (entry.examples.length < 3) entry.examples.push(example());
  }

  function finish(stats) {
    const lines = [];
    const priority = (kind) =>
      errors.has(kind) ? 0 : warnings.has(kind) ? 1 : 2;
    let failed = false;
    for (const [kind, { count, total, examples, cubes }] of [...issues].sort(
      ([a], [b]) => priority(a) - priority(b),
    )) {
      const level = ["ERRORE", "AVVISO", "INFO"][priority(kind)];
      if (errors.has(kind)) failed = true;
      const amount = bounds ? count + " in zona su " + total : count;
      const sample = examples.length ? " (" + examples.join(" | ") + ")" : "";
      lines.push(level + " " + kind + ": " + amount + sample);
      for (const [key, cube] of [...cubes]
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 8))
        lines.push("  [" + key + "] " + cube.count + "  " + cube.example);
    }
    lines.push(
      "INFO " +
        Object.entries(stats)
          .map(([k, v]) => k + ": " + v)
          .join(", "),
    );
    const message = lines.join("\n");
    if (failed) throw new Error(message);
    console.error(message);
  }

  // Construction and save use distinct categories. Share only the bounded
  // construction summaries so repeated saves do not accumulate reports.
  const forSave = () => diagnostics({ bounds, groups }, issues);
  const total = (kind) => issues.get(kind)?.total ?? 0;
  return { report, reportPiece, finish, forSave, total };
}

const help = `node tools/diagnostics.js <mondo> [--groups] [--bounds xMin xMax zMin zMax]
Esegue il generatore una volta su un TXT temporaneo. I filtri valgono anche per le INFO sulle modifiche automatiche.
--groups   Mostra gli 8 cubi di 8 m più frequenti per categoria e un esempio per cubo.
--bounds   Include spigoli, triangoli e interi pezzi a due facce con tutti i vertici nel rettangolo X/Z (metri, estremi inclusi).
I totali e gli errori bloccanti riguardano sempre il mondo intero.
Esempio: node tools/diagnostics.js aryan --groups --bounds -20 20 40 80`;

async function main([world, ...args]) {
  if (world === "--help") return console.log(help);
  if (!world || !/^[a-z0-9_-]+$/i.test(world) || world.startsWith("-"))
    throw Error(help);
  const generator = new URL(
    "./worlds/" + world.toLowerCase() + ".js",
    import.meta.url,
  );
  if (!existsSync(generator)) throw Error("Mondo sconosciuto: " + world);
  while (args.length) {
    const flag = args.shift();
    if (flag === "--groups" && !options.groups) options.groups = true;
    else if (flag === "--bounds" && !options.bounds) {
      const values = args.splice(0, 4).map((v) => (v.trim() ? Number(v) : NaN));
      if (
        values.length !== 4 ||
        !values.every(Number.isFinite) ||
        values[0] > values[1] ||
        values[2] > values[3]
      )
        throw Error("Limiti non validi per --bounds\n" + help);
      options.bounds = values;
    } else throw Error("Opzione sconosciuta o ripetuta: " + flag + "\n" + help);
  }

  // Generators read argv[2] and import this same module through model.js.
  const dir = mkdtempSync(join(tmpdir(), "graphic-engine-"));
  const previous = process.argv;
  try {
    process.argv = [process.execPath, previous[1], join(dir, "model.txt")];
    await import(generator);
  } finally {
    process.argv = previous;
    rmSync(dir, { recursive: true, force: true });
  }
}

if (
  process.argv[1] &&
  existsSync(process.argv[1]) &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
)
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
