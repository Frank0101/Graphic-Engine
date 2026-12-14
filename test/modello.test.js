import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createModel } from "../tools/modello.js";
import { Engine } from "../docs/src/engine.js";

test("Generated models share vertices and keep double-sided faces", () => {
  const { box, doubleSided, panel, save } = createModel();
  box(0, 0, 20, 4, 4, 4, 0xff0000, 0x00ff00, 0x0000ff);
  doubleSided(() => panel(0, 5, 20, 2, 2, 0xffffff));
  const file = join(mkdtempSync(join(tmpdir(), "modello-")), "TEST.TXT");
  assert.deepEqual(save(file), [3, 1024, 768, 520, 2, 12, 14]);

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
