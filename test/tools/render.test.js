import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { command } from "../fixtures/cli.js";

// The renderer writes unfiltered 8-bit RGB rows in one IDAT chunk.
function readFrame(path, panels = 1) {
  const png = readFileSync(path);
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const width = png.readUInt32BE(16),
    height = png.readUInt32BE(20);
  assert.deepEqual(
    [width, height, png[24], png[25]],
    [1024 * panels, 768, 8, 2],
  );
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

test("Render sets the same view of two models side by side, with what changed", (t) => {
  const { model, run, file } = command(t, "render");
  const triangle = (color, name) =>
    model(
      [
        [-2, -2, 10],
        [0, 2, 10],
        [2, -2, 10],
      ],
      [[0, 1, 2, ...color, 2]],
      name,
    );
  const before = triangle([252, 0, 0], "before.txt"),
    after = triangle([0, 252, 0], "after.txt"),
    output = file("pair.png");
  const summary = run(after, output, 0, 0, 0, 0, 0, "--before", before);
  assert.match(summary, /pixel cambiati [1-9]/);
  const pixel = readFrame(output, 3);
  assert.equal(pixel(512, 384), 0xfc0000);
  assert.equal(pixel(1024 + 512, 384), 0x00fc00);
  assert.equal(pixel(2048 + 512, 384), 0xffffff);
  assert.equal(pixel(2048 + 100, 100), 0);
  assert.match(
    run(after, output, 0, 0, 0, 0, 0, "--before", after),
    /pixel cambiati 0\.00%/,
  );
  assert.throws(() => run(after, output, 0, 0, 0, 0, 0, "--before"));
});

test("Render marks a piece in wireframe, and turns the others grey", (t) => {
  const { model, run, file } = command(t, "render");
  const input = model(
    [
      [-2, -2, 10],
      [2, -2, 10],
      [0, 2, 10],
      [0, -2.5, 12],
      [8, 3, 12],
      [0, 3, 12],
    ],
    [
      [0, 1, 2, 9, 0, 0, 2],
      [3, 4, 5, 0, 0, 9, 2],
    ],
  );
  const output = file("frame.png"),
    view = [input, output, 0, 0, 0, 0, 0, "VWrFrm", 50];
  assert.match(run(...view, "--mark", -2, -2, 10), / · evidenziati 1/);
  const colors = new Set(),
    pixel = readFrame(output);
  for (let x = 4; x < 1020; x++) colors.add(pixel(x, 384));
  assert.deepEqual(
    [...colors].sort((a, b) => a - b),
    [0, 0x505868, 0x5aff78],
  );
  const both = run(...view, "--mark", -2, -2, 10, "--mark", 8, 3, 12);
  assert.match(both, / · evidenziati 1 e 1/);
  const orange = readFrame(output);
  assert.ok(
    Array.from({ length: 1000 }, (_, x) => orange(x + 4, 384)).includes(
      0xffa03c,
    ),
  );
  assert.throws(() => run(...view, "--mark", 1, 1, 1), /Nessun vertice/);
  assert.throws(() => run(...view, "--mark", 1, 1), /tre coordinate/);
});
