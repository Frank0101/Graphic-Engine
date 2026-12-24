import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { diagnostics } from "../../tools/diagnostics.js";
import { command } from "../fixtures/cli.js";

function capture(t, options) {
  const log = t.mock.method(console, "error", () => {});
  const { report, reportPiece, finish } = diagnostics(options);
  return {
    report,
    reportPiece,
    result() {
      finish({ triangoli: 20 });
      return log.mock.calls[0].arguments[0];
    },
  };
}

test("Bounds include the full edge or triangle and preserve global counts", (t) => {
  const { report, result } = capture(t, { bounds: [-2, 2, 0, 4] });
  report("allineati", [-2, 100, 0], [2, 0, 4], [0, 1, 1]);
  report("allineati", [0, 0, 0], [1, 0, 1], [3, 0, 1]);
  report("aperti", [0, 0, 0], [1, 0, -1]);
  const text = result();
  assert.match(text, /allineati: 1 in zona su 2/);
  assert.match(text, /aperti: 0 in zona su 1/);
  assert.doesNotMatch(text, /3,0,1|1,0,-1/);
});

test("Bounds include or exclude a whole piece", (t) => {
  const { reportPiece, result } = capture(t, { bounds: [0, 6, 0, 30] });
  const inside = [
    [1, 0, 20],
    [2, 0, 20],
    [1, 1, 20],
  ];
  reportPiece("quasi appoggiati", [
    inside,
    [
      [2, 0, 20],
      [5, 1, 20],
      [1, 1, 20],
    ],
  ]);
  reportPiece("quasi appoggiati", [
    inside,
    [
      [2, 0, 20],
      [7, 1, 20],
      [1, 1, 20],
    ],
  ]);
  assert.match(result(), /quasi appoggiati: 2 in zona su 4/);
});

test("Errors outside the selected area still block the save", () => {
  const { report, finish } = diagnostics({
    bounds: [0, 1, 0, 1],
    groups: true,
  });
  report("invertiti", [2, 0, 2], [3, 0, 2]);
  assert.throws(() => finish({}), /ERRORE invertiti: 0 in zona su 1/);
});

test("The twelve largest groups are ranked per category after filtering", (t) => {
  const { report, result } = capture(t, {
    groups: true,
    bounds: [-10, 200, 0, 1],
  });
  for (let i = 0; i < 14; i++)
    report("aperti", [8 * i, 0, 0], [8 * i + 1, 0, 0]);
  for (let i = 0; i < 3; i++) report("aperti", [-9, 0, 0], [-1, 0, 0]);
  report("aperti", [-12, 0, 0], [-1, 0, 0]);
  report("allineati", [64, 0, 0], [65, 0, 0], [66, 0, 1]);
  const text = result();
  assert.match(text, /aperti: 17 in zona su 18\n  \[-8,0,0\]  ×3/);
  assert.equal(text.match(/^  \[/gm).length, 13);
  assert.match(text, /\n  … altri 3 gruppi \(--all\)\n/);
  assert.match(text, /allineati: 1 in zona su 1\n  \[64,0,0\]  ×1/);
});

test("With all, every group is listed", (t) => {
  const { report, result } = capture(t, { groups: true, all: true });
  for (let i = 0; i < 14; i++)
    report("aperti", [8 * i, 0, 0], [8 * i + 1, 0, 0]);
  const text = result();
  assert.equal(text.match(/^  \[/gm).length, 14);
  assert.doesNotMatch(text, /altri/);
});

test("Without groups, all lists every example on its own line", (t) => {
  const { report, result } = capture(t, { all: true });
  for (let i = 0; i < 5; i++)
    report("aperti", [8 * i, 0, 0], [8 * i + 1, 0, 0]);
  const text = result();
  assert.match(text, /AVVISO aperti: 5\n/);
  assert.equal(text.match(/^  \d/gm).length, 5);
});

test("A part of the reports is counted apart, in all and in each group", (t) => {
  const { reportPiece, result } = capture(t, { groups: true });
  const t1 = [
    [1, 0, 0],
    [1, 1, 0],
    [1, 0, 1],
  ];
  reportPiece("interni", [t1, t1], "", undefined, "in poligoni interi");
  reportPiece("interni", [t1]);
  const text = result();
  assert.match(text, /INFO interni: 3, di cui 2 in poligoni interi\n/);
  assert.match(text, /×3 triangoli, di cui 2 in poligoni interi /);
});

test("A group names what it counts", (t) => {
  const { report, reportPiece, result } = capture(t, { groups: true });
  const t1 = [
    [1, 0, 0],
    [1, 1, 0],
    [1, 0, 1],
  ];
  report("aperti", [0, 0, 0], [1, 0, 0]);
  reportPiece("interni", [t1, t1]);
  reportPiece("pezzi nascosti", [t1], "12 triangoli");
  const text = result();
  assert.match(text, /×1 spigolo /);
  assert.match(text, /×2 triangoli /);
  assert.match(text, /×1 pezzo /);
});

test("Examples name the generator lines and the other triangle", (t) => {
  const log = t.mock.method(console, "error", () => {});
  const locate = ([[x]]) => "world.js:" + x;
  const { reportPiece, finish } = diagnostics({}, undefined, locate);
  const t1 = [
    [1, 0, 0],
    [1, 1, 0],
    [1, 0, 1],
  ];
  reportPiece("quasi sepolti", [t1], "copertura 99%", [[7, 0, 0], ...t1]);
  reportPiece("quasi sepolti", [t1], "copertura 99%", "oltre l'involucro");
  reportPiece("pezzi non chiusi", [t1], "8 triangoli", [
    [[7, 0, 0], ...t1],
    [[9, 0, 0], ...t1],
    [[7, 1, 0], ...t1],
  ]);
  finish({});
  const text = log.mock.calls[0].arguments[0];
  assert.match(text, /copertura 99% · world\.js:1 · con world\.js:7/);
  assert.match(text, /world\.js:1 · con oltre l'involucro/);
  assert.match(
    text,
    /8 triangoli · world\.js:1 · con world\.js:7 e world\.js:9\)/,
  );
});

test("A shared edge names the other triangles on it", () => {
  const locate = ([[x]]) => "world.js:" + x;
  const { reportPiece, finish } = diagnostics({}, undefined, locate);
  const t1 = [
    [1, 0, 0],
    [1, 1, 0],
    [1, 0, 1],
  ];
  reportPiece("condivisi", [t1.slice(0, 2)], "3 triangoli sullo spigolo", [
    t1,
    [[5, 0, 0], ...t1],
  ]);
  assert.throws(() => finish({}), /spigolo · world\.js:1 · con world\.js:5\)/);
});

test("The CLI explains its options and rejects invalid input before generation", (t) => {
  const { run } = command(t, "diagnostics");
  assert.match(run("--help"), /--groups.*--bounds/);
  assert.throws(() => run("../model"), /diagnostics.js/);
});

test("Groups use the first edge after rounding both ends to centimetres", (t) => {
  const { report, result } = capture(t, { groups: true });
  report("allineati", [7.996, 0, 20], [7.996, 1, 20], [5, 0, 20]);
  report("aperti", [-8.004, 0, 20], [-8.004, 1, 20]);
  const text = result();
  assert.match(text, /allineati: 1\n  \[8,0,16\]  ×1/);
  assert.match(text, /aperti: 1\n  \[-8,0,16\]  ×1/);
});

test("CLI bounds filter the construction reports", (t) => {
  const { file } = command(t, "diagnostics");
  mkdirSync(file("tools/worlds"), { recursive: true });
  writeFileSync(file("package.json"), '{"type":"module"}');
  symlinkSync(
    fileURLToPath(new URL("../../docs", import.meta.url)),
    file("docs"),
    "dir",
  );
  for (const name of ["diagnostics", "model", "solids", "shell"])
    copyFileSync(
      new URL("../../tools/" + name + ".js", import.meta.url),
      file("tools/" + name + ".js"),
    );
  writeFileSync(
    file("tools/worlds/sample.js"),
    `
    import {createModel} from "../model.js";
    const model=createModel();
    const a=[7.996,0,20], b=[7.996,1,20];
    model.doubleSided(()=>{
      model.poly(0x010203,a,b,[5,0,20]);
      model.poly(0x010203,b,a,[10,1,20]);
    });
    model.poly(0x010203,[9,2,20],[9,2,20],[9,3,20]);
    model.poly(0x010203,[20,0,20],[21,0,20],[20,1,20]);
    model.save(process.argv[2]);
    console.log(process.argv[2]);
  `,
  );

  function run(...args) {
    return spawnSync(
      process.execPath,
      [file("tools/diagnostics.js"), "sample", ...args],
      { encoding: "utf8" },
    );
  }
  const partial = run("--bounds", "5", "8", "20", "20", "--groups");
  assert.equal(partial.status, 0, partial.stderr);
  assert.doesNotMatch(partial.stderr, /9,2,20/);
  assert.match(
    partial.stderr,
    /INFO poligoni collassati scartati: 0 in zona su 1/,
  );
  const full = run("--groups", "--bounds", "5", "10", "20", "20");
  assert.equal(full.status, 0, full.stderr);
  assert.match(
    full.stderr,
    /INFO poligoni collassati scartati: 1 in zona su 1\n  sample\.js:\d+  ×1 poligono  9,2,20/,
  );
  assert.match(full.stderr, /INFO vertici ripetuti tolti: 1 in zona su 1/);
  assert.ok(full.stdout.trim() && !existsSync(full.stdout.trim()));

  // Without groups, each example names the generator line that drew it.
  const every = run().stderr;
  assert.match(every, /9,3,20 · sample\.js:\d+/);

  // So does a face drawn after the first report.
  assert.match(every, /convertiti a due facce: 1 .*· sample\.js:\d+/);
  assert.equal(run("--bounds", "10", "5", "20", "20").status, 1);
});

test("Reports are ordered by severity, including automatic changes", () => {
  const { report, finish } = diagnostics();
  for (const kind of ["interni", "quasi sepolti", "invertiti"])
    report(kind, [0, 0, 0], [1, 0, 0]);
  assert.throws(
    () => finish({ riorientati: 2 }),
    /^Error: ERRORE invertiti.*\nAVVISO quasi sepolti.*\nINFO interni.*\nINFO riorientati: 2$/,
  );
});

test("With only, only one category is shown", (t) => {
  const { report, result } = capture(t, { only: "allineati" });
  report("aperti", [0, 0, 0], [1, 0, 0]);
  report("allineati", [64, 0, 0], [65, 0, 0], [66, 0, 1]);
  const text = result();
  assert.match(text, /allineati: 1/);
  assert.doesNotMatch(text, /aperti/);
});

test("With only, part of a name is enough", (t) => {
  const { report, result } = capture(t, { only: "vertici ripetuti" });
  report(
    "triangoli con vertici ripetuti scartati",
    [0, 0, 0],
    [0, 0, 0],
    [1, 0, 0],
  );
  report("allineati", [0, 0, 0], [1, 0, 1], [3, 0, 1]);
  const text = result();
  assert.match(text, /triangoli con vertici ripetuti scartati: 1/);
  assert.doesNotMatch(text, /allineati/);
});
