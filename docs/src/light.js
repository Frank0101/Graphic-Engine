// Engine61.bas · SINGLE rounding on assignment, INT rounds down.
const single = Math.fround;
const ZMin = -50; // Original light reference, independent of the clipping planes.

export function createLight() {
  return { x: 0, y: 0, z: 1, LPow: 50, mode: "VSolid" };
}

const SinTab = [],
  CosTab = [];
for (let i = -45; i <= 45; i++) {
  SinTab[i] = single(Math.sin(i * 0.005));
  CosTab[i] = single(Math.cos(i * 0.005));
}

export function RotateLight(light, rx, ry, rz) {
  const { x, y, z } = light;
  const X2 = single(x * CosTab[rz] - y * SinTab[rz]);
  const Y2 = single(x * SinTab[rz] + y * CosTab[rz]);
  const Z2 = single(X2 * SinTab[ry] + z * CosTab[ry]);
  light.x = single(X2 * CosTab[ry] - z * SinTab[ry]);
  light.y = single(Y2 * CosTab[rx] - Z2 * SinTab[rx]);
  light.z = single(Y2 * SinTab[rx] + Z2 * CosTab[rx]);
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
    light.x * face.VNormX + light.y * face.VNormY + light.z * face.VNormZ,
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
  const x = p.X3D - light.x * ZMin,
    y = p.Y3D - light.y * ZMin,
    z = p.Z3D - light.z * ZMin;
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
