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
  const { Poligoni } = Engine(
    input,
    { video() {}, ChangePal() {} },
    {},
  ).state();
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
  assert.match(run(), /AVVISO allineati: 1/);
});

test("Edges walked twice in the same direction or by three faces are errors", (t) => {
  const { run } = fixture(t, "inverted");
  assert.throws(run, /ERRORE invertiti: 1/);
  assert.throws(fixture(t, "nonManifold").run, /ERRORE condivisi: 1/);
});

test("Closed double-sided shapes must be remodelled as solids", (t) => {
  const { run } = fixture(t, "doubleBox");
  assert.throws(run, /ERRORE doppi chiusi: 12/);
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
  for (const kind of ["coincidenti", "interni"]) {
    const line = report
      .split("\n")
      .find((line) => line.startsWith("INFO " + kind + ":"));
    assert.equal(line.split(" | ").length, 3);
    assert.equal(line.match(/→/g).length, 6);
  }
  assert.doesNotMatch(report, /AVVISO/);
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
  assert.match(report, /INFO convertiti a una faccia: 2 \(.*→/);
  assert.doesNotMatch(report, /AVVISO|INFO doppi:/);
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
  assert.doesNotMatch(run(), /AVVISO|INFO doppi:/);
});

test("An empty model after rounding is rejected before writing", (t) => {
  const { run } = fixture(t, "collapsed");
  assert.throws(run, /senza triangoli validi/);
});

test("Local coordinates reach the shading hook before TXT rounding and Y inversion", (t) => {
  const model = createModel({
    decimals: 3,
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
  assert.deepEqual(lines.slice(2, 5), ["3,-1.235,20", "3,-1,21", "3,-2,20"]);
  assert.equal(lines[5], "0,1,2,18,52,86,2");
});

test("An arch facing its wall remains supported after winding correction", (t) => {
  const { file, run } = fixture(t, "reversedArch");
  const log = run();
  assert.match(log, /INFO appoggiati: 14 /);
  assert.match(log, /INFO riorientati: 12 \(.*→/);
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

test("A millimetre of overhang or clearance keeps both triangles", (t) => {
  for (const name of ["overhang", "gap"])
    assert.match(fixture(t, name).run(), /interni: 0,/);
});

test("A thin overlap reaches geometric containment during save", (t) => {
  const { run } = fixture(t, "thinOverlap");
  assert.match(run(), /interni: 12,.*triangoli: 12$/);
});

test("A tiled floor closes a world across T-junctions without extra triangles", (t) => {
  assert.equal(fixture(t, "tiledRoom").save().at(-1), 14);
});

test("An overhanging floor closes the walls only in the analysis copy", (t) => {
  assert.equal(fixture(t, "overhangingRoom").save().at(-1), 12);
});

for (const name of ["brokenRoom", "missingFloor", "overflowGap", "falseBottom"])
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
    /AVVISO quasi appoggiati: 2 .*copertura 99\.875% · residuo 0\.02 m²/,
  );
  assert.match(log, /INFO convertiti a due facce: 2 \(.*→/);
  for (const line of readFileSync(file, "utf8").trim().split("\n").slice(-2))
    assert.match(line, /,2$/);
});

test("An almost buried triangle remains in the TXT", (t) => {
  const log = fixture(t, "almostBuried").run();
  assert.match(log, /AVVISO quasi sepolti: 1 /);
  assert.match(log, /triangoli: 13/);
});

test("An almost supported opening is still open", (t) => {
  const log = fixture(t, "almostClosed").run();
  assert.match(log, /AVVISO quasi chiusi: 1 .*copertura 99\.500%/);
  assert.match(log, /AVVISO aperti/);
});

test("Clearly unsupported and fully covered geometry need no near warning", (t) => {
  for (const name of ["boxAndPanel", "supportedRelief"])
    assert.doesNotMatch(fixture(t, name).run(), /quasi/);
});

test("Repeated corners in a surviving fan are counted separately", (t) => {
  const model = createModel();
  model.poly(0xffffff, [0, 0, 1], [1, 0, 1], [1, 0, 1], [0, 1, 1]);
  const report = fixture(t, model).run();
  assert.match(
    report,
    /poligoni collassati scartati: 0, triangoli con vertici ripetuti scartati: 1/,
  );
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
