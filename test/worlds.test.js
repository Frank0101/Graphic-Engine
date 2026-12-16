import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const concurrency = Math.min(8, availableParallelism());

// Start the slowest generators first so shorter checks can finish alongside them.
const worlds = [
  ["albaris", "ALBARIS.TXT"],
  ["aureval", "AUREVAL.TXT"],
  ["aryan", "ARYAN.TXT"],
  ["ninfea", "NINFEA.TXT"],
  ["vespro", "VESPRO.TXT"],
  ["neravia", "NERAVIA.TXT"],
  ["nuraxi", "NURAXI.TXT"],
  ["umbra", "UMBRA.TXT"],
  ["brumalia", "BRUMALIA.TXT"],
];

describe("Published worlds", { concurrency }, () => {
  for (const [world, file] of worlds)
    test(`tools/worlds/${world}.js rebuilds ${file}`, async () => {
      const directory = await mkdtemp(join(tmpdir(), "mondo-"));
      try {
        const out = join(directory, file);
        const script = new URL(`../tools/worlds/${world}.js`, import.meta.url);
        await run(process.execPath, [fileURLToPath(script), out]);
        const published = new URL(`../docs/models/${file}`, import.meta.url);
        const [generated, expected] = await Promise.all([
          readFile(out),
          readFile(published),
        ]);
        assert.ok(
          generated.equals(expected),
          `${file} differs from its generator`,
        );
      } finally {
        await rm(directory, { recursive: true, force: true });
      }
    });
});
