import { mkdtempSync, rmSync, existsSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { decimals, hangingGap, laidGap } from "./shell.js";

const options = {};

// Two decimals below the written ones, without floating-point noise.
function format(points) {
  return points
    .map((p) => p.map((v) => +v.toFixed(decimals + 2)).join(","))
    .join(" → ");
}

// Only the diagnostics command traces each polygon back to the generator.
export const tracing = () => options.trace === true;

// Keep diagnostics out of the TXT and bound the output for large scenes.
// locate, when given, names the generator lines that drew the points.
export function diagnostics(
  { bounds, groups, all, only } = options,
  initial,
  locate,
) {
  const issues = new Map(initial);
  const errors = new Set([
    "fessure",
    "invertiti",
    "condivisi",
    "doppi chiusi",
    "degeneri",
    "sfondi non validi",
  ]);
  const warnings = new Set([
    "aperti",
    "quasi appoggiati",
    "quasi sepolti",
    "quasi chiusi",
    "allineati",
    "sovrapposti",
    "ventagli ripiegati",
    "pezzi non chiusi",
    "decorazioni staccate",
    "sfondi vicini al suolo",
  ]);

  function inBounds([x, , z]) {
    const [x0, x1, z0, z1] = bounds;
    return x >= x0 && x <= x1 && z >= z0 && z <= z1;
  }

  function report(kind, ...points) {
    record(kind, points, !bounds || points.every(inBounds));
  }

  // The bounds apply to an entire connected double-sided piece. other,
  // the triangle that covers them or a description, is named after note;
  // given as a function, it is worked out only for an example shown. So is
  // note, which then names other by itself.
  // part, when given, names the reports to count apart, as «di cui».
  function reportPiece(kind, triangles, note = "", other, part) {
    const selected = !bounds || triangles.every((t) => t.every(inBounds));
    triangles.forEach((triangle) =>
      record(kind, triangle, selected, note, other, part),
    );
  }

  // What a category means, said once next to its name.
  const meanings = {
    "sfondi non validi":
      "background() è per i fogli aperti a una faccia ai confini del mondo: dietro possono avere solo il cielo o altri sfondi, e niente li attraversa",
    "decorazioni staccate":
      "piane, a più di " +
      100 * laidGap +
      " cm da ciò che hanno dietro: di lato se ne vede il retro, quindi sono disegnate a due facce",
    "sfondi vicini al suolo":
      "tra " +
      100 * laidGap +
      " e " +
      100 * hangingGap +
      " cm da terreno o acqua, cioè dalla parte di boundary() non dichiarata unlit(): non sono sfondi, ma decorazioni staccate o fogli liberi, da disegnare fuori da background()",
    "convertiti a due facce":
      "piani, senza niente che li copra per intero entro " +
      100 * hangingGap +
      " cm: si vedono da entrambi i lati",
  };

  // What each report counts, named after the count in a group.
  const units = {
    "pezzi nascosti": ["pezzo", "pezzi"],
    "pezzi non chiusi": ["pezzo", "pezzi"],
    "decorazioni staccate": ["decorazione", "decorazioni"],
    "sfondi non validi": ["pezzo", "pezzi"],
    "sfondi vicini al suolo": ["pezzo", "pezzi"],
    fessure: ["contorno", "contorni"],
    "quasi chiusi": ["apertura", "aperture"],
    "poligoni collassati scartati": ["poligono", "poligoni"],
    "vertici ripetuti tolti": ["vertice", "vertici"],
  };

  function unit(kind, points, count) {
    const [one, many] =
      units[kind] ??
      (points.length === 2
        ? ["spigolo", "spigoli"]
        : ["triangolo", "triangoli"]);
    return count + " " + (count === 1 ? one : many);
  }

  // other may also list several triangles, named once each and apart
  // from the line of the example itself.
  function name(other, where) {
    if (typeof other === "function") other = other();
    if (typeof other === "string") return other;
    if (Array.isArray(other?.[0]?.[0]))
      return (
        [...new Set(other.map((t) => locate?.(t)))]
          .filter((site) => site && site !== where)
          .join(" e ") || undefined
      );
    return other && locate?.(other);
  }

  function record(kind, points, selected, note, other, part) {
    const where = locate?.(points);

    // A group named after the generator lines leaves them out of its example.
    const example = (named = where) => {
      const by = name(other, where),
        written = typeof note === "function",
        says = written ? note(by) : note;
      return (
        format(points) +
        (says ? " · " + says : "") +
        (named ? " · " + named : "") +
        (by && !written ? " · con " + by : "")
      );
    };
    if (!issues.has(kind))
      issues.set(kind, {
        count: 0,
        total: 0,
        examples: [],
        groups: new Map(),
        parts: 0,
      });
    const entry = issues.get(kind);
    entry.total++;
    if (!selected) return;
    entry.count++;
    if (part) [entry.part, entry.parts] = [part, entry.parts + 1];
    if (groups) {
      // One group per generator line; without one, round both endpoints to
      // centimetres and bin their midpoint by 8 m.
      const [a, b] = points;
      const key =
        where ??
        "[" +
          a
            .map((v, k) => {
              const midpoint =
                (Number(v.toFixed(2)) + Number(b[k].toFixed(2))) / 2;
              return Math.floor(midpoint / 8) * 8;
            })
            .join(",") +
          "]";
      if (!entry.groups.has(key))
        entry.groups.set(key, {
          count: 0,
          example: example(null),
          points,
          parts: 0,
        });
      const group = entry.groups.get(key);
      group.count++;
      if (part) group.parts++;
      return;
    }
    if (all || entry.examples.length < 3) entry.examples.push(example());
  }

  function finish(stats) {
    const lines = [];
    const priority = (kind) =>
      errors.has(kind) ? 0 : warnings.has(kind) ? 1 : 2;
    let failed = false;

    // How many of the reports counted are of the part named apart.
    const of = (parts, part) => (parts ? ", di cui " + parts + " " + part : "");
    for (const [kind, { count, total, examples, groups, part, parts }] of [
      ...issues,
    ].sort(([a], [b]) => priority(a) - priority(b))) {
      const level = ["ERRORE", "AVVISO", "INFO"][priority(kind)];

      // One category on request; errors always show, since they block.
      if (only && !kind.includes(only) && !errors.has(kind)) continue;
      if (errors.has(kind)) failed = true;
      const amount = bounds ? count + " in zona su " + total : count;

      // With --all and no groups, every example on its own line.
      const sample =
        examples.length && !all ? " (" + examples.join(" | ") + ")" : "";
      const meaning = meanings[kind] ? " · " + meanings[kind] : "";
      lines.push(
        level + " " + kind + ": " + amount + of(parts, part) + meaning + sample,
      );
      if (all) for (const example of examples) lines.push("  " + example);
      const ranked = [...groups].sort((a, b) => b[1].count - a[1].count);
      const shown = all ? ranked.length : 12;
      for (const [key, group] of ranked.slice(0, shown))
        lines.push(
          "  " +
            key +
            "  ×" +
            unit(kind, group.points, group.count) +
            of(group.parts, part) +
            "  " +
            group.example,
        );
      if (ranked.length > shown)
        lines.push("  … altri " + (ranked.length - shown) + " gruppi (--all)");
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
  const forSave = () =>
    diagnostics({ bounds, groups, all, only }, issues, locate);
  const total = (kind) => issues.get(kind)?.total ?? 0;
  return { report, reportPiece, finish, forSave, total };
}

const help = `node tools/diagnostics.js <mondo> [--groups] [--all] [--only categoria] [--bounds xMin xMax zMin zMax]
Esegue il generatore una volta su un TXT temporaneo. I filtri valgono anche per le INFO sulle modifiche automatiche.
--groups   Raggruppa ogni categoria per righe del generatore (senza, per cubi di 8 m): i 12 gruppi più numerosi con un esempio ciascuno.
--all      Con --groups mostra tutti i gruppi; senza, tutti gli esempi, uno per riga.
--only     Mostra solo le categorie che contengono il testo indicato, ad esempio --only "quasi sepolti" o --only collassati. Gli errori restano sempre visibili.
--bounds   Include spigoli, triangoli e interi pezzi a due facce con tutti i vertici nel rettangolo X/Z (metri, estremi inclusi).
Ogni esempio indica le righe del generatore che hanno disegnato il poligono (file:riga funzione ← chiamanti) e, dopo «con», quelle del solido o della faccia con cui interagisce.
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
    else if (flag === "--all" && !options.all) options.all = true;
    else if (flag === "--only" && !options.only && args.length)
      options.only = args.shift();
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
  options.trace = true;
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
