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

test("VShade takes the angle of the ray to each point, not its distance", () => {
  const light = createLight(60);
  const shade = (X3D, Y3D, metres) =>
    VShade(face, face, { X3D, Y3D, Z3D: metres - 60 }, light);

  // Straight ahead the ray meets the face as in VLight, however far.
  for (const metres of [1, 40, 600])
    assert.equal(shade(0, 0, metres), VLight(face, 0));

  // Aside it comes at a slant: here its cosine is 0.8, then 0.6.
  assert.equal(shade(3, 0, 4), VLight(face, 10));
  assert.equal(shade(0, -300, 400), VLight(face, 10));
  assert.equal(shade(4, 0, 3), VLight(face, 20));

  // At the very place of the light there is no ray.
  assert.equal(shade(0, 0, 0), VLight(face, 50));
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
