import {
  closedRoom,
  slabOnSeam,
  tiers,
  turnedPilaster,
} from "../fixtures/geometry.js";
import test from "node:test";
import assert from "node:assert/strict";
import { laidGap } from "../../tools/shell.js";
import { solids } from "../../tools/solids.js";

// A tetrahedron with inward normals and an interior bounded by x+y+z < 10.
const points = [
  [0, 0, 0],
  [10, 0, 0],
  [0, 10, 0],
  [0, 0, 10],
];
const faces = [
  [0, 1, 2],
  [0, 3, 1],
  [1, 3, 2],
  [2, 3, 0],
];

test("An intact host contains a whole triangle but not one crossing its boundary", () => {
  const P = [...points, [1, 1, 1], [2, 1, 1], [1, 2, 1], [12, 1, 1]];
  const { enclosure, root } = solids(P, [...faces, [4, 5, 6], [4, 6, 7]]);
  assert.equal(enclosure(4), root(0));
  assert.equal(enclosure(5), null);
});

test("Only a closed outward-facing solid can support another component", () => {
  for (const [shape, expected] of [
    [faces, true],
    [faces.slice(1), false],
    [faces.map((f) => [...f].reverse()), false],
  ]) {
    const { sunk, root } = solids(points, shape);
    assert.equal(sunk([1, 1, 1], [1, 2, 1], -1), expected);
    assert.equal(sunk([1, 1, 1], [1, 2, 1], root(0)), false);
  }
});

test("Edge checks distinguish open edges, wrong winding and excess incidence", () => {
  function issues(shape) {
    const kinds = [];
    const report = (kind) => kinds.push(kind);
    solids(points, shape).checkEdges(new Set(), [], {
      report,
      reportPiece: report,
    });
    return kinds;
  }
  assert.deepEqual(issues(faces), []);
  assert.deepEqual(issues(faces.slice(1)), ["aperti", "aperti", "aperti"]);
  assert.deepEqual(issues([[2, 1, 0], ...faces.slice(1)]), [
    "invertiti",
    "invertiti",
    "invertiti",
  ]);
  assert.deepEqual(issues([...faces, faces[0]]), [
    "condivisi",
    "condivisi",
    "condivisi",
  ]);
});

test("A piece on a seam of its support is an error only where nothing closes it", () => {
  // What is reported, and the faces hidden between the slab and the wall.
  const cases = [
    [{}, {}, 2],
    [{ span: [1, 4] }, {}, 2],
    [{ split: true }, {}, 2],
    [{ missing: ["back"] }, {}, 0],
    [{ missing: ["back"], span: [1, 4] }, {}, 0],
    [{ missing: ["back"], split: true }, {}, 0],
    [{ missing: ["front"] }, { aperti: 4 }, 0],
    [{ missing: ["top"] }, { aperti: 3 }, 0],
    [{ missing: ["back", "front"] }, { aperti: 4 }, 0],
    [{ missing: ["back", "bottom"] }, { aperti: 3 }, 0],
    [{ missing: ["back", "left"] }, { aperti: 3 }, 0],

    // A sheet level with the seam, one slanting from it, and a face left
    // inside the wall.
    [sheet([0, 3, -2], [6, 3, -2]), { aperti: 3 }, 0],
    [sheet([0, 4, -2], [6, 4, -2]), { aperti: 3 }, 0],
    [sheet([0, 3, 1], [6, 3, 1]), {}, 2],
  ];

  function sheet(far, near) {
    return { sheet: [[0, 3, 0], [6, 3, 0], near, far] };
  }
  for (const degrees of [0, 37, 71])
    for (const [options, expected, hidden] of cases) {
      const [P, F] = slabOnSeam(degrees, options),
        { checkEdges, enclosure } = solids(P, F),
        gone = new Set(F.filter((_, i) => enclosure(i) !== null)),
        found = {},
        report = (kind) => (found[kind] = (found[kind] ?? 0) + 1),
        name = degrees + "° " + JSON.stringify(options);
      checkEdges(gone, [], { report, reportPiece: report });
      assert.deepEqual(found, expected, name);
      assert.equal(gone.size, hidden, name);
    }
});

test("Double-sided components are grouped by shared edges, excluding removed faces", () => {
  const D = faces.map((f) => f.map((i) => points[i]));
  const { pieces } = solids([], [], D);
  const [whole] = pieces();
  assert.equal(whole.closed, true);
  const [open] = pieces(new Set([0]));
  assert.equal(open.closed, false);
  assert.deepEqual(open.list, [1, 2, 3]);
});

test("A nearby support identifies the visible side of a flat piece", () => {
  const P = [...points, [1, 1, -0.01], [2, 1, -0.01], [1, 2, -0.01]];
  for (const [f, backwards] of [
    [[4, 5, 6], false],
    [[4, 6, 5], true],
  ]) {
    const { root, laid, turned } = solids(P, [...faces, f]);
    assert.equal(laid(root(4)), !backwards);
    assert.equal(turned(root(4)), backwards);
  }
});

test("An exposed tip keeps the entire triangle, unless it is under ten square millimetres", () => {
  for (const [y, hidden] of [
    [8.02, false],
    [8.01, true],
    [8.0001, true],
  ]) {
    const P = [...points, [1, 1, 1], [2, 1, 1], [1, y, 1]];
    const { enclosure } = solids(P, [...faces, [4, 5, 6]]);
    assert.equal(enclosure(4) !== null, hidden);
  }
});

test("A triangle thinner than the rounding stays unless wholly inside", () => {
  for (const [z, hidden] of [
    [-0.01, false],
    [0.01, true],
  ]) {
    const P = [...points, [1, 1, z], [3, 1, z], [1, 1.0001, z]];
    const { enclosure } = solids(P, [...faces, [4, 5, 6]]);
    assert.equal(enclosure(4) !== null, hidden);
  }
});

test("An interior face may touch its host at a vertex or along one edge", () => {
  for (const y of [0, 1]) {
    const P = [...points, [1, 0, 1], [2, y, 1], [1, 1, 2]];
    const { root, enclosure } = solids(P, [...faces, [4, 5, 6]]);
    assert.equal(enclosure(4), root(0));
  }
});

test("A flush open decoration stays intact in either winding", () => {
  const P = [...points, [1, 0, 1], [2, 0, 1], [1, 0, 2]];
  for (const f of [
    [4, 5, 6],
    [4, 6, 5],
  ])
    assert.equal(solids(P, [...faces, f]).enclosure(4), null);
});

test("A concave host can pierce a triangle without touching its edges", () => {
  // Replace the z=0 side of the tetrahedron with three inward slopes.
  const P = [...points, [2.1, 2.1, 1.001], [1, 1, 1], [5, 1, 1], [1, 5, 1]];
  const shell = [faces[1], faces[2], faces[3], [0, 1, 4], [1, 2, 4], [2, 0, 4]];
  const { enclosure } = solids(P, [...shell, [5, 6, 7]]);
  assert.equal(enclosure(6), null);
});

test("A triangle just inside a wall survives the broad phase", () => {
  const P = [...points, [1, 1, 0.001], [2, 1, 0.001], [1, 2, 0.001]];
  const { enclosure, root } = solids(P, [...faces, [4, 5, 6]]);
  assert.equal(enclosure(4), root(0));
});

test("An unsupported rim stays open even at the old ground height", () => {
  const P = points.map(([x, y, z]) => [x, y - 6, z]);
  const shell = [faces[0], faces[2], faces[3]];
  for (const y of [-6, -6.001]) {
    const { enclosure, root } = solids(
      [...P, [1, y, 1], [2, y, 1], [1, -5, 1]],
      [...shell, [4, 5, 6]],
    );
    assert.equal(enclosure(3), null);
  }
});

test("An unsupported sloping rim does not define a solid", () => {
  const P = points.map(([x, y, z]) => [x, y - 6, z]);
  P[0][1] = -5.95;
  const shell = [faces[0], faces[2], faces[3]];
  const { enclosure } = solids(
    [...P, [1, -5.97, 1], [2, -5.97, 1], [1, -5, 1]],
    [...shell, [4, 5, 6]],
  );
  assert.equal(enclosure(3), null);
});

// Two independently triangulated wall panels can overlap or leave a slit.
function panels(leftEnd, rightStart) {
  const panel = (x0, x1) => {
    const a = [x0, 0, 0.01],
      b = [x1, 0, 0.01],
      c = [x1, 1, 0.01],
      d = [x0, 1, 0.01];
    return [
      [a, b, c],
      [a, c, d],
    ];
  };
  return [...panel(0, leftEnd), ...panel(rightStart, 1)];
}

test("Support is the union of projected faces, including narrow gaps and overlaps", () => {
  const t = [
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, 0],
  ];
  for (const [left, right, full] of [
    [0.31, 0.31, true],
    [0.4, 0.3, true],
    [0.31, 0.311, false],
  ]) {
    const wall = panels(left, right);
    const one = solids(t, [[0, 1, 2]], [], wall);
    assert.equal(one.laid(0), full);
    assert.equal(one.turned(0), false);
    const [piece] = solids([], [], [t], wall).pieces();
    assert.equal(Boolean(piece.shut), full);
  }
});

test("An inclined support stops where it exceeds the depth limit", () => {
  const t = [
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, 0],
  ];
  for (const z of [laidGap, laidGap + 0.0001]) {
    const wall = [
      [0, 0, 0.01],
      [1, 0, z],
      [0, 1, 0.01],
    ];
    assert.equal(solids(t, [[0, 1, 2]], [], [wall]).laid(0), z === laidGap);
  }
});

test("An edge is unsupported if even one end leaves the solid", () => {
  const { sunk } = solids(points, faces);
  assert.ok(sunk([1, 1, 0], [8, 1, 0], -1));
  assert.equal(sunk([1, 1, 0], [9.001, 1, 0], -1), false);
  assert.equal(sunk([1, 1, 1], [8.001, 1, 1], -1), false);
});

test("Direct wall contact supports only the inward side of a decoration", () => {
  const P = [...points, [1, 1, 0], [2, 1, 0], [1, 2, 0]];
  for (const f of [
    [4, 5, 6],
    [4, 6, 5],
  ]) {
    const { laid, turned, root } = solids(P, [...faces, f]);
    assert.equal(laid(root(4)), f[1] === 5);
    assert.equal(turned(root(4)), f[1] === 6);
  }
});

test("A supported chain closes in either traversal order at any height", () => {
  for (const base of [-35, 7])
    for (const reverse of [true, false]) {
      const { P, F, world } = tiers(6, base, reverse);
      const { sunk } = solids(P, F, [], [], world);
      assert.ok(sunk([0, base + 5.1, 0.1], [0, base + 5.9, 0.1], -1));
      assert.ok(!sunk([0, base + 6.1, 0.1], [0, base + 6.9, 0.1], -1));
    }
});

test("Neither a backdrop nor partial support can start a dependency chain", () => {
  const { P, F, world } = tiers(3, -12);
  for (const [cover, base] of [
    [world, []],
    [[], world.slice(1)],
  ]) {
    const { sunk } = solids(P, F, [], cover, base);
    assert.equal(sunk([0, -9.8, 0.1], [0, -9.1, 0.1], -1), false);
  }
});

test("Overlapping open shells cannot certify one another", () => {
  const { P, F } = tiers(1, -2);
  const offset = P.length;
  const other = P.map(([x, y, z]) => [x + 0.1, -3.5 - y, z]);
  const joined = F.concat(F.map((f) => f.map((i) => i + offset).reverse()));
  const { sunk } = solids(P.concat(other), joined);
  assert.equal(sunk([0, -1.4, 0.1], [0, -1.1, 0.1], -1), false);
});

test("A rim inside a pending support is revisited without surface contact", () => {
  const { P, F, world } = tiers(2, 0);
  for (const p of P.slice(8)) if (p[1] === 1) p[1] = 0.7;
  const { sunk } = solids(P, F, [], [], world);
  assert.ok(sunk([0, 1.2, 0.2], [0, 1.8, 0.2], -1));
});

test("Only a fully supported concave footprint can hide a chimney base", () => {
  const outline = [
    [0, 0],
    [4, 0],
    [4, 1],
    [1, 1],
    [1, 4],
    [0, 4],
  ];
  const ring = (y) => outline.map(([x, z]) => [x, y, z]);
  const P = [...ring(0), ...ring(3)];
  const F = [
    [6, 7, 8],
    [6, 8, 9],
    [6, 9, 10],
    [6, 10, 11],
  ];
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    F.push([i, j, j + 6], [i, j + 6, i + 6]);
  }
  const world = closedRoom(5, 0, 5);
  const inside = [
    [0.2, 2, 2],
    [0.8, 2, 2],
    [0.2, 2, 3],
  ];
  const outside = inside.map(([x, y, z]) => [x + 2, y, z]);
  const { container } = solids(P, F, [], [], world);
  assert.notEqual(container(inside, [0, 1, 0], -1), null);
  assert.equal(container(outside, [0, 1, 0], -1), null);
  assert.equal(
    solids(P, F, [], [], world.slice(1)).container(inside, [0, 1, 0], -1),
    null,
  );
});

test("An almost buried triangle names the face its tip comes through", () => {
  const P = [...points, [1, 1, 1], [1, 2, 1], [8.1, 1, 1]];
  let other, note;
  solids(P, [...faces, [4, 5, 6]]).checkNear(new Set(), [], (kind, t, n, o) => {
    if (kind === "quasi sepolti") [note, other] = [n, o];
  });
  assert.deepEqual(other, [P[1], P[3], P[2]]);
  assert.match(note, /residuo 8\.\d+ cm² attorno a 8\.\d+,1\.\d+,1$/);
});

test("A tip out of a solid by less than the written precision is no warning", () => {
  for (const [out, warned] of [
    [0.00005, false],
    [0.02, true],
  ]) {
    const P = [...points, [1, 1, 1], [1, 2, 1], [8 + out, 1, 1]];
    const kinds = [];
    solids(P, [...faces, [4, 5, 6]]).checkNear(new Set(), [], (kind) =>
      kinds.push(kind),
    );
    assert.equal(kinds.includes("quasi sepolti"), warned);
  }
});

test("A piece open on a turned wall closes after rounding, but not across a gap", () => {
  for (const [gap, closed] of [
    [0, true],
    [0.001, false],
  ])
    for (let degrees = 0; degrees < 90; degrees += 5) {
      const kinds = [];
      const report = (kind) => kinds.push(kind);
      solids(...turnedPilaster(degrees, gap)).checkEdges(new Set(), [], {
        report,
        reportPiece: report,
      });
      assert.equal(kinds.length === 0, closed, `${degrees}° at ${gap} m`);
    }
});

test("The back of a piece resting on a turned wall is hidden, not its front", () => {
  for (let degrees = 0; degrees < 90; degrees += 5) {
    const [P, F] = turnedPilaster(degrees, 0, false);
    const { enclosure } = solids(P, F);
    assert.deepEqual(
      F.flatMap((_, i) => (enclosure(i) === null ? [] : [i])),
      [22, 23],
    );
  }
});

test("A face inside its host stays hidden when pushing it would bring an edge out", () => {
  const P = [...points, [1, 0, 1], [2, 0, 1], [1.5, 0.02, 2]];
  for (const f of [
    [4, 5, 6],
    [4, 6, 5],
  ]) {
    const { enclosure, root } = solids(P, [...faces, f]);
    assert.equal(enclosure(4), root(0));
  }
});
