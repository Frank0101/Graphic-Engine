import test from "node:test";
import assert from "node:assert/strict";
import { createFuture } from "../docs/src/future.js";

test("Software triangles cover a shared diagonal at fractional coordinates", () => {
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
        const k = (y * 5 + x) * 4;
        assert.equal(
          pixels[k] + pixels[k + 1] + pixels[k + 2] > 0,
          x > 0 && x < 4 && y > 0 && y < 4,
        );
      }
  }
});
