import test from "node:test";
import assert from "node:assert/strict";
import { buildBSP } from "../../docs/engine/bsp.js";

function partition(world, faces) {
  const Poligoni = faces.map(([Punto1, Punto2, Punto3]) => ({
    Punto1,
    Punto2,
    Punto3,
  }));
  return buildBSP(world, { NPoligoni: Poligoni.length, Poligoni });
}

test("An empty BSP has no nodes or triangles", () => {
  const tree = partition([], []);
  assert.equal(tree.nodes, 0);
  assert.equal(tree.total, 0);
  assert.equal(tree.tri.length, 0);
});

test("Coplanar faces share a node and a degenerate face does not renumber them", () => {
  const world = [
    [0, 0, 10],
    [2, 0, 10],
    [2, 2, 10],
    [0, 2, 10],
    [1, 0, 10],
  ];
  const tree = partition(world, [
    [0, 4, 1],
    [0, 1, 2],
    [0, 2, 3],
  ]);
  assert.equal(tree.nodes, 1);
  assert.deepEqual([...tree.tri], [1, 0, 1, 2, 2, 0, 2, 3]);
  assert.deepEqual([...tree.boxes], [0, 0, 10, 2, 2, 10]);
});

test("Intersecting triangles preserve area, winding and source IDs on both sides", () => {
  const world = [
    [-2, -2, 0],
    [2, -2, 0],
    [0, 2, 0],
    [0, -1, -1],
    [0, 1, -1],
    [0, 0, 1],
  ];
  const tree = partition(world, [
    [0, 1, 2],
    [3, 4, 5],
  ]);
  assert.equal(tree.total, 4);
  assert.deepEqual([...tree.boxes.slice(0, 6)], [-2, -2, -1, 2, 2, 1]);
  const area = [0, 0];
  const counts = [0, 0];
  const point = (i) => world[i] ?? tree.xyz.subarray(3 * i, 3 * i + 3);
  for (let k = 0; k < tree.tri.length; k += 4) {
    const [id, i, j, l] = tree.tri.subarray(k, k + 4);
    counts[id]++;
    const a = point(i),
      b = point(j),
      c = point(l);
    const u = id === 0 ? 0 : 1,
      v = u + 1;
    const signed =
      ((b[u] - a[u]) * (c[v] - a[v]) - (b[v] - a[v]) * (c[u] - a[u])) / 2;
    assert.ok(signed > 0);
    area[id] += signed;
    const zs = [a[2], b[2], c[2]];
    assert.ok(Math.min(...zs) >= 0 || Math.max(...zs) <= 0);
  }
  assert.deepEqual(area, [8, 2]);
  assert.deepEqual(counts, [1, 3]);
});

test("An intersection at an existing vertex produces no sliver", () => {
  const world = [
    [-2, -2, 0],
    [2, -2, 0],
    [0, 2, 0],
    [0, -1, -1],
    [0, 1, 1],
    [0, 1, 0],
  ];
  const tree = partition(world, [
    [0, 1, 2],
    [3, 4, 5],
  ]);
  assert.equal(tree.total, 3);
  assert.equal(tree.xyz.length, 3 * (world.length + 1));
  assert.deepEqual([...tree.xyz.slice(-3)], [0, 0, 0]);
});
