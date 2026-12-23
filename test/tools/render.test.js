import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { command } from "../fixtures/cli.js";

// The renderer writes unfiltered 8-bit RGB rows in one IDAT chunk.
function readFrame(path) {
  const png = readFileSync(path);
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const width = png.readUInt32BE(16),
    height = png.readUInt32BE(20);
  assert.deepEqual([width, height, png[24], png[25]], [1024, 768, 8, 2]);
  assert.equal(png.toString("ascii", 37, 41), "IDAT");
  const rows = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
  const stride = width * 3 + 1;
  assert.equal(rows.length, stride * height);
  return (x, y) => {
    assert.equal(rows[y * stride], 0);
    return rows.readUIntBE(y * stride + 1 + x * 3, 3);
  };
}

test("Render writes the projected triangle to a PNG and applies camera translation", (t) => {
  const { model, run, file } = command(t, "render");
  const input = model(
    [
      [-2, -2, 10],
      [0, 2, 10],
      [2, -2, 10],
    ],
    [[0, 1, 2, 252, 0, 0, 2]],
  );
  const output = file("frame.png");
  const summary = run(input, output, 0, 0, 0, 0, 0);
  assert.match(
    summary,
    /vertici 3 · triangoli 1 · double-sided 1 .*triangoli BSP 1 · disegnati 1/,
  );
  const still = readFrame(output);
  assert.equal(still(512, 384), 0xfc0000);
  assert.equal(still(304, 384), 0);
  run(input, output, 4, 0, 0, 0, 0, "VSolid");
  const moved = readFrame(output);
  assert.equal(moved(512, 384), 0);
  assert.equal(moved(304, 384), 0xfc0000);
});

test("Render leaves out what lies beyond the distance asked", (t) => {
  const { model, run, file } = command(t, "render");
  const triangle = (z) => [
    [-2, -2, z],
    [0, 2, z],
    [2, -2, z],
  ];
  const input = model(
    [...triangle(10), ...triangle(20)],
    [
      [0, 1, 2, 252, 0, 0, 2],
      [3, 4, 5, 0, 252, 0, 2],
    ],
  );
  const drawn = (...rest) =>
    +run(input, file("frame.png"), 0, 0, 0, 0, 0, ...rest).match(
      /disegnati (\d+)/,
    )[1];
  for (const mode of ["VSolid", "VWrFrm", "VPoint"]) {
    assert.equal(drawn(mode), 2);
    assert.equal(drawn(mode, 15), 1);
    assert.equal(drawn(mode, 5), 0);
  }
  assert.throws(() =>
    run(input, file("frame.png"), 0, 0, 0, 0, 0, "VSolid", 0),
  );
});
