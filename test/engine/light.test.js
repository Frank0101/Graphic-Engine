import test from "node:test";
import assert from "node:assert/strict";
import {
  createLight,
  PoliNorm,
  RotateNorm,
  VLight,
  VShade,
  variation,
} from "../../docs/engine/light.js";

const face = {
  ColorR: 200,
  ColorG: 100,
  ColorB: 30,
  VNX: 0,
  VNY: 0,
  VNZ: -1,
};

test("VLight darkens by the angle, rounds once and clamps RGB", () => {
  const light = createLight(60);
  assert.equal(variation(face, light), 0);
  assert.equal(variation({ ...face, VNZ: -0.125 }, light), 43.75);
  assert.equal(VLight(face, 43.75), 0x9c3800);
  assert.equal(VLight(face, 43), 0x9d3900);
  assert.equal(VLight(face, 400), 0);
});

test("VShade lights up what is near and fades by the doubling of the distance", () => {
  const light = createLight(60);
  const shade = (X3D, Y3D, metres) =>
    VShade(face, 0, { X3D, Y3D, Z3D: metres - 60 }, light);
  assert.equal(shade(0, 0, 40), 0xc8641e);
  assert.equal(shade(24, 0, 32), 0xc8641e);
  assert.equal(shade(0, 0, 0), 0xffa05a);

  // One doubling and then two: red loses 60 each time, green stops at the
  // ambient light, a quarter of its colour, and so does blue.
  assert.equal(shade(0, 0, 120), 0x8c2808);
  assert.equal(shade(0, 0, 280), 0x501908);
  assert.equal(shade(0, 0, 5000), 0x321908);
});

test("RotateNorm turns a normal with the model and leaves it in the world", () => {
  const f = { VNormX: 0, VNormY: 0, VNormZ: 1 },
    turned = (CosX, SinX, CosY, SinY) => {
      const { VNX, VNY, VNZ } = RotateNorm(f, { CosX, SinX, CosY, SinY });
      return [VNX, VNY, VNZ].map((v) => v + 0);
    };
  assert.deepEqual(turned(1, 0, 1, 0), [0, 0, 1]);
  assert.deepEqual(turned(1, 0, 0, 1), [-1, 0, 0]);
  assert.deepEqual(turned(0, 1, 1, 0), [0, -1, 0]);
  assert.deepEqual([f.VNormX, f.VNormY, f.VNormZ], [0, 0, 1]);
});

test("PoliNorm normalizes the cross product and respects winding", () => {
  const points = [
    [0, 0, 0],
    [2, 0, 0],
    [0, 3, 4],
  ].map(([X3D, Y3D, Z3D]) => ({ X3D, Y3D, Z3D }));

  function normal(Punto2, Punto3) {
    const f = { Punto1: 0, Punto2, Punto3 };
    PoliNorm(f, points);
    return [f.VNormX, f.VNormY, f.VNormZ].map((v) => v + 0);
  }
  assert.deepEqual(normal(1, 2), [0, -0.8, 0.6]);
  assert.deepEqual(normal(2, 1), [0, 0.8, -0.6]);
  assert.deepEqual(normal(1, 1), [0, 0, 0]);
});
