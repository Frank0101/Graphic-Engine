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

test("VLight uses QBasic INT for negative angles and clamps RGB", () => {
  const light = createLight();
  assert.equal(variation(face, light), 0);
  assert.equal(variation({ ...face, VNZ: -0.125 }, light), 43);
  assert.equal(VLight(face, 43), 0x9d3900);
  assert.equal(VLight(face, 400), 0);
});

test("VShade keeps ZMin at -50 even with a nearer clipping plane", () => {
  const light = createLight();
  const point = (Z3D) => ({ X3D: 0, Y3D: 0, Z3D });
  assert.equal(VShade(face, 0, point(-50), light), 0xffc882);
  assert.equal(VShade(face, 0, point(0), light), 0xc8641e);
  assert.equal(VShade(face, 0, point(10), light), 0xb4500a);
  assert.equal(VShade(face, 0, point(100), light), 0);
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
    return [f.VNormX, f.VNormY, f.VNormZ];
  }
  assert.deepEqual(normal(1, 2), [0, -0.8, 0.6]);
  assert.deepEqual(normal(2, 1), [0, 0.8, -0.6]);
  assert.deepEqual(normal(1, 1), [0, 0, 0]);
});
