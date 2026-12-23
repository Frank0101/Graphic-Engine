// Engine61.bas · SINGLE rounding on assignment, INT rounds down.
import { lightRotation } from "./trig.js";
const single = Math.fround;
const ZMin = -50; // Original light reference, independent of the clipping planes.

export function createLight() {
  return { LVettX: 0, LVettY: 0, LVettZ: 1, LPow: 50, mode: "VSolid" };
}

// Whether the light takes part in the current rendering mode.
export function isLit({ mode }) {
  return mode === "VLight" || mode === "VShade";
}

export function RotateLight(light, LRotX, LRotY, LRotZ) {
  const { LVettX, LVettY, LVettZ } = light;
  const X = lightRotation(LRotX),
    Y = lightRotation(LRotY),
    Z = lightRotation(LRotZ);
  const X2 = single(LVettX * Z.cos - LVettY * Z.sin);
  const Y2 = single(LVettX * Z.sin + LVettY * Z.cos);
  const Z2 = single(X2 * Y.sin + LVettZ * Y.cos);
  light.LVettX = single(X2 * Y.cos - LVettZ * Y.sin);
  light.LVettY = single(Y2 * X.cos - Z2 * X.sin);
  light.LVettZ = single(Y2 * X.sin + Z2 * X.cos);
}

export function PoliNorm(face, points) {
  // 'Prende 2 vettori complanari
  const a = points[face.Punto1],
    b = points[face.Punto2],
    c = points[face.Punto3];
  const V1X = single(b.X3D - a.X3D),
    V1Y = single(b.Y3D - a.Y3D),
    V1Z = single(b.Z3D - a.Z3D);
  const V2X = single(c.X3D - a.X3D),
    V2Y = single(c.Y3D - a.Y3D),
    V2Z = single(c.Z3D - a.Z3D);

  // 'Calcola il vett. perpendicolare
  const x = single(V1Y * V2Z - V1Z * V2Y),
    y = single(V1Z * V2X - V1X * V2Z),
    z = single(V1X * V2Y - V1Y * V2X);

  // 'Normalizza il vettore
  const Ro = single(Math.sqrt(x * x + y * y + z * z)) || 1;
  face.VNormX = single(x / Ro);
  face.VNormY = single(y / Ro);
  face.VNormZ = single(z / Ro);
}

export function variation(face, light) {
  const Angolo = single(
    light.LVettX * face.VNormX +
      light.LVettY * face.VNormY +
      light.LVettZ * face.VNormZ,
  );
  return Math.floor(Angolo * light.LPow) + light.LPow;
}

function channel(value) {
  const n = Math.floor(value);
  const rounded = value - n === 0.5 ? n + (n & 1) : Math.round(value);
  return Math.min(255, Math.max(0, rounded));
}

export function VLight(face, Variazione) {
  // 'Calcola il colore del poligono
  return (
    (channel(face.ColorR - Variazione) << 16) |
    (channel(face.ColorG - Variazione) << 8) |
    channel(face.ColorB - Variazione)
  );
}

function distanceTerm(p, light) {
  // 'Distanze dei punti dalla luce
  const x = p.X3D - light.LVettX * ZMin,
    y = p.Y3D - light.LVettY * ZMin,
    z = p.Z3D - light.LVettZ * ZMin;
  const Dist = single(Math.sqrt(x * x + y * y + z * z) + ZMin);
  return Dist * 2;
}

// Shared world vertices keep their distance across frames. A new clipping
// intersection gets a fresh point, even when the light has not moved.
export function VShade(face, Variazione, p, light, directionId) {
  if (directionId === undefined)
    return VLight(face, Variazione + distanceTerm(p, light));
  if (p.directionId !== directionId) {
    p.distance = distanceTerm(p, light);
    p.directionId = directionId;
  }
  return VLight(face, Variazione + p.distance);
}
