import test from "node:test";
import assert from "node:assert/strict";
import { cameraRotation, lightRotation } from "../../docs/engine/trig.js";

test("Camera interpolates between samples, including the short interval before 2π", () => {
  const turn = 2 * Math.PI;
  for (const a of [
    0,
    0.1234,
    1.45,
    Math.PI,
    6.283,
    turn - 0.00009,
    turn,
    turn + 0.00001,
    45 * turn + 0.37,
  ]) {
    for (const angle of [a, -a]) {
      const { sin, cos } = cameraRotation(angle);
      assert.ok(Math.abs(sin - Math.sin(angle)) < 2e-7);
      assert.ok(Math.abs(cos - Math.cos(angle)) < 2e-7);
    }
  }
});

test("All signed light steps preserve the original SINGLE samples", () => {
  for (let i = -45; i <= 45; i++) {
    const { sin, cos } = lightRotation(i);
    assert.equal(sin, Math.fround(Math.sin(i * 0.005)));
    assert.equal(cos, Math.fround(Math.cos(i * 0.005)));
  }
});
