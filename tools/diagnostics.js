import { showHelp } from "./cli.js";
import { decimals, hangingGap, laidGap, sunkShare } from "./shell.js";

const options = {};

// Two decimals below the written ones, without floating-point noise.
function format(points) {
  return points
    .map((p) => p.map((v) => +v.toFixed(decimals + 2)).join(","))
    .join(" → ");
}

// Whether a generator line is looked at in detail.
export const detailed = () => options.line !== undefined && !options.groups;

// Keep diagnostics out of the TXT and bound the output for large scenes.
// locate, when given, names the generator lines that drew the points.
export function diagnostics(
  { bounds, groups, all, only, line } = options,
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
    "pezzi compenetrati",
  ]);

  // Reported from the most serious on: their groups stay in that order.
  const sorted = new Set(["pezzi compenetrati"]);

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
    "pezzi compenetrati":
      "con almeno il " +
      100 * sunkShare +
      "% del volume dentro altri pezzi, dal più immerso: forse nel posto sbagliato, forse voluto",
  };

  // What each report counts, named after the count in a group.
  const units = {
    "pezzi nascosti": ["pezzo", "pezzi"],
    "pezzi non chiusi": ["pezzo", "pezzi"],
    "pezzi compenetrati": ["pezzo", "pezzi"],
    "quasi sepolti": ["caso", "casi"],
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
    if (line && !where?.match(/\d+/g)?.includes(line)) selected = false;

    // A group named after the generator lines leaves them out of its example.
    const example = (named = where) => {
      const by = name(other, where),
        written = typeof note === "function",
        [says, ...more] = ((written ? note(by) : note) ?? "").split("\n");
      return [
        format(points) +
          (says ? " · " + says : "") +
          (named ? " · " + named : "") +
          (by && !written ? " · con " + by : ""),
        ...more,
      ].join("\n");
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

      // What the group is ordered by closes the note.
      const measure = sorted.has(kind) ? note.split(" · ").at(-1) : undefined;
      if (!entry.groups.has(key))
        entry.groups.set(key, {
          count: 0,
          example: example(null),
          points,
          parts: 0,
          first: measure,
        });
      const group = entry.groups.get(key);
      group.count++;
      if (part) group.parts++;

      // From the first to the last, a sorted group says how far it goes.
      if (sorted.has(kind) && measure !== group.first) group.last = measure;
      return;
    }
    if (all || line || entry.examples.length < 3)
      entry.examples.push(example());
  }

  // draws tells whether a line of the generator draws anything at all.
  function finish(stats, draws) {
    const lines = [];
    const priority = (kind) =>
      errors.has(kind) ? 0 : warnings.has(kind) ? 1 : 2;
    let failed = false;

    // How many of the reports counted are of the part named apart.
    const of = (parts, part) => (parts ? ", di cui " + parts + " " + part : "");
    for (const [kind, entry] of [...issues].sort(
      ([a], [b]) => priority(a) - priority(b),
    )) {
      const { count, total, examples, groups, part, parts } = entry;
      const level = ["ERRORE", "AVVISO", "INFO"][priority(kind)];

      // One category on request; errors always show, since they block.
      if (only && !kind.includes(only) && !errors.has(kind)) continue;
      if (errors.has(kind)) failed = true;
      if (line && !count && !errors.has(kind)) continue;
      const amount =
        bounds || line
          ? count + (line ? " alla riga " + line : " in zona") + " su " + total
          : count;

      // With --all and no groups, every example on its own line.
      const sample =
        examples.length && !all && !line
          ? " (" + examples.join(" | ") + ")"
          : "";
      const meaning = meanings[kind] ? " · " + meanings[kind] : "";
      lines.push(
        level + " " + kind + ": " + amount + of(parts, part) + meaning + sample,
      );
      if (all || line)
        for (const example of examples) lines.push("  " + example);
      const ranked = [...groups];
      if (!sorted.has(kind)) ranked.sort((a, b) => b[1].count - a[1].count);

      // Only the automatic changes are cut short: a warning left out may be a
      // defect missed.
      const shown = all || level !== "INFO" ? ranked.length : 12;
      for (const [key, group] of ranked.slice(0, shown))
        lines.push(
          "  " +
            key +
            "  ×" +
            unit(kind, group.points, group.count) +
            of(group.parts, part) +
            "  " +
            group.example +
            (group.last ? ", l'ultimo " + group.last : ""),
        );
      if (ranked.length > shown)
        lines.push("  … altri " + (ranked.length - shown) + " gruppi (--all)");
    }

    // Silence could also come from the wrong line or category.
    if ((only || line) && !lines.length)
      lines.push(
        "Nessuna segnalazione" +
          (only ? " in «" + only + "»" : "") +
          (line ? " alla riga " + line : "") +
          (line && draws && !draws(line) ? ", che non disegna niente" : ""),
      );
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
    diagnostics({ bounds, groups, all, only, line }, issues, locate);
  const total = (kind) => issues.get(kind)?.total ?? 0;
  return { report, reportPiece, finish, forSave, total };
}

const help = `node tools/worlds/<mondo>.js [FILE.TXT] [--groups] [--all] [--only categoria] [--line riga] [--bounds xMin xMax zMin zMax]
Genera il mondo, lo verifica e lo scrive nel file indicato. Senza file lo verifica soltanto. Per aggiornare il mondo pubblicato indica il suo TXT in docs/worlds.
Le segnalazioni escono su stderr, con tre esempi per categoria. Le opzioni ne scelgono altre, INFO sulle modifiche automatiche comprese:
--groups   Raggruppa ogni categoria per righe del generatore, con un esempio per gruppo: dal più numeroso, i pezzi compenetrati dal più immerso. Delle INFO mostra i primi 12 gruppi.
--all      Con --groups mostra tutti i gruppi anche delle INFO; senza, tutti gli esempi, uno per riga.
--only     Mostra solo le categorie che contengono il testo indicato, ad esempio --only "quasi sepolti" o --only collassati. Gli errori restano sempre visibili.
--line     Mostra solo ciò che è disegnato dalla riga indicata del generatore, con tutti gli esempi, e i pezzi compenetrati che entrano in ciò che disegna. Per i pezzi compenetrati aggiunge il dettaglio: dove sta il pezzo, dove quelli in cui entra, il comando che li mostra evidenziati in wireframe e i triangoli quasi sepolti, uno per uno. Li elenca anche per i quasi sepolti, quando un pezzo ne ha più di uno.
--bounds   Include spigoli, triangoli e interi pezzi a due facce con tutti i vertici nel rettangolo X/Z (metri, estremi inclusi).
Ogni esempio indica le righe del generatore che hanno disegnato il poligono (file:riga funzione ← chiamanti) e, dopo «con», quelle del solido o della faccia con cui interagisce.
I totali e gli errori bloccanti riguardano sempre il mondo intero.
Esempio: node tools/worlds/aryan.js --groups --bounds -20 20 40 80
Esempio inventato, con la risposta:
         node tools/worlds/mondo.js /tmp/MONDO.TXT --only "pezzi compenetrati" --line 40
         AVVISO pezzi compenetrati: 1 alla riga 40 su 12 · …
           1,0,5 → 1.2,0,5 → 1.1,3,5.1 · diviso tra 2 pezzi (25%, 10%) · 35% del volume · mondo.js:lamp ← 40 dentro well ← 30 e well ← 31
             ingombro da 1,0,5 a 1.2,3,5.2
             dentro un pezzo da 0,0,4 a 2,0.75,6
             dentro un pezzo da -0.1,0.75,3.9 a 2.1,1.05,6.1
             vista: node tools/render.js /tmp/MONDO.TXT vista.png …`;

// Reads the command line of a generator: the options select the reports, and
// what is left is the file to write, if any.
export function readCommand(args = process.argv.slice(2)) {
  showHelp(help);
  let file;
  args = [...args];
  while (args.length) {
    const flag = args.shift();
    if (flag === "--groups" && !options.groups) options.groups = true;
    else if (flag === "--all" && !options.all) options.all = true;
    else if (flag === "--only" && !options.only && args.length)
      options.only = args.shift();
    else if (flag === "--line" && !options.line && /^\d+$/.test(args[0]))
      options.line = args.shift();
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
    } else if (!flag.startsWith("-") && !file) file = flag;
    else throw Error("Opzione sconosciuta o ripetuta: " + flag + "\n" + help);
  }
  return file;
}
