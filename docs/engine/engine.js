// '╔═════════════════════════════════╗
// '║░░ G R A P H I C   E N G I N E ░░║
// '╚═════════════════════════════════╝
// Engine61.bas · Francesco Cossu · 2003 - 2026

import {
  createLight,
  isLit,
  PoliNorm,
  variation,
  VLight,
  VShade,
} from "./light.js";
import { cameraRotation } from "./trig.js";
const Depth = 60;

// Nearest depth drawn: at human scale a doorway jamb passes within a metre.
const ZNear = 0.1;

// The 2003 engine saw 320 units ahead; the larger worlds need twice as far.
const Far = 640;

export function roundEven(v) {
  if (typeof v === "boolean") return v ? -1 : 0;
  const n = Math.floor(v);
  return v - n === 0.5 ? n + (n & 1) : Math.round(v);
}

function modelIndex(value, limit) {
  const n = roundEven(value);
  if (!Number.isSafeInteger(n) || n < 0 || n >= limit)
    throw Error("Indice o dimensione del modello non validi");
  return n;
}

function integer(v) {
  const n = roundEven(v);
  if (!Number.isFinite(n) || n < -32768 || n > 32767)
    throw Error("Overflow INTEGER");
  return n;
}

// far can bring the end of the view closer, to look at a detail by itself.
export function Engine(input, Future, walk, far = Far) {
  const ZMax = far - Depth;

  // Movement, original vertices and BSP fragments share the same rotation.
  const rotation = {};

  function cameraAngles() {
    if (rotation.yaw !== walk.yaw) {
      rotation.yaw = walk.yaw;
      rotation.horizontal = cameraRotation(walk.yaw);
    }
    if (rotation.pitch !== walk.pitch) {
      rotation.pitch = walk.pitch;
      rotation.vertical = cameraRotation(walk.pitch);
    }
    return rotation;
  }
  let Punti,
    Poligoni,
    NPunti,
    NPoligoni,
    NPoliBuff = 0,
    DimViewX,
    DimViewY,
    CentroX = 0,
    CentroY = 0,
    Zoom,
    ResVideo,
    VMode,
    cursor = 0;
  const TrsX = 0,
    TrsY = 0,
    TrsZ = 0.05;

  // 'Caricamento del modello e inizializzazione
  function Caricamento() {
    let N = 0;

    // 'Caricamento dell'intestazione
    ResVideo = integer(input[cursor++]);
    DimViewX = integer(input[cursor++]);
    DimViewY = integer(input[cursor++]);
    Zoom = integer(input[cursor++]);
    VMode = integer(input[cursor++]);
    NPunti = modelIndex(input[cursor++], 2 ** 31);
    NPoligoni = modelIndex(input[cursor++], 2 ** 31);
    if (cursor + NPunti * 3 + NPoligoni * 7 > input.length)
      throw Error("Modello incompleto");

    // 'Dimensionamento dei vettori
    Punti = Array.from({ length: NPunti + 1 }, () => ({
      X3D: 0,
      Y3D: 0,
      Z3D: 0,
      X2D: 0,
      Y2D: 0,
      OutRng: 0,
    }));
    Poligoni = Array.from({ length: NPoligoni + 1 }, () => ({
      Punto1: 0,
      Punto2: 0,
      Punto3: 0,
      ColorR: 0,
      ColorG: 0,
      ColorB: 0,
      ColRGB: 0,
      Culled: 0,
      OutRng: 0,
    }));

    if (ResVideo !== 3 || VMode !== 2 || DimViewX !== 1024 || DimViewY !== 768)
      throw Error("Formato video non supportato");

    // 'Caricamento dei punti
    for (N = 0; N <= NPunti - 1; N++) {
      Punti[N].X3D = input[cursor++];
      Punti[N].Y3D = input[cursor++];
      Punti[N].Z3D = input[cursor++];
    }

    // 'Caricamento dei poligoni
    for (N = 0; N <= NPoligoni - 1; N++) {
      Poligoni[N].Punto1 = modelIndex(input[cursor++], NPunti);
      Poligoni[N].Punto2 = modelIndex(input[cursor++], NPunti);
      Poligoni[N].Punto3 = modelIndex(input[cursor++], NPunti);
      Poligoni[N].ColorR = integer(input[cursor++]);
      Poligoni[N].ColorG = integer(input[cursor++]);
      Poligoni[N].ColorB = integer(input[cursor++]);
      Poligoni[N].Culled = integer(input[cursor++]);
    }

    // 'Orientamento dei poligoni
    // As in the BAS, the viewport centre is set later by SetVideoMode.
    Conversione();
    PoliCull(1);
    CheckRange();
  }

  // 'Segna i punti e i pol. fuori campo visivo
  function CheckRange() {
    let OutRng = 0,
      Flag = 0,
      N = 0;

    // 'Controllo dei punti
    for (N = 0; N <= NPunti - 1; N++) {
      if (Punti[N].Z3D + Depth < ZNear || Punti[N].Z3D > ZMax) {
        if (Punti[N].OutRng === 0) {
          Punti[N].OutRng = integer(1);
          Flag = integer(1);
        }
      } else {
        if (Punti[N].OutRng === 1) {
          Punti[N].OutRng = integer(0);
          Flag = integer(1);
        }
      }
    }
    if (Flag === 0) {
      return;
    }

    // 'Controllo dei poligoni
    for (N = 0; N <= NPoligoni - 1; N++) {
      OutRng = integer(0);
      if (
        Punti[Poligoni[N].Punto1].OutRng === 1 ||
        Punti[Poligoni[N].Punto2].OutRng === 1 ||
        Punti[Poligoni[N].Punto3].OutRng === 1
      ) {
        OutRng = integer(1);
      }
      if (Poligoni[N].OutRng !== OutRng) {
        Poligoni[N].OutRng = integer(OutRng);
      }
    }
  }

  // 'Converte in 2D i punti nel campo visivo
  function Conversione() {
    let N = 0;
    for (N = 0; N <= NPunti - 1; N++) {
      if (Punti[N].OutRng === 0) {
        Punti[N].X2D = Zoom * (Punti[N].X3D / (Punti[N].Z3D + Depth)) + CentroX;
        Punti[N].Y2D = Zoom * (Punti[N].Y3D / (Punti[N].Z3D + Depth)) + CentroY;
      }
    }
  }

  // Camera coordinates. Keep the two clipping planes separate from the light reference.
  function clipDepth(a, b, c) {
    let poly = [a, b, c];
    for (const limit of [ZNear - Depth, ZMax]) {
      const keep = limit === ZMax ? -1 : 1;
      let prev = poly[poly.length - 1],
        d = (prev.Z3D - limit) * keep;
      const out = [];
      for (const p of poly) {
        const e = (p.Z3D - limit) * keep;
        if ((d < 0 && e > 0) || (d > 0 && e < 0)) {
          const lo = prev.Z3D < p.Z3D ? prev : p,
            hi = lo === p ? prev : p;
          const r = (limit - lo.Z3D) / (hi.Z3D - lo.Z3D);
          out.push({
            X3D: lo.X3D + r * (hi.X3D - lo.X3D),
            Y3D: lo.Y3D + r * (hi.Y3D - lo.Y3D),
            Z3D: limit,

            // The same edge parameter applies before the camera transform.
            source:
              light.mode === "VShade"
                ? {
                    X3D: lo.source.X3D + r * (hi.source.X3D - lo.source.X3D),
                    Y3D: lo.source.Y3D + r * (hi.source.Y3D - lo.source.Y3D),
                    Z3D: lo.source.Z3D + r * (hi.source.Z3D - lo.source.Z3D),
                  }
                : null,
          });
        }
        if (e >= 0) out.push(p);
        prev = p;
        d = e;
      }
      if (out.length < 3) return [];
      poly = out;
    }
    return poly.map((p) => ({
      ...p,
      OutRng: 0,
      X2D: Zoom * (p.X3D / (p.Z3D + Depth)) + CentroX,
      Y2D: Zoom * (p.Y3D / (p.Z3D + Depth)) + CentroY,
    }));
  }

  function area2(a, b, c) {
    return (
      (b.X2D - a.X2D) * (c.Y2D - a.Y2D) - (b.Y2D - a.Y2D) * (c.X2D - a.X2D)
    );
  }

  function outside(a, b, c) {
    return (
      Math.max(a.Z3D, b.Z3D, c.Z3D) < ZNear - Depth ||
      Math.min(a.Z3D, b.Z3D, c.Z3D) > ZMax
    );
  }

  function offScreen(a, b, c) {
    return (
      Math.max(a.X2D, b.X2D, c.X2D) < 0 ||
      Math.max(a.Y2D, b.Y2D, c.Y2D) < 0 ||
      Math.min(a.X2D, b.X2D, c.X2D) >= DimViewX ||
      Math.min(a.Y2D, b.Y2D, c.Y2D) >= DimViewY
    );
  }
  let camera,
    cutBatch = [];

  function clipFragment(tree, i, f) {
    const { tri } = tree;
    const a = camera[tri[i + 1]],
      b = camera[tri[i + 2]],
      c = camera[tri[i + 3]];
    if (outside(a, b, c)) return;
    const all =
      a.Z3D + Depth >= ZNear &&
      a.Z3D <= ZMax &&
      b.Z3D + Depth >= ZNear &&
      b.Z3D <= ZMax &&
      c.Z3D + Depth >= ZNear &&
      c.Z3D <= ZMax;
    const poly = all ? [a, b, c] : clipDepth(a, b, c);
    for (let k = 2; k < poly.length; k++) {
      const p = poly[0],
        q = poly[k - 1],
        r = poly[k],
        det = area2(p, q, r);
      if (!det || (det > 0 && f.Culled !== 2)) continue;
      if (offScreen(p, q, r)) continue;
      tree.order[NPoliBuff++] = -cutBatch.length - 1;
      cutBatch.push(f, p, q, r);
    }
  }

  let orderedBSP = null;

  function BSPBuffer() {
    const tree = walk.tree;
    const { planes, index, tri, boxes, xyz, order, xy } = tree;
    cutBatch.length = 0;
    if (!camera) {
      camera = Punti.slice(0, NPunti);
      while (camera.length < xyz.length / 3) {
        const j = camera.length * 3;
        camera.push({
          X3D: 0,
          Y3D: 0,
          Z3D: 0,
          X2D: 0,
          Y2D: 0,
          source: lightPoint(xyz[j], xyz[j + 1], xyz[j + 2]),
        });
      }
    }
    NPoliBuff = 0;
    orderedBSP = tree;

    const X = walk.x,
      Y = walk.y,
      Z = walk.z;
    const {
      horizontal: { cos: c, sin: t },
      vertical: { cos: u, sin: v },
    } = cameraAngles();
    for (let i = 0; i < NPunti; i++) {
      xy[2 * i] = Punti[i].X2D;
      xy[2 * i + 1] = Punti[i].Y2D;
    }
    for (let j = NPunti * 3, k = NPunti * 2; j < xyz.length; j += 3, k += 2) {
      const x = xyz[j] - X,
        y = xyz[j + 1] - Y,
        z = xyz[j + 2] - Z,
        d = x * t + z * c,
        depth = d * u - y * v;
      const p = camera[k / 2];
      p.X3D = x * c - z * t;
      p.Y3D = y * u + d * v;
      p.Z3D = depth - Depth;
      if (depth < ZNear || depth > ZMax + Depth) continue;

      // Same projection as Conversione.
      p.X2D = xy[k] = Zoom * (p.X3D / depth) + CentroX;
      p.Y2D = xy[k + 1] = Zoom * (p.Y3D / depth) + CentroY;
    }

    // The view seen from the camera: the depth range and the four screen
    // edges, as planes through world space. A point is inside a plane when
    // n · (point - camera) + offset >= 0.
    const across = [c, 0, -t],
      up = [v * t, u, v * c],
      ahead = [u * t, -v, u * c],
      edge = (screen, centre, size, sign) =>
        screen.map((a, i) => sign * (Zoom * a + (centre - size) * ahead[i])),
      view = [
        [ahead, -ZNear],
        [ahead.map((a) => -a), ZMax + Depth],
        [edge(across, CentroX, 0, 1), 0],
        [edge(across, CentroX, DimViewX, -1), 0],
        [edge(up, CentroY, 0, 1), 0],
        [edge(up, CentroY, DimViewY, -1), 0],
      ].map(([n, offset]) => {
        // A centimetre of margin keeps rounding on the safe side.
        const l = Math.hypot(...n);
        return [...n.map((a) => a / l), offset / l + 0.01];
      });

    // Whether the box of node k lies wholly outside the view, and which
    // planes it still crosses: a subtree inside a plane needs no test on it.
    let crossed = 0;

    function outsideView(k, mask) {
      const b = k * 1.5;
      crossed = mask;
      for (let j = 0; j < 6; j++) {
        if (!(mask & (1 << j))) continue;
        const [nx, ny, nz, offset] = view[j],
          near =
            nx * (boxes[b + (nx > 0 ? 0 : 3)] - X) +
            ny * (boxes[b + (ny > 0 ? 1 : 4)] - Y) +
            nz * (boxes[b + (nz > 0 ? 2 : 5)] - Z) +
            offset,
          far =
            nx * (boxes[b + (nx > 0 ? 3 : 0)] - X) +
            ny * (boxes[b + (ny > 0 ? 4 : 1)] - Y) +
            nz * (boxes[b + (nz > 0 ? 5 : 2)] - Z) +
            offset;
        if (far < 0) return true;
        if (near >= 0) crossed &= ~(1 << j);
      }
      return false;
    }

    // Visit the far subtree first. The nearest fragment paints last.
    function visit(k, mask) {
      if (k < 0 || (mask && outsideView(k, mask))) return;
      mask = crossed;
      const b =
        planes[k] * X + planes[k + 1] * Y + planes[k + 2] * Z + planes[k + 3] >=
        0
          ? 1
          : 0;
      visit(index[k + b], mask);
      for (let i = index[k + 2]; i < index[k + 3]; i += 4) {
        const f = Poligoni[tri[i]];
        if (f.OutRng) {
          clipFragment(tree, i, f);
          continue;
        }
        if (f.Culled === 1) continue;
        const a = tri[i + 1] * 2,
          h = tri[i + 2] * 2,
          l = tri[i + 3] * 2;
        const x = xy[a],
          y = xy[a + 1],
          r = xy[h],
          s = xy[h + 1],
          m = xy[l],
          n = xy[l + 1];
        if ((r - x) * (n - y) === (m - x) * (s - y)) continue;
        if (
          Math.max(x, r, m) < 0 ||
          Math.max(y, s, n) < 0 ||
          Math.min(x, r, m) >= DimViewX ||
          Math.min(y, s, n) >= DimViewY
        )
          continue;
        order[NPoliBuff++] = i;
      }
      visit(index[k + 1 - b], mask);
    }
    if (tree.nodes) visit(0, 63);
  }

  const light = createLight();

  // Freeze the BASIC coordinate origin at spawn, with axes aligned to the world.
  // The perspective offset belongs to the old ZMin distance formula.
  const origin = { x: walk.x, y: walk.y, z: walk.z + Depth };

  function lightPoint(x, y, z) {
    return { X3D: x - origin.x, Y3D: y - origin.y, Z3D: z - origin.z };
  }

  let directionId = 0,
    lightingId = 0;
  const previous = {};

  function updateLighting() {
    if (!isLit(light)) return;
    const moved =
      light.LVettX !== previous.LVettX ||
      light.LVettY !== previous.LVettY ||
      light.LVettZ !== previous.LVettZ;
    if (moved) directionId++;
    if (moved || light.LPow !== previous.LPow) {
      lightingId++;
      Object.assign(previous, light);
    }
  }

  function draw(face, a, b, c) {
    if (light.mode === "VSolid") {
      Future.TRIFILL(a.X2D, a.Y2D, b.X2D, b.Y2D, c.X2D, c.Y2D, face.ColRGB);
      return;
    }
    if (face.lightingId !== lightingId) {
      face.variation = variation(face, light);
      face.color = VLight(face, face.variation);
      face.lightingId = lightingId;
    }
    if (light.mode === "VLight") {
      const color = face.color;
      Future.TRIGOUR(
        a.X2D,
        a.Y2D,
        b.X2D,
        b.Y2D,
        c.X2D,
        c.Y2D,
        color,
        color,
        color,
      );
    } else {
      Future.TRIGOUR(
        a.X2D,
        a.Y2D,
        b.X2D,
        b.Y2D,
        c.X2D,
        c.Y2D,
        VShade(face, face.variation, a.source, light, directionId),
        VShade(face, face.variation, b.source, light, directionId),
        VShade(face, face.variation, c.source, light, directionId),
      );
    }
  }

  function BSPSolid() {
    updateLighting();
    const { tri, order } = orderedBSP;
    for (let j = 0; j < NPoliBuff; j++) {
      const i = order[j];
      if (i < 0) {
        const k = -1 - i;
        draw(cutBatch[k], cutBatch[k + 1], cutBatch[k + 2], cutBatch[k + 3]);
      } else {
        draw(
          Poligoni[tri[i]],
          camera[tri[i + 1]],
          camera[tri[i + 2]],
          camera[tri[i + 3]],
        );
      }
    }
  }

  // 'Visualizza il modello con i vertici (8 bit)
  function VPoint() {
    let Flag = 0,
      N = 0;

    // Each vertex is kept or left out by itself, where the 2003 engine
    // dropped the whole polygon.
    function PSET(p, color) {
      if (p.OutRng === 1 || offScreen(p, p, p)) return;
      Future.PSET(p.X2D, p.Y2D, color);
      Flag = 1;
    }
    NPoliBuff = 0;
    for (N = 0; N <= NPoligoni - 1; N++) {
      Flag = 0;
      PSET(Punti[Poligoni[N].Punto1], Poligoni[N].ColRGB);
      PSET(Punti[Poligoni[N].Punto2], Poligoni[N].ColRGB);
      PSET(Punti[Poligoni[N].Punto3], Poligoni[N].ColRGB);
      NPoliBuff += Flag;
    }
  }

  // 'Visualizza il modello in wireframe (8 bit)
  function VWrFrm() {
    let N = 0;
    NPoliBuff = 0;
    for (N = 0; N <= NPoligoni - 1; N++) {
      if (Poligoni[N].OutRng === 0) {
        if (
          offScreen(
            Punti[Poligoni[N].Punto1],
            Punti[Poligoni[N].Punto2],
            Punti[Poligoni[N].Punto3],
          )
        )
          continue;
        Future.LINE(
          Punti[Poligoni[N].Punto1].X2D,
          Punti[Poligoni[N].Punto1].Y2D,
          Punti[Poligoni[N].Punto2].X2D,
          Punti[Poligoni[N].Punto2].Y2D,
          Poligoni[N].ColRGB,
        );
        Future.LINE(
          Punti[Poligoni[N].Punto2].X2D,
          Punti[Poligoni[N].Punto2].Y2D,
          Punti[Poligoni[N].Punto3].X2D,
          Punti[Poligoni[N].Punto3].Y2D,
          Poligoni[N].ColRGB,
        );
        Future.LINE(
          Punti[Poligoni[N].Punto3].X2D,
          Punti[Poligoni[N].Punto3].Y2D,
          Punti[Poligoni[N].Punto1].X2D,
          Punti[Poligoni[N].Punto1].Y2D,
          Poligoni[N].ColRGB,
        );
        NPoliBuff++;
      } else cutWire(Poligoni[N]);
    }
  }

  // The edges left of a polygon that crosses the near or the far plane.
  function cutWire(f) {
    const a = Punti[f.Punto1],
      b = Punti[f.Punto2],
      c = Punti[f.Punto3];
    if (outside(a, b, c)) return;
    const poly = clipDepth(a, b, c);
    if (poly.slice(2).every((r, i) => offScreen(poly[0], poly[i + 1], r)))
      return;

    // The side made by the plane is no edge of the polygon.
    poly.forEach((q, i) => {
      const p = poly.at(i - 1);
      if (p.Z3D !== q.Z3D || (q.Z3D !== ZNear - Depth && q.Z3D !== ZMax))
        Future.LINE(p.X2D, p.Y2D, q.X2D, q.Y2D, f.ColRGB);
    });
    NPoliBuff++;
  }

  // 'Gestisce il backface culling dei poligoni
  function PoliCull(Force) {
    let Culled = 0,
      X1 = 0,
      Y1 = 0,
      X2 = 0,
      Y2 = 0,
      X3 = 0,
      Y3 = 0,
      Fz = 0,
      Pr = 0,
      N = 0,
      DX = 0,
      DY = 0;
    for (N = 0; N <= NPoligoni - 1; N++) {
      if (Poligoni[N].OutRng === 0) {
        if (Poligoni[N].Culled < 2) {
          Culled = integer(0);

          // 'Assegna i riferimenti
          X1 = Punti[Poligoni[N].Punto1].X2D;
          Y1 = Punti[Poligoni[N].Punto1].Y2D;
          X2 = Punti[Poligoni[N].Punto2].X2D;
          Y2 = Punti[Poligoni[N].Punto2].Y2D;
          X3 = Punti[Poligoni[N].Punto3].X2D;
          Y3 = Punti[Poligoni[N].Punto3].Y2D;

          // 'Rileva la faccia mostrata
          DX = X2 - X1;
          DY = Y2 - Y1;
          if (DX !== 0 || DY !== 0) {
            if (Math.abs(DY) < Math.abs(DX)) {
              Fz = DY / DX;
              Pr = Y1 + Fz * (X3 - X1);
              if (Pr > Y3) {
                Culled = integer(1);
              }
              if (DX > 0) {
                Culled = integer(1 - Culled);
              }
            } else {
              Fz = DX / DY;
              Pr = X1 + Fz * (Y3 - Y1);
              if (Pr < X3) {
                Culled = integer(1);
              }
              if (DY > 0) {
                Culled = integer(1 - Culled);
              }
            }

            // 'Aggiorna il poligono
            if (Culled !== Poligoni[N].Culled) {
              if (Force === 0) {
                Poligoni[N].Culled = integer(Culled);
              } else {
                [Poligoni[N].Punto1, Poligoni[N].Punto2] = [
                  Poligoni[N].Punto2,
                  Poligoni[N].Punto1,
                ];
              }
            }
          }
        }
      }
    }
  }

  // 'Gestisce le impostazioni di visualizzazione
  function SetVideoMode() {
    Future.video(DimViewX, DimViewY);
    CentroX = integer(DimViewX / 2);
    CentroY = integer(DimViewY / 2);
    Conversione();

    // Reserve the first 16 entries and retain the six-bit VGA channels.
    const palette = new Map();
    for (let i = 0; i < NPoligoni; i++) {
      const p = Poligoni[i],
        { ColorR: r, ColorG: g, ColorB: b } = p;
      const key = (r << 16) | (g << 8) | b;
      if (!palette.has(key)) {
        const index = 16 + palette.size;
        palette.set(key, index);
        Future.ChangePal(index, r >> 2, g >> 2, b >> 2);
      }
      p.ColRGB = palette.get(key);
    }
  }

  // 'Effettua la rotazione dei punti del modello
  // The camera moves instead of the model: each frame starts again from the
  // vertices of the world, so that no rounding piles up.
  function Rotazione() {
    let X2 = 0,
      Y2 = 0,
      Z1 = 0,
      Z2 = 0,
      N = 0;
    const { horizontal, vertical } = cameraAngles(),
      { cos: CosY, sin: SinY } = horizontal,
      CosX = vertical.cos,
      SinX = -vertical.sin;
    for (N = 0; N <= NPunti - 1; N++) {
      X2 = walk.world[N][0] - walk.x;
      Y2 = walk.world[N][1] - walk.y;
      Z1 = walk.world[N][2] - walk.z;
      Z2 = X2 * SinY + Z1 * CosY;
      Punti[N].X3D = X2 * CosY - Z1 * SinY;
      Punti[N].Y3D = Y2 * CosX - Z2 * SinX;
      Punti[N].Z3D = Y2 * SinX + Z2 * CosX - (Depth + TrsZ);
    }
  }

  // 'Esegue la traslazione dei punti del modello
  function Traslazione() {
    let N = 0;
    for (N = 0; N <= NPunti - 1; N++) {
      Punti[N].X3D = Punti[N].X3D + TrsX;
      Punti[N].Y3D = Punti[N].Y3D + TrsY;
      Punti[N].Z3D = Punti[N].Z3D + TrsZ;
    }
  }

  // Vertices and wireframe show the whole model: no culling, no BSP order.
  const filled = () => light.mode !== "VPoint" && light.mode !== "VWrFrm";

  function paint() {
    if (filled()) BSPBuffer();
    Future.CLS();
    if (light.mode === "VPoint") VPoint();
    else if (light.mode === "VWrFrm") VWrFrm();
    else BSPSolid();
    Future.EMSPut();
  }
  Caricamento();
  SetVideoMode();

  // PoliCull has fixed the winding. Camera motion will overwrite Punti each frame.
  for (let i = 0; i < NPoligoni; i++) PoliNorm(Poligoni[i], Punti);
  for (let i = 0; i < NPunti; i++) {
    const p = Punti[i];
    p.source = lightPoint(p.X3D, p.Y3D, p.Z3D);
  }
  return {
    light,
    cameraAngles,
    repaint: paint,
    frame() {
      Rotazione();
      Traslazione();
      CheckRange();
      Conversione();
      if (filled()) PoliCull(0);
      paint();
    },
    state() {
      return { Punti, Poligoni, NPunti, NPoligoni, NPoliBuff };
    },
  };
}
