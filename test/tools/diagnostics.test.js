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

test("Sunken pieces keep the order they come in, the deepest first", (t) => {
  const { reportPiece, result } = capture(t, { groups: true });
  const at = (x) => [
    [x, 0, 0],
    [x, 1, 0],
    [x, 0, 1],
  ];
  reportPiece("pezzi compenetrati", [at(1)], "90% del volume");
  reportPiece("pezzi compenetrati", [at(50)], "40% del volume");
  reportPiece("pezzi compenetrati", [at(50)], "35% del volume");
  assert.match(
    result(),
    /AVVISO pezzi compenetrati: 3 · .*\n.*×1 pezzo .*90%.*\n.*×2 pezzi .*40%/,
  );
});

test("A line of the generator shows all that it drew, and nothing else", (t) => {
  const log = t.mock.method(console, "error", () => {});
  const locate = ([[x]]) => "world.js:" + x + " box ← 90";
  const { reportPiece, finish } = diagnostics({ line: "7" }, undefined, locate);
  const at = (x) => [
    [x, 0, 0],
    [x, 1, 0],
    [x, 0, 1],
  ];
  for (let i = 0; i < 5; i++) reportPiece("interni", [at(7)], "primo\n    poi");
  reportPiece("interni", [at(77)]);
  reportPiece("coperti", [at(8)]);
  finish({});
  const text = log.mock.calls[0].arguments[0];
  assert.match(text, /INFO interni: 5 alla riga 7 su 6\n/);
  assert.equal(
    text.match(/ · primo · world\.js:7 box ← 90\n    poi/g).length,
    5,
  );
  assert.doesNotMatch(text, /77|coperti/);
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

test("The command of a generator explains its options and rejects wrong ones", (t) => {
  const { run, file } = sample(t, posts);
  assert.match(run("--help").stdout, /--groups.*--bounds/);
  for (const args of [["--group"], ["a.txt", "b.txt"], ["--line", "otto"]]) {
    const { status, stderr } = run(...args);
    assert.equal(status, 1);
    assert.match(stderr, /Opzione sconosciuta o ripetuta/);
  }
  assert.ok(!existsSync(file("a.txt")));
});

test("Groups use the first edge after rounding both ends to centimetres", (t) => {
  const { report, result } = capture(t, { groups: true });
  report("allineati", [7.996, 0, 20], [7.996, 1, 20], [5, 0, 20]);
  report("aperti", [-8.004, 0, 20], [-8.004, 1, 20]);
  const text = result();
  assert.match(text, /allineati: 1\n  \[8,0,16\]  ×1/);
  assert.match(text, /aperti: 1\n  \[-8,0,16\]  ×1/);
});

// The first two lines of the worlds below.
const opening = `import { createModel } from "../model.js"; import { readCommand } from "../diagnostics.js";
const file = readCommand(), model = createModel();
`;

// Runs the command on a world of its own, drawn by the code given.
function sample(t, code) {
  const { file } = command(t, "model");
  mkdirSync(file("tools/worlds"), { recursive: true });
  writeFileSync(file("package.json"), '{"type":"module"}');
  symlinkSync(
    fileURLToPath(new URL("../../docs", import.meta.url)),
    file("docs"),
    "dir",
  );
  for (const name of ["cli", "diagnostics", "model", "solids", "shell"])
    copyFileSync(
      new URL("../../tools/" + name + ".js", import.meta.url),
      file("tools/" + name + ".js"),
    );
  writeFileSync(file("tools/worlds/sample.js"), code);
  const run = (...args) =>
    spawnSync(process.execPath, [file("tools/worlds/sample.js"), ...args], {
      encoding: "utf8",
    });
  return { run, file };
}

test("CLI bounds filter the construction reports", (t) => {
  const { run, file } = sample(
    t,
    `${opening}
    const a=[7.996,0,20], b=[7.996,1,20];
    model.doubleSided(()=>{
      model.poly(0x010203,a,b,[5,0,20]);
      model.poly(0x010203,b,a,[10,1,20]);
    });
    model.poly(0x010203,[9,2,20],[9,2,20],[9,3,20]);
    model.poly(0x010203,[20,0,20],[21,0,20],[20,1,20]);
    model.save(file);
  `,
  );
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

  // Without a file the model is only checked; the options may follow it.
  const output = file("sample.txt");
  assert.ok(!existsSync(output));
  assert.equal(run(output, "--groups").status, 0);
  assert.ok(existsSync(output));

  // Without groups, each example names the generator line that drew it.
  const every = run().stderr;
  assert.match(every, /9,3,20 · sample\.js:\d+/);

  // So does a face drawn after the first report.
  assert.match(every, /convertiti a due facce: 1 .*· sample\.js:\d+/);
  assert.equal(run("--bounds", "10", "5", "20", "20").status, 1);
});

// Posts one metre wide and five high round a box three metres high.
const posts = `${opening}function post(x, y, z) {
  model.box(x, y, z, 1, 5, 1, 1, 2, 3);
}
function shrub(x) {
  model.box(x, 0, 40, 2, 2, 2, 1, 2, 3);
  model.box(x + 0.5, 0.5, 40.5, 2, 2, 2, 1, 2, 3);
}
model.box(0, 0, 20, 8, 3, 8, 4, 5, 6);
post(-2, 1, 20);
post(2, 2, 20);
post(2, 3, 18);
post(3.7, 0, 22);
shrub(0);
post(30, 0, 0);
post(30.2, 0, 0);
model.save(file);
`;

test("A piece is told when over 30% of its volume lies in another", (t) => {
  const text = sample(t, posts).run(
    "--groups",
    "--only",
    "compenetrati",
  ).stderr;

  // Two fifths of the first post, a fifth of the second, none of the third,
  // which only stands on the box; the last one goes out of its side.
  const found = [...text.matchAll(/post ← (\d+) dentro (.*?)  .* (\d+)% del/g)];
  assert.deepEqual(
    found.map(([, line, host, share]) => [line, host, +share]),
    [
      ["17", "post ← 16", 80],
      ["14", "10", 48],
      ["11", "10", 40],
    ],
  );
  assert.match(text, /AVVISO pezzi compenetrati: 3 · /);
});

test("One line of the generator tells where its pieces stand", (t) => {
  const { run } = sample(t, posts),
    text = run("--line", "11").stderr;
  assert.match(text, /pezzi compenetrati: 1 alla riga 11 su 3 /);
  assert.match(
    text,
    /40% del volume · sample\.js:post ← 11 dentro 10\n    ingombro da /,
  );
  assert.match(
    text,
    /\n    dentro un pezzo da -4,0,16 a 4,3,24, ne esce di 3 m in alto\n/,
  );
  assert.match(
    text,
    /\n    vista: node .* VWrFrm [\d.]+ --mark -2\.5 -1 19\.5/,
  );
});

test("The side where a piece comes out is the side it is seen from", (t) => {
  const text = sample(t, posts).run("--line", "17").stderr;
  assert.match(text, /ne esce di 20 cm verso x\+\n/);
  assert.match(text, /vista: node .* 37\.2 -2\.5 0 -1\.5708 0 VWrFrm/);
});

test("Without a file the view says that it shows the published world", (t) => {
  const { file, run } = sample(
      t,
      posts.replace(
        "createModel()",
        'createModel({ txt: file, published: "WORLD.TXT" })',
      ),
    ),
    output = file("sample.txt");
  assert.match(
    run("--line", "11").stderr,
    /\n    vista del mondo pubblicato \(.*\): node tools\/render\.js WORLD\.TXT /,
  );
  assert.ok(
    run(output, "--line", "11").stderr.includes(
      "\n    vista: node tools/render.js " + output + " ",
    ),
  );
});

// A roof with its ridge six metres high, and a post out of one slope, lower
// than the ridge.
const roof = `${opening}const [a, b, c, d, e, f] = [[-4, 0, 16], [4, 0, 16], [4, 0, 24], [-4, 0, 24], [-4, 6, 20], [4, 6, 20]];
model.poly(1, b, f, e, a);
model.poly(1, d, e, f, c);
model.poly(1, e, d, a);
model.poly(1, c, f, b);
model.poly(1, d, c, b, a);
model.box(0, 0, 18, 1, 5, 1, 1, 2, 3);
model.save(file);
`;

test("A piece is measured from the slope it comes out of", (t) => {
  const text = sample(t, roof).run("--line", "9").stderr;
  assert.match(text, /60% del volume/);
  assert.match(text, /a 4,6,24, ne esce di 2\.75 m in alto\n/);
});

// A shelf that comes out of a box by a twentieth of its depth: a triangle of
// each long side is almost buried.
const shelf = `${opening}model.box(0, 0, 20, 8, 3, 8, 4, 5, 6);
model.box(3.1, 1, 20, 2, 1, 2, 1, 2, 3);
model.save(file);
`;

test("Almost buried triangles are told with the piece sunk there", (t) => {
  const { run } = sample(t, shelf),
    text = run().stderr;
  assert.match(text, /compenetrati: 1, di cui 1 con triangoli quasi sepolti/);
  assert.match(text, /4 triangoli quasi sepolti · 95% del volume/);
  assert.doesNotMatch(text, /AVVISO quasi sepolti/);

  // One by one, on the line that drew them.
  const each = run("--line", "4").stderr.match(/\n    quasi sepolto .*m² .*/g);
  assert.equal(each.length, 4);
  assert.match(each[0], /4\.1,.* → .* · copertura .* · sample\.js:4$/);
});

// The same box, drawn with its shelf by one function.
const cupboard = shelf
  .replace("model.box(0", "function cupboard() {\nmodel.box(0")
  .replace("model.save", "}\ncupboard();\nmodel.save");

test("In one object they are told by themselves, once a pair", (t) => {
  const { run } = sample(t, cupboard),
    text = run().stderr;
  assert.doesNotMatch(text, /compenetrati/);
  assert.match(
    text,
    /AVVISO quasi sepolti: 1 .*4 triangoli, il meno coperto: copertura/,
  );
  assert.equal(
    run("--line", "5").stderr.match(/\n    quasi sepolto /g).length,
    4,
  );
});

test("A group ordered by severity tells its first and its last", (t) => {
  const { reportPiece, result } = capture(t, { groups: true });
  const piece = [
    [
      [0, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
    ],
  ];
  for (const share of ["99%", "70%", "52%"])
    reportPiece("pezzi compenetrati", piece, share);
  assert.match(result(), /×3 pezzi .* · 99%, l'ultimo 52%/);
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
