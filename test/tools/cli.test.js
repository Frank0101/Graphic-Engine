import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { command } from "../fixtures/cli.js";

test("Tool help gives usage and an example without reading or writing models", (t) => {
  for (const name of ["analyze", "compare", "part", "render"]) {
    const { run, file } = command(t, name);
    const help = run("--help");
    assert.ok(help.startsWith(`node tools/${name}.js `));
    assert.ok(help.includes(`Esempio: node tools/${name}.js `));
    assert.deepEqual(readdirSync(file(".")), []);
  }
});

test("A missing model is told in one line", (t) => {
  for (const name of ["analyze", "compare", "part", "render"]) {
    const { run } = command(t, name),
      args = ["manca.txt", "out.png", "0", "0", "0", "0", "0"];
    assert.throws(
      () => run(...args),
      ({ status, stderr }) =>
        status === 1 && stderr === "File non trovato: manca.txt\n",
      name,
    );
  }
});
