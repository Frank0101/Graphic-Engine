import test from "node:test";
import assert from "node:assert/strict";
import { command } from "../fixtures/cli.js";
import { twoParts } from "../fixtures/geometry.js";

test("Part expands the selected face through adjacent triangles and stops at a separate piece", (t) => {
  const { model, run } = command(t, "part");
  const file = twoParts(model);
  assert.deepEqual(run(file, "0").trim().split("\n"), [
    "#0 0(-1,0,20) 1(1,0,20) 2(1,2,20) 0xff0000 f0",
    "#1 0(-1,0,20) 2(1,2,20) 3(-1,2,20) 0x00ff00 f0",
  ]);
  assert.equal(
    run(file, "2").trim(),
    "#2 4(4,1.5,10) 5(5,2,10) 6(6,1,10) 0x000007 f2",
  );
});
