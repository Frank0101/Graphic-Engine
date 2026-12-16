import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Each published world is exactly what its generator produces.
for (const [world, file] of [
  ["aureval", "AUREVAL.TXT"],
  ["vespro", "VESPRO.TXT"],
  ["neravia", "NERAVIA.TXT"],
  ["nuraxi", "NURAXI.TXT"],
  ["umbra", "UMBRA.TXT"],
  ["ninfea", "NINFEA.TXT"],
  ["albaris", "ALBARIS.TXT"],
  ["brumalia", "BRUMALIA.TXT"],
  ["aryan", "ARYAN.TXT"],
])
  test(`tools/worlds/${world}.js rebuilds ${file}`, () => {
    const out = join(mkdtempSync(join(tmpdir(), "mondo-")), file);
    const script = new URL(`../tools/worlds/${world}.js`, import.meta.url);
    execFileSync(process.execPath, [script.pathname, out]);
    const published = new URL(`../docs/models/${file}`, import.meta.url);
    assert.ok(
      readFileSync(out).equals(readFileSync(published)),
      `${file} differs from its generator`,
    );
  });
