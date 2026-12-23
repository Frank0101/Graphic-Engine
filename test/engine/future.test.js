import test from "node:test";
import assert from "node:assert/strict";
import { createFuture } from "../../docs/engine/future.js";

function software() {
  let pixels;
  const ctx = {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData(image) {
      pixels = image.data;
    },
    strokeRect() {},
  };
  const future = createFuture(
    { getContext: () => ctx },
    { getContext: () => null, addEventListener() {} },
    {},
    () => {},
  );
  future.video(5, 5);
  return {
    future,
    pixel(x, y) {
      const k = 4 * (5 * y + x);
      return Array.from(pixels.slice(k, k + 4));
    },
  };
}

test("Software triangles cover a shared diagonal at fractional coordinates", () => {
  const { future, pixel } = software();
  for (const colors of [
    [0xffffff, 0xffffff, 0xffffff],
    [0xff0000, 0x00ff00, 0x0000ff],
  ]) {
    future.CLS();
    future.TRIGOUR(0.25, 0.25, 3.75, 0.25, 3.75, 3.75, ...colors);
    future.TRIGOUR(0.25, 0.25, 3.75, 3.75, 0.25, 3.75, ...colors);
    future.EMSPut();
    for (let y = 0; y < 5; y++)
      for (let x = 0; x < 5; x++) {
        const [r, g, b] = pixel(x, y);
        assert.equal(r + g + b > 0, x > 0 && x < 4 && y > 0 && y < 4);
      }
  }
});

test("Palette fills clip to the canvas and CLS clears the previous frame", () => {
  const { future, pixel } = software();
  future.ChangePal(7, 63, 20, 5);
  future.CLS();
  future.TRIFILL(-2, -2, 6, -2, -2, 6, 7);
  future.EMSPut();
  assert.deepEqual(pixel(0, 0), [252, 80, 20, 255]);
  assert.deepEqual(pixel(4, 4), [0, 0, 0, 255]);
  future.CLS();
  future.EMSPut();
  assert.deepEqual(pixel(0, 0), [0, 0, 0, 255]);
});

test("Gouraud interpolation uses screen-space weights and ignores zero area", () => {
  const { future, pixel } = software();
  future.CLS();
  future.TRIGOUR(0, 0, 4, 0, 0, 4, 0xff0000, 0x00ff00, 0x0000ff);
  future.TRIGOUR(0, 0, 1, 1, 2, 2, 0x010000, 0x000200, 0x000003);
  future.EMSPut();
  assert.deepEqual(pixel(1, 1), [128, 64, 64, 255]);
});

test("Lines are cut to the canvas and join their ends in the palette colour", () => {
  const { future, pixel } = software();
  future.ChangePal(7, 63, 20, 5);

  function drawn(...line) {
    future.CLS();
    future.LINE(...line, 7);
    future.EMSPut();
    const points = [];
    for (let y = 0; y < 5; y++)
      for (let x = 0; x < 5; x++)
        if (pixel(x, y)[0]) {
          assert.deepEqual(pixel(x, y), [252, 80, 20, 255]);
          points.push(x + "," + y);
        }
    return points.join(" ");
  }
  assert.equal(drawn(1, 1, 3, 1), "1,1 2,1 3,1");
  assert.equal(drawn(3, 3, 1, 1), "1,1 2,2 3,3");
  assert.equal(drawn(-1e6, 2, 1e6, 2), "0,2 1,2 2,2 3,2 4,2");
  assert.equal(drawn(2, 2, 2, 2), "2,2");
  assert.equal(drawn(-3, 1, 1, -3), "");
  assert.equal(drawn(-1, 6, 6, 6), "");
});

test("A point fills the nearest pixel, none out of the canvas", () => {
  const { future, pixel } = software();
  future.ChangePal(7, 63, 20, 5);
  future.CLS();
  future.PSET(1.4, 2.6, 7);
  future.PSET(-1, 2, 7);
  future.PSET(5, 0, 7);
  future.EMSPut();
  for (let y = 0; y < 5; y++)
    for (let x = 0; x < 5; x++)
      assert.equal(pixel(x, y)[0] > 0, x === 1 && y === 3);
});
