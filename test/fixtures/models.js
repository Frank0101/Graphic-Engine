// Small independent models for save(). Run without arguments to list cases.
import { pathToFileURL } from "node:url";
import { createModel } from "../../tools/model.js";

const stone = 0xc5b192,
  shadow = 0x78665c,
  top = 0xedd6b0;
const colors = [stone, shadow, top];

function wall({ box }) {
  box(0, 0, 20, 4, 4, 2, ...colors);
}

function relief({ poly }) {
  const rim = [
    [-1, 1, 19],
    [1, 1, 19],
    [1, 3, 19],
    [-1, 3, 19],
  ];
  rim.forEach((p, i) =>
    poly(i % 2 ? stone : shadow, p, rim[(i + 1) % 4], [0, 2, 18]),
  );
}

function sharedEdge({ poly }, third) {
  const a = [0, 1, 20],
    b = [1, 1, 20];
  poly(stone, a, b, [0, 2, 20]);
  poly(stone, a, b, [0, 1, 21]);
  if (third) poly(stone, b, a, [0, 0, 20]);
}

function room({ boundary, poly, paving }, floor) {
  const ring = (y) => [
    [-4, y, -4],
    [4, y, -4],
    [4, y, 4],
    [-4, y, 4],
  ];
  const bottom = ring(floor.startsWith("overflow") ? -5 : -3),
    high = floor.startsWith("overflowBoth"),
    top = ring(high ? 5 : 3);
  boundary(() => {
    bottom.forEach((p, i) => {
      const j = (i + 1) % 4;
      poly(stone, p, top[i], top[j], bottom[j]);
    });
    if (high) {
      // A flat ceiling wider than the walls, or short of one of them.
      const x = floor === "overflowBoth" ? 6 : 3;
      poly(stone, [-6, 3, 6], [x, 3, 6], [x, 3, -6], [-6, 3, -6]);
    } else poly(stone, ...top.reverse());
    if (floor === "tiles") {
      paving(-2, 0, 4, 8, -3, stone);
      paving(2, 0, 4, 8, -3, stone);
    }
    if (floor === "overflow" || high) paving(0, 0, 12, 12, -3, stone);
    if (floor === "overflowGap") {
      for (const x of [-3.001, 3.001]) paving(x, 0, 6, 12, -3, stone);
    }
    if (floor === "falseBottom") {
      paving(0, 0, 8, 8, -3, stone);
      paving(0, 0, 4, 4, -2, stone);
    }
    if (floor === "hole") {
      for (const x of [-3, 3]) paving(x, 0, 2, 8, -3, stone);
      for (const z of [-3, 3]) paving(0, z, 4, 2, -3, stone);
    }
  });
}

// A column through the floor of the room, with or without its buried base.
function column({ poly }, base) {
  const a = [
      [-0.5, -4, -0.5],
      [0.5, -4, -0.5],
      [0.5, -4, 0.5],
      [-0.5, -4, 0.5],
    ],
    b = a.map(([x, , z]) => [x, -1, z]);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    poly(stone, a[i], a[j], b[j], b[i]);
  }
  poly(top, ...b);
  if (base) poly(shadow, ...a.toReversed());
}

// The box of singleBox, centred on z, with every face turned inwards.
function insideOut({ poly }, z) {
  const a = [
      [-1, 0, z - 1],
      [1, 0, z - 1],
      [1, 0, z + 1],
      [-1, 0, z + 1],
    ],
    b = a.map(([x, , z]) => [x, 2, z]);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    poly(stone, a[i], b[i], b[j], a[j]);
  }
  poly(top, ...b.toReversed());
  poly(shadow, ...a);
}

export function pavilion(gap, trim = false) {
  const model = createModel();
  const { box, doubleSided, poly } = model;
  box(0, 4, 20, 6, 1, 6, ...colors);
  const ring = (r) => [
    [-r, 4, 20 - r],
    [r, 4, 20 - r],
    [r, 4, 20 + r],
    [-r, 4, 20 + r],
  ];
  const rim = ring(3 + gap),
    lid = ring(3);
  doubleSided(() =>
    rim.forEach((a, i) => {
      const j = (i + 1) % 4,
        b = rim[j];
      poly(stone, a, b, [b[0], 1, b[2]], [a[0], 1, a[2]]);
      if (trim) poly(stone, b, a, lid[i], lid[j]);
    }),
  );
  return model;
}

const fixtures = {
  overhangingTrim({ box, panel }) {
    box(0, 0, 20, 15.98, 4, 2, ...colors);
    panel(0, 1, 18.99, 16, 1, stone);
  },
  almostBuried(model) {
    wall(model);
    model.poly(stone, [0, 1, 20], [2.1, 1, 20], [0, 3, 20]);
  },
  almostClosed(model) {
    model.box(0, 0, 20, 1.99, 4, 2, ...colors);
    relief(model);
  },
  tiledRoom(model) {
    room(model, "tiles");
  },
  overhangingRoom(model) {
    room(model, "overflow");
  },
  overhangingCeiling(model) {
    room(model, "overflowBoth");
  },
  shortCeiling(model) {
    room(model, "overflowBothShort");
  },
  overflowGap(model) {
    room(model, "overflowGap");
  },
  falseBottom(model) {
    room(model, "falseBottom");
  },
  brokenRoom(model) {
    room(model, "hole");
  },
  missingFloor(model) {
    room(model, "none");
  },
  overlappingPanels({ panel }) {
    panel(0, 1, 20, 2, 2, stone);
    panel(1, 1, 20, 2, 2, shadow);
  },

  // Drawn later, the large panel covers the small one; drawn first, not.
  coveredPanel({ panel }) {
    panel(0, 1.5, 20, 1, 1, shadow);
    panel(0, 1, 20, 2, 2, stone);
  },

  // A tenth of a millimetre apart, the BSP splits them into two nodes.
  offsetPanel({ panel }) {
    panel(0, 1.5, 20, 1, 1, shadow);
    panel(0, 1, 20.0001, 2, 2, stone);
  },
  decalPanel({ panel }) {
    panel(0, 1, 20, 2, 2, stone);
    panel(0, 1.5, 20, 1, 1, shadow);
  },

  // The bases of two crossing boxes overlap. With a floor a centimetre below,
  // as for a window on a wall, nothing can see them.
  crossingBoxes(model, floor = false) {
    model.box(0, 0.3, 20, 2, 1, 2, stone, stone, stone);
    model.box(1, 0.3, 20.5, 2, 1.2, 2, shadow, shadow, shadow);
    if (floor) model.paving(0.5, 20, 6, 6, 0.29, stone);
  },
  boxesOverFloor(model) {
    fixtures.crossingBoxes(model, true);
  },

  // A small box inside a larger one: nothing of it is ever seen.
  // A double-sided wall with a block flush behind it, of another colour.
  // A panel a centimetre in front hides where they overlap, as for a window.
  wallOverBlock({ box, doubleSided, panel }, screen = false) {
    doubleSided(() => panel(0, 0, 20, 4, 4, stone));
    box(0, 1, 20.5, 1, 1, 1, shadow, shadow, shadow);
    if (screen) panel(0, 0.5, 19.99, 2, 2, top);
  },
  screenedWall(model) {
    fixtures.wallOverBlock(model, true);
  },

  // A quad and, drawn after it, one of the triangles of its fan.
  sharedTriangle({ poly }) {
    const [a, b, c, d] = [
      [0, 1, 20],
      [2, 1, 20],
      [2, 3, 20],
      [0, 3, 20],
    ];
    poly(stone, a, b, c, d);
    poly(shadow, a, c, d);
  },

  boxInBox({ box }) {
    box(0, 0, 20, 4, 4, 4, ...colors);
    box(0, 1, 20, 1, 1, 1, ...colors);
  },

  // A tower open at the top, its rim inside a collar: no edge is open,
  // yet nothing closes the opening, so the tower is no solid.
  openTower({ box, poly }) {
    const ring = (y) => [
      [-1, y, 19],
      [1, y, 19],
      [1, y, 21],
      [-1, y, 21],
    ];
    const [a, b] = [ring(0), ring(3)];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      poly(stone, a[i], a[j], b[j], b[i]);
    }
    poly(shadow, ...a.toReversed());
    box(0, 2.5, 20, 3, 0.5, 3, ...colors);
  },

  // A tower open on top and on one side, against a wall and under a
  // block: its rim is one loop off any plane, so it cannot be capped.
  openCorner({ box, poly }) {
    const ring = (y) => [
      [-1, y, 19],
      [1, y, 19],
      [1, y, 21],
      [-1, y, 21],
    ];
    const [a, b] = [ring(0), ring(3)];
    for (const i of [0, 2, 3]) {
      const j = (i + 1) % 4;
      poly(stone, a[i], a[j], b[j], b[i]);
    }
    poly(shadow, ...a.toReversed());
    box(0, 3, 20, 3, 1, 3, ...colors);
    box(1.5, 0, 20, 1, 3, 3, ...colors);
  },

  // A tower open at both ends, between a plinth and a wider block: each
  // opening is closed on its own plane, with no vertex in common.
  cappedTower({ box, poly }) {
    const ring = (y) => [
      [-1, y, 19],
      [1, y, 19],
      [1, y, 21],
      [-1, y, 21],
    ];
    const [a, b] = [ring(1), ring(3)];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      poly(stone, a[i], a[j], b[j], b[i]);
    }
    box(0, 0, 20, 4, 1, 4, ...colors);
    box(0, 3, 20, 3, 1, 3, ...colors);
    box(0, 1.5, 20, 0.5, 0.5, 0.5, ...colors);
  },

  // A strip inside an L-shaped block, touching its inner corner: past the
  // plane of the concave edge it still lies inside.
  stripInCorner({ poly }, ledge = false) {
    const outline = [
      [0, 0],
      [4, 0],
      [4, 1],
      [1, 1],
      [1, 4],
      [0, 4],
    ];
    const at = ([x, y], z) => [x, y, z];
    outline.forEach((p, i) => {
      const q = outline[(i + 1) % outline.length];
      poly(stone, at(p, 19), at(p, 21), at(q, 21), at(q, 19));
    });
    for (const [a, b, c] of [
      [0, 1, 2],
      [0, 2, 3],
      [0, 3, 4],
      [0, 4, 5],
    ]) {
      poly(shadow, ...[c, b, a].map((k) => at(outline[k], 21)));
      poly(top, ...[a, b, c].map((k) => at(outline[k], 19)));
    }
    if (ledge) poly(0xffcc00, [2, 1, 19.5], [2, 1, 20.5], [5, 1, 20]);
    else poly(0xffcc00, [0.5, 0.2, 20], [3, 0.2, 20], [1, 1, 20]);
  },

  // A ledge on the same block, out past the edge of its top.
  ledgeOnCorner(model) {
    fixtures.stripInCorner(model, true);
  },

  // Two blocks open below, on the floor of a room, one half inside the
  // other: their rims run on one line the same way, yet each is a solid.
  rockByHouse(model, third = false) {
    room(model, "overflow");
    const block = (x0, x1, z0, z1) => {
      const ring = (y) => [
        [x0, y, z0],
        [x1, y, z0],
        [x1, y, z1],
        [x0, y, z1],
      ];
      const [a, b] = [ring(-3), ring(-1)];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        model.poly(stone, a[i], a[j], b[j], b[i]);
      }
      model.poly(top, ...b);
    };
    block(0, 2, -1, 1);
    block(0, 0.5, -1.3, -0.7);
    if (third) block(0, 0.3, -1.2, -0.8);
    model.box(1, -2.5, 0, 0.4, 0.4, 0.4, ...colors);
  },

  // A third stone on the same line: three rims overlap, and none is sure.
  stonesByHouse(model) {
    fixtures.rockByHouse(model, true);
  },
  adjacentPanels({ panel }) {
    panel(0, 1, 20, 2, 2, stone);
    panel(2, 1, 20, 2, 2, shadow);
  },

  // Two halves of a leaf fanned from the same corner share a triangle.
  sharedFan({ doubleSided, poly }) {
    const base = [0, 0, 20],
      tip = [0, 2, 20],
      spine = [0.1, 1.2, 20.2];
    doubleSided(() => {
      poly(stone, base, [-0.5, 1, 20], tip, spine);
      poly(shadow, base, spine, tip, [0.5, 1, 20]);
    });
  },
  buriedColumn(model) {
    room(model, "overflow");
    column(model, true);
  },
  openColumn(model) {
    room(model, "overflow");
    column(model, false);
  },
  underOverhang(model) {
    room(model, "overflow");
    model.box(5, -4.5, 0, 1, 1, 1, ...colors);
  },
  boxAndPanel({ box, doubleSided, panel }) {
    box(0, 0, 20, 4, 4, 4, 0xff0000, 0x00ff00, 0x0000ff);
    doubleSided(() => panel(0, 5, 20, 2, 2, 0xffffff));
  },
  collinear({ poly }) {
    poly(stone, [0, 1, 20], [1, 1, 20], [2, 1, 20]);
  },
  fan({ poly }) {
    poly(stone, [0, 1, 20], [1, 1, 20], [2, 1, 20], [2, 2, 20]);
  },
  inverted: (model) => sharedEdge(model, false),
  nonManifold: (model) => sharedEdge(model, true),
  singleBox({ box }) {
    box(0, 0, 20, 2, 2, 2, ...colors);
  },
  insideOutBox(model) {
    insideOut(model, 20);
  },

  // A room round the eye, inside the world shell.
  insideOutRoom(model) {
    room(model, "tiles");
    insideOut(model, 0);
  },
  doubleBox({ box, doubleSided }) {
    doubleSided(() => box(0, 0, 20, 2, 2, 2, ...colors));
  },
  reversedArch(model) {
    wall(model);
    const rim = (i) => {
      const x = i / 6 - 1;
      return [x, 2 + 1.24 * (1 - Math.abs(x)) ** 0.63, 18.99];
    };
    for (let i = 0; i < 12; i++)
      model.poly(stone, [0, 2, 18.99], rim(i), rim(i + 1));
  },
  relief,
  supportedRelief(model) {
    relief(model);
    wall(model);
  },
  touching({ box }) {
    box(0, 0, 20, 4, 4, 4, ...colors);
    box(4, 0, 20, 4, 4, 4, ...colors);
    box(0, 1, 20, 1, 1, 1, ...colors);
  },
  thinOverlap(model) {
    wall(model);

    // The top lies just one millimetre inside the wall.
    model.box(0, 1, 20, 1, 2.999, 1, ...colors);
  },
  flushBase(model) {
    wall(model);
    model.box(0, 4, 20, 1, 2, 1, ...colors);
  },
  overhang(model) {
    wall(model);
    model.box(1.501, 4, 20, 1, 2, 1, ...colors);
  },
  gap(model) {
    wall(model);
    model.box(0, 4.001, 20, 1, 2, 1, ...colors);
  },
  chimney({ box }) {
    box(0, 0, 20, 4, 4, 4, ...colors);
    box(0, 3, 20, 1, 3, 1, ...colors);
  },
  supportedPanel(model) {
    wall(model);
    model.doubleSided(() => model.panel(0, 1, 18.99, 1, 1, 0xffffff));
  },

  // The same panel 10 cm off the wall: its back can be seen from the side.
  hangingPanel(model) {
    wall(model);
    model.panel(0, 1, 18.9, 1, 1, 0xffffff);
  },

  // Doors on their frames, both on walls turned every way: door and frame
  // end on the same line below, and rounding leaves a sliver between them.
  doorsOnFrames({ box, local, poly }) {
    const arch = (color, w, h, z) =>
      poly(
        color,
        [-w, 0.02, z],
        [w, 0.02, z],
        [w, h, z],
        [0, h + w, z],
        [-w, h, z],
      );
    for (let i = 0; i < 40; i++)
      local(8.13 * i, 20.37, 0.1 + 0.07 * i, () => {
        box(0, 0, 0, 4, 4, 2, ...colors);
        arch(stone, 0.95, 1.7, -1.01);
        arch(shadow, 0.7, 1.6, -1.02);
      });
  },
  chain({ box }) {
    box(0, 0, 20, 6, 4, 6, ...colors);
    box(0, 3, 20, 4, 3, 4, ...colors);
    box(0, 5, 20, 2, 3, 2, ...colors);
  },
  backdrop({ background, poly }) {
    background(() => poly(stone, [0, 0, 10], [1, 0, 10], [0, 2, 10]));
  },

  // A dormer with its slanted back left open in the roof of a rotated
  // house: rounding moves the rim slightly off its plane.
  rotatedDormer({ poly }) {
    const angle = 0.05,
      at = (u, y, v) => [
        u * Math.cos(angle) - v * Math.sin(angle),
        y,
        20 + u * Math.sin(angle) + v * Math.cos(angle),
      ];

    function prism(outline, v, open) {
      const [front, back] = [-v, v].map((v) =>
        outline.map(([u, y]) => at(u, y, v)),
      );
      poly(stone, ...front);
      poly(stone, ...back.toReversed());
      front.forEach((p, i) => {
        const j = (i + 1) % front.length;
        if (i !== open) poly(shadow, front[j], p, back[i], back[j]);
      });
    }
    const house = [
      [-3, 0],
      [3, 0],
      [3, 2],
      [0, 5],
      [-3, 2],
    ];
    const dormer = [
      [2.4, 2.3],
      [2.4, 3.8],
      [0.9, 3.8],
    ];
    prism(house, 4);
    prism(dormer, 0.65, 2);
  },
  collapsed({ poly }) {
    poly(stone, [0, 0, 10], [0.000001, 0, 10], [0, 1, 10]);
  },
};

export function createFixture(name, options) {
  if (!Object.hasOwn(fixtures, name)) throw Error("Caso sconosciuto: " + name);
  const model = createModel(options);
  fixtures[name](model);
  return model;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [, , name, file] = process.argv;
  if (!name || !file) {
    console.log(
      "node test/fixtures/models.js <caso> <file.TXT>\n" +
        Object.keys(fixtures).join(", "),
    );
    if (name) process.exitCode = 1;
  } else createFixture(name).save(file);
}
