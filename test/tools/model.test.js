import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createFixture, pavilion } from "../fixtures/models.js";
import { createModel } from "../../tools/model.js";
import { Engine } from "../../docs/engine/engine.js";

function fixture(t, source) {
  const model = typeof source === "string" ? createFixture(source) : source;
  const dir = mkdtempSync(join(tmpdir(), "model-check-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "TEST.TXT");
  const log = t.mock.method(console, "error", () => {});

  const save = () => model.save(file);
  return {
    file,
    save,
    run() {
      save();
      return log.mock.calls.at(-1).arguments[0];
    },
  };
}

test("Generated models share vertices and keep double-sided faces", (t) => {
  const { file, save } = fixture(t, "boxAndPanel");
  assert.deepEqual(save(), [3, 1024, 768, 520, 2, 12, 14]);

  const lines = readFileSync(file, "utf8").trim().split("\n");
  const flags = lines.slice(2 + 12).map((l) => +l.split(",")[6]);
  assert.deepEqual(flags.slice(12), [2, 2]);
  assert.ok(flags.slice(0, 12).every((f) => f === 0 || f === 1));

  // The flags written by save leave the generator's winding untouched.
  const input = lines
    .join("\n")
    .split(/[\s,]+/)
    .map(Number);
  const { Poligoni } = Engine(input, { video() {} }, {}).state();
  lines.slice(2 + 12).forEach((l, i) => {
    assert.equal(Poligoni[i].Punto1, +l.split(",")[0]);
  });
});

test("Invalid geometry cannot overwrite an existing TXT", (t) => {
  const { file, run } = fixture(t, "collinear");
  writeFileSync(file, "original");
  assert.throws(run, /ERRORE degeneri: 1/);
  assert.equal(readFileSync(file, "utf8"), "original");
});

test("A collinear fan edge is reported without deleting the polygon", (t) => {
  const { run } = fixture(t, "fan");
  assert.match(
    run(),
    /AVVISO allineati: 1 \(.*il primo vertice è in linea con altri due · ventaglio da 0,1,20/,
  );
});

test("Edges walked twice in the same direction or by three faces are errors", (t) => {
  const { run } = fixture(t, "inverted");
  assert.throws(run, /ERRORE invertiti: 1/);
  assert.throws(fixture(t, "nonManifold").run, /ERRORE condivisi: 1/);
});

test("A closed double-sided shape becomes a one-sided solid", (t) => {
  const double = fixture(t, "doubleBox");
  assert.match(double.run(), /INFO convertiti a una faccia: 12 /);
  const single = fixture(t, "singleBox");
  single.run();
  assert.equal(
    readFileSync(double.file, "utf8"),
    readFileSync(single.file, "utf8"),
  );
});

test("A solid turned inside out is turned round unless the eye is inside", (t) => {
  const { file, run } = fixture(t, "insideOutBox");
  const log = run();
  assert.match(log, /riorientati: 12,/);
  assert.match(log, /· solido chiuso al rovescio/);
  const lines = readFileSync(file, "utf8").trim().split("\n");
  const points = lines.slice(2, 10).map((l) => l.split(",").map(Number));
  let volume = 0;
  for (const f of lines.slice(10).map((l) => l.split(",").map(Number))) {
    const [a, b, c] = f.slice(0, 3).map((k) => points[k]);
    volume +=
      a[0] * (b[1] * c[2] - b[2] * c[1]) +
      a[1] * (b[2] * c[0] - b[0] * c[2]) +
      a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  assert.ok(volume > 0);

  // Seen from within, as a room round the eye, it stays as drawn.
  const room = createFixture("insideOutRoom", { eye: [0, 1, 0] });
  assert.match(fixture(t, room).run(), /riorientati: 0,/);
});

test("A closed piece is wound outwards whatever its drawn sides", (t) => {
  const corners = [
    [0, 0, 20],
    [2, 0, 20],
    [0, 0, 22],
    [0, 2, 20],
  ];
  const tetrahedron = (turned) => {
    const model = createModel();
    model.doubleSided(() =>
      [
        [0, 1, 2],
        [0, 3, 1],
        [0, 2, 3],
        [1, 3, 2],
      ].forEach((f, i) =>
        model.poly(
          0xffffff,
          ...(turned[i] ? f.toReversed() : f).map((k) => corners[k]),
        ),
      ),
    );
    return fixture(t, model);
  };

  // Each edge walked once each way, with the positive volume of box().
  for (const turned of [
    [0, 0, 0, 0],
    [1, 0, 1, 0],
    [1, 1, 1, 1],
  ]) {
    const { file, run } = tetrahedron(turned);
    assert.doesNotMatch(run(), /AVVISO|doppi/);
    const lines = readFileSync(file, "utf8").trim().split("\n");
    const points = lines.slice(2, 6).map((l) => l.split(",").map(Number));
    const faces = lines.slice(6).map((l) => l.split(",").map(Number));
    const walks = new Set();
    let volume = 0;
    for (const f of faces) {
      for (let k = 0; k < 3; k++) walks.add(f[k] + ">" + f[(k + 1) % 3]);
      const [a, b, c] = f.slice(0, 3).map((k) => points[k]);
      volume +=
        a[0] * (b[1] * c[2] - b[2] * c[1]) +
        a[1] * (b[2] * c[0] - b[0] * c[2]) +
        a[2] * (b[0] * c[1] - b[1] * c[0]);
    }
    assert.equal(walks.size, 12);
    assert.ok(volume > 0);
  }
});

test("An open relief needs a support behind its rim", (t) => {
  const { run } = fixture(t, "relief");
  assert.match(run(), /AVVISO aperti: 4/);
  assert.doesNotMatch(fixture(t, "supportedRelief").run(), /AVVISO aperti/);
});

test("Touching boxes and enclosed geometry report removals without false gaps", (t) => {
  const { run } = fixture(t, "touching");
  const report = run();
  assert.match(report, /coincidenti: 4, interni: 12/);
  assert.match(
    report,
    /INFO coincidenti: 4 \(.*· a contatto con una faccia opposta/,
  );
  for (const kind of ["coincidenti", "interni"]) {
    const line = report
      .split("\n")
      .find((line) => line.startsWith("INFO " + kind + ":"));
    assert.equal(line.split(" | ").length, 3);
    assert.equal(line.match(/→/g).length, 6);
  }
  assert.doesNotMatch(report, /AVVISO/);
});

test("Vertices left only by removed faces are not written", (t) => {
  const { file, run } = fixture(t, "touching");
  const report = run();
  const lines = readFileSync(file, "utf8").trim().split("\n");
  const [nv, nf] = lines[1].split(",").map(Number);
  const used = new Set(
    lines.slice(2 + nv).flatMap((l) => l.split(",").slice(0, 3).map(Number)),
  );
  assert.equal(lines.length, 2 + nv + nf);
  assert.equal(used.size, nv);
  assert.ok(Math.max(...used) < nv);
  assert.match(report, new RegExp("vertici: " + nv + ","));
});

test("A buried chimney base leaves a supported opening", (t) => {
  const { run } = fixture(t, "chimney");
  const report = run();
  assert.match(report, /interni: 2/);
  assert.doesNotMatch(report, /AVVISO aperti/);
});

test("A supported double-sided panel becomes single-sided before validation", (t) => {
  const { run } = fixture(t, "supportedPanel");
  const report = run();
  assert.match(
    report,
    /INFO convertiti a una faccia: 2 \(.*· appoggiato: un lato non si vede mai/,
  );
  assert.doesNotMatch(report, /AVVISO/);
});

test("A panel hanging off its wall is drawn on both sides", (t) => {
  assert.match(
    fixture(t, "hangingPanel").run(),
    /AVVISO decorazioni staccate: 1 · piane, .* \(.* · a 10 cm \(massimo 2\) da ciò che ha dietro/,
  );
});

test("A panel over a joint too deep for it says it is laid only in part", (t) => {
  const model = createModel();
  model.box(0, 0, 20, 4, 4, 2, 1, 2, 3);

  // The slabs leave a joint between them, off the middle of the panel.
  model.poly(
    4,
    [-1.5, 0.5, 18.98],
    [0.2, 0.5, 18.98],
    [0.2, 2.5, 18.98],
    [-1.5, 2.5, 18.98],
  );
  model.poly(
    4,
    [0.3, 0.5, 18.98],
    [1.5, 0.5, 18.98],
    [1.5, 2.5, 18.98],
    [0.3, 2.5, 18.98],
  );
  model.panel(0, 1, 18.97, 1, 1, 5);
  assert.match(
    fixture(t, model).run(),
    /AVVISO decorazioni staccate: 1 .* · solo in parte entro 2 cm da ciò che ha dietro/,
  );
});

test("The background takes open sheets, past the model or on one another", (t) => {
  const model = createModel();
  model.box(0, 0, 10, 4, 4, 2, 1, 2, 3);
  model.background(() => {
    model.disk(0, 2, 18.5, 1, 4, 12);
    model.disk(0, 2, 18.49, 0.5, 5, 12);
  });
  assert.doesNotMatch(fixture(t, model).run(), /sfondi non validi/);
});

test("The background refuses sheets with the model behind, solids and double-sided sheets", (t) => {
  for (const [draw, reason] of [
    [(m) => m.panel(0, 1, 18.99, 1, 1, 4), "ha dietro, a 1 cm, "],
    [(m) => m.panel(0, 1, 5.5, 1, 1, 4), "ha dietro, a 13.5 m, "],

    // The box is far from the centre of both triangles, behind or through.
    [(m) => m.panel(0, 1, 5.5, 40, 30, 4), "ha dietro, a 13.5 m, "],
    [(m) => m.panel(0, 1, 20, 40, 30, 4), "attraversato, fino a 1 m, da "],
    [(m) => m.box(0, 0, 10, 1, 1, 1, 4, 4, 4), "volume chiuso di 12 triangoli"],
    [(m) => m.doubleSided(() => m.panel(0, 1, 10, 1, 1, 4)), "a due facce"],
  ]) {
    const model = createModel();
    model.box(0, 0, 20, 4, 4, 2, 1, 2, 3);
    model.background(() => draw(model));
    assert.throws(
      () => fixture(t, model).run(),
      (error) =>
        /ERRORE sfondi non validi: 1/.test(error.message) &&
        error.message.includes(reason),
    );
  }
});

// A room of ground and sky round the eye, 40 m wide and 30 high.
function world(eye = [0, 2, 0]) {
  const model = createModel({ eye });
  const [a, b, c, d] = [
    [-20, -20],
    [20, -20],
    [20, 20],
    [-20, 20],
  ];
  const at = ([x, z], y) => [x, y, z];
  model.boundary(() => {
    model.poly(1, at(a, 0), at(b, 0), at(c, 0), at(d, 0));
    model.unlit(() => {
      model.poly(2, at(a, 30), at(d, 30), at(c, 30), at(b, 30));
      for (const [p, q] of [
        [a, b],
        [b, c],
        [c, d],
        [d, a],
      ])
        model.poly(3, at(p, 0), at(p, 30), at(q, 30), at(q, 0));
    });
  });
  return model;
}

test("The sky, the background and what shines are written as unlit", (t) => {
  const model = world();
  model.background(() => model.panel(0, 5, 19, 2, 2, 4));
  model.box(0, 0, 10, 1, 1, 1, 5, 5, 5);
  model.unlit(() => model.box(4, 0, 10, 1, 1, 1, 6, 6, 6));
  const { file, save } = fixture(t, model);
  const [, , , , , vertices] = save();
  const flags = new Map();
  for (const line of readFileSync(file, "utf8")
    .trim()
    .split("\n")
    .slice(2 + vertices)) {
    const [, , , , , color, flag] = line.split(",").map(Number);
    flags.set(color, (flags.get(color) ?? new Set()).add(flag > 3));
  }
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6].map((color) => [...flags.get(color)]),
    [[false], [true], [true], [true], [false], [true]],
  );
});

test("The background tells the sky from the ground, wherever the eye is", (t) => {
  // Leaning back, the mountain has the ground behind its foot.
  const mountain = (m) => m.poly(4, [-5, 0, 12], [5, 0, 12], [0, 9, 18]);
  const flat = (y) => (m) =>
    m.poly(4, [-1, y, 8], [1, y, 8], [1, y, 9], [-1, y, 9]);
  const star = (z) => (m) => m.panel(0, 10, z, 1, 1, 4);

  // Cut by the sky, it has every corner beyond it, but not its centre.
  const cutMountain = (m) =>
    m.poly(4, [-24, -1, 19], [-10, -1, 19], [-20.1, 20, 19]);
  for (const [draw, reason, warning] of [
    [mountain],
    [cutMountain],
    [star(19.99)],
    [star(21), "oltre il cielo"],
    [flat(0.01), "appoggiato a terreno o acqua, a 1 cm"],
    [flat(0.02), "appoggiato a terreno o acqua, a 2 cm"],
    [flat(0.15), null, /AVVISO sfondi vicini al suolo: 1 .* · a 15 cm da/],
    [flat(0.5)],
  ])
    for (const eye of [
      [0, 2, 0],
      [0, 25, -15],
    ]) {
      const model = world(eye);
      model.background(() => draw(model));
      const { run } = fixture(t, model);
      if (reason) assert.throws(run, (error) => error.message.includes(reason));
      else {
        const log = run();
        assert.doesNotMatch(log, /sfondi non validi/);
        if (warning) assert.match(log, warning);
        else assert.doesNotMatch(log, /sfondi vicini al suolo/);
      }
    }
});

test("A panel too far off its wall to be a decoration says how far it is", (t) => {
  const model = createModel();
  model.box(0, 0, 20, 4, 4, 2, 1, 2, 3);
  model.panel(0, 1, 18.5, 1, 1, 4);
  assert.match(
    fixture(t, model).run(),
    /INFO convertiti a due facce: 2 .*· a 50 cm da un altro pezzo/,
  );
});

test("A door that ends on the same line as its frame is laid on it", (t) => {
  const log = fixture(t, "doorsOnFrames").run();
  assert.doesNotMatch(log, /AVVISO/);
  assert.match(log, /convertiti a due facce: 0,/);
});

test("A chain of overlapping boxes loses both buried bases in one pass", (t) => {
  const { run } = fixture(t, "chain");
  const report = run();
  assert.match(report, /interni: 4,/);
  assert.match(report, /triangoli: 32$/);
  assert.doesNotMatch(report, /AVVISO aperti/);
});

test("Intentional background edges do not produce gap warnings", (t) => {
  const { run } = fixture(t, "backdrop");
  assert.doesNotMatch(run(), /AVVISO/);
});

test("An empty model after rounding is rejected before writing", (t) => {
  const { run } = fixture(t, "collapsed");
  assert.throws(run, /senza triangoli validi/);
});

test("Local coordinates reach the shading hook before TXT rounding and Y inversion", (t) => {
  const model = createModel({
    shadePolygon(color, points) {
      assert.deepEqual(points[0], [3, 1.23456, 20]);
      return color + 1;
    },
  });
  const { file, save } = fixture(t, model);
  model.local(3, 20, Math.PI / 2, () =>
    model.poly(0x123455, [0, 1.23456, 0], [1, 1, 0], [0, 2, 0]),
  );
  save();
  const lines = readFileSync(file, "utf8").trim().split("\n");
  assert.deepEqual(lines.slice(2, 5), ["3,-1.2346,20", "3,-1,21", "3,-2,20"]);
  assert.equal(lines[5], "0,1,2,18,52,86,2");
});

test("A whole piece never seen is counted apart from the faces inside", (t) => {
  assert.match(
    fixture(t, "boxInBox").run(),
    /INFO pezzi nascosti: 1 \(.*12 triangoli\)/,
  );
});

test("A piece left open with no open edge is no solid, and says so", (t) => {
  const log = fixture(t, "openTower").run();
  assert.match(log, /AVVISO pezzi non chiusi: 1 \(.*10 triangoli\)/);
  assert.doesNotMatch(log, /AVVISO aperti/);
});

test("A rim that cannot be capped says why", (t) => {
  assert.match(
    fixture(t, "openCorner").run(),
    /AVVISO pezzi non chiusi: 1 \(.*8 triangoli · apertura non piana/,
  );
});

test("An opening off its plane by rounding alone still closes", (t) => {
  assert.doesNotMatch(
    fixture(t, "rotatedDormer").run(),
    /AVVISO (?!pezzi compenetrati)/,
  );
});

test("A sunken piece no generator drew is told by its corners alone", (t) => {
  assert.match(
    fixture(t, "rotatedDormer").run(),
    /AVVISO pezzi compenetrati: 1 .* · 36% del volume\)/,
  );
});

test("Two solids whose rims run side by side on one line both close", (t) => {
  const log = fixture(t, "rockByHouse").run();
  assert.match(log, /INFO pezzi nascosti: 1 \(.*12 triangoli/);
  assert.doesNotMatch(log, /AVVISO (?!pezzi compenetrati)/);
  assert.match(
    fixture(t, "stonesByHouse").run(),
    /AVVISO pezzi non chiusi: \d+ \(.*bordi sovrapposti lungo una retta attorno a 0,-3,/,
  );
});

test("Openings on different planes are each closed by their own support", (t) => {
  const log = fixture(t, "cappedTower").run();
  assert.doesNotMatch(log, /pezzi non chiusi|AVVISO aperti/);
  assert.match(log, /INFO pezzi nascosti: 1 \(.*12 triangoli\)/);
});

test("A strip past the plane of a concave edge is still inside", (t) => {
  assert.match(
    fixture(t, "stripInCorner").run(),
    /INFO interni: 1, di cui 1 in poligoni interi \(/,
  );
  assert.match(fixture(t, "ledgeOnCorner").run(), /, interni: 0,/);
});

test("A double-sided face hides an overlap behind a surface in front", (t) => {
  assert.match(fixture(t, "wallOverBlock").run(), /AVVISO sovrapposti/);
  assert.doesNotMatch(fixture(t, "screenedWall").run(), /sovrapposti/);
});

test("A triangle drawn twice by two polygons says so", (t) => {
  assert.match(
    fixture(t, "sharedTriangle").run(),
    /INFO coperti: 1 \(.*lo stesso triangolo disegnato due volte/,
  );
});

test("A fan that folds back over a concave outline is a warning", (t) => {
  const model = createModel();
  model.poly(0x808080, [0, 0, 0], [4, 0, 0], [4, 0, 4], [2, 0, 1], [0, 0, 4]);
  const log = fixture(t, model).run();
  assert.match(
    log,
    /AVVISO ventagli ripiegati: 1 \(.*triangolo ripiegato di 2 m² · ventaglio da 0,0,0/,
  );
});

test("An arch facing its wall remains supported after winding correction", (t) => {
  const { file, run } = fixture(t, "reversedArch");
  const log = run();
  assert.doesNotMatch(log, /appoggiati:/);
  assert.match(log, /INFO riorientati: 12 \(.*· supporto dal lato visibile/);
  assert.doesNotMatch(log, /AVVISO aperti/);
  const faces = readFileSync(file, "utf8").trim().split("\n").slice(-12);
  assert.ok(faces.every((line) => line.split(",")[6] !== "2"));
});

test("A flush column loses only its base, leaving both support triangles intact", (t) => {
  const { file, run } = fixture(t, "flushBase");
  assert.match(run(), /interni: 2,/);
  const lines = readFileSync(file, "utf8").trim().split("\n");
  assert.equal(lines[1], "16,22");
  const faces = lines
    .slice(18)
    .map((line) => line.split(",").slice(0, 3).map(Number));
  assert.equal(faces.filter((face) => face.every((i) => i < 8)).length, 12);
});

test("A millimetre of clearance keeps both triangles, one of overhang only what shows", (t) => {
  assert.match(fixture(t, "gap").run(), /interni: 0,/);
  assert.match(fixture(t, "overhang").run(), /interni: 1,/);
});

test("A thin overlap reaches geometric containment during save", (t) => {
  const { run } = fixture(t, "thinOverlap");
  assert.match(run(), /interni: 12,.*triangoli: 12$/);
});

test("A tiled floor closes a world across T-junctions without extra triangles", (t) => {
  assert.equal(fixture(t, "tiledRoom").save().at(-1), 14);
});

test("An overhanging floor or ceiling closes the walls only in the analysis copy", (t) => {
  assert.equal(fixture(t, "overhangingRoom").save().at(-1), 12);
  assert.equal(fixture(t, "overhangingCeiling").save().at(-1), 12);
});

test("Coplanar faces are drawn in file order: covered ones are left out", (t) => {
  assert.match(
    fixture(t, "overlappingPanels").run(),
    /AVVISO sovrapposti: 2 \(.*sovrapposizione 1\.5 m² con 2 facce · attorno a 0\.5,2,20 · coperto dall'altro.*0\.5 m²/,
  );
  assert.doesNotMatch(fixture(t, "adjacentPanels").run(), /sovrapposti/);
  assert.match(fixture(t, "crossingBoxes").run(), /AVVISO sovrapposti/);
  assert.doesNotMatch(fixture(t, "boxesOverFloor").run(), /sovrapposti/);
  const covered = fixture(t, "coveredPanel").run();
  assert.match(covered, /coperti: 2,.*triangoli: 2$/);
  assert.match(
    covered,
    /INFO coperti: 2 \(.*· coperto da facce sullo stesso piano/,
  );
  assert.match(
    covered,
    /INFO convertiti a due facce: 2 · piani, senza niente .*· niente entro 1 m/,
  );
  const offset = fixture(t, "offsetPanel").run();
  assert.match(offset, /coperti: 0,.*triangoli: 4$/);
  assert.match(offset, /AVVISO sovrapposti: 2 /);
  const decal = fixture(t, "decalPanel").run();
  assert.match(decal, /coperti: 0,.*triangoli: 4$/);
  assert.match(decal, /AVVISO sovrapposti: 2 /);

  // Two halves of a leaf fanned from one corner share a triangle.
  assert.match(fixture(t, "sharedFan").run(), /coperti: 1,.*triangoli: 3$/);
});

test("Beyond the world shell lies a solid that hides and closes", (t) => {
  assert.match(fixture(t, "buriedColumn").run(), /interni: 2,.*triangoli: 22$/);
  assert.doesNotMatch(fixture(t, "openColumn").run(), /AVVISO/);

  // Under the floor that overhangs the walls lies the outside too.
  assert.match(
    fixture(t, "underOverhang").run(),
    /interni: 12,.*triangoli: 12$/,
  );
});

for (const name of [
  "brokenRoom",
  "missingFloor",
  "overflowGap",
  "falseBottom",
  "shortCeiling",
])
  test("World validation precedes writing: " + name, (t) => {
    const { file, save } = fixture(t, name);
    writeFileSync(file, "original");
    assert.throws(save, /involucro aperto/);
    assert.equal(readFileSync(file, "utf8"), "original");
  });

test("A centimetre of overhang on each side warns without changing the trim", (t) => {
  const { run, file } = fixture(t, "overhangingTrim");
  const log = run();
  assert.match(
    log,
    /AVVISO quasi appoggiati: 2 .*copertura del pezzo 99\.875% · residuo 0\.02 m²/,
  );
  assert.match(log, /INFO convertiti a due facce: 2 · .* \(.*→/);
  for (const line of readFileSync(file, "utf8").trim().split("\n").slice(-2))
    assert.match(line, /,2$/);
});

test("An almost buried triangle remains in the TXT", (t) => {
  const log = fixture(t, "almostBuried").run();
  assert.match(log, /AVVISO quasi sepolti: 1 .*copertura del triangolo 99\./);
  assert.match(log, /triangoli: 13/);
});

test("An almost supported opening is still open", (t) => {
  const log = fixture(t, "almostClosed").run();
  assert.match(
    log,
    /AVVISO quasi chiusi: 1 .*copertura dell'apertura 99\.500%/,
  );
  assert.match(log, /AVVISO aperti/);
});

test("Clearly unsupported and fully covered geometry need no near warning", (t) => {
  for (const name of ["boxAndPanel", "supportedRelief"])
    assert.doesNotMatch(fixture(t, name).run(), /quasi/);
});

test("A repeated corner is left out before the fan and the shading", (t) => {
  const model = createModel({
    shadePolygon: (color, points) => (points.length === 3 ? color : 0),
  });
  model.poly(0xffffff, [0, 0, 1], [1, 0, 1], [1, 0, 1], [0, 1, 1]);
  const { file, run } = fixture(t, model);
  const report = run();
  assert.match(
    report,
    /poligoni collassati scartati: 0, vertici ripetuti tolti: 1, triangoli con vertici ripetuti scartati: 0/,
  );
  assert.match(readFileSync(file, "utf8"), /,255,255,255,/);
});

test("A narrow uncovered seam around a closed lid blocks export", (t) => {
  const { run, file } = fixture(t, pavilion(0.09));
  writeFileSync(file, "original");
  assert.throws(run, /ERRORE fessure: 1 .*0\.0900 m/);
  assert.equal(readFileSync(file, "utf8"), "original");
});

test("Aligned rims, a bridging trim and a wide opening are allowed", (t) => {
  for (const model of [pavilion(0), pavilion(0.09, true), pavilion(0.5)])
    assert.doesNotMatch(fixture(t, model).run(), /fessure/);
});
