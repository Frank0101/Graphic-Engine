// Engine61.bas · INT rounds down, INTEGER to the nearest even.
const ZMin = -50; // Original light reference, independent of the clipping planes.

// The light keeps still in front of the camera, as in 2003: LVett is its
// direction and LVett * ZMin its place, in the coordinates of the camera.
export function createLight() {
  return { LVettX: 0, LVettY: 0, LVettZ: 1, LPow: 50, mode: "VSolid" };
}

// Whether the light takes part in the current rendering mode.
export function isLit({ mode }) {
  return mode === "VLight" || mode === "VShade";
}

// 'Calcola il vettore normale del poligono
export function PoliNorm(face, points) {
  // 'Prende 2 vettori complanari
  const a = points[face.Punto1],
    b = points[face.Punto2],
    c = points[face.Punto3];
  const V1X = b.X3D - a.X3D,
    V1Y = b.Y3D - a.Y3D,
    V1Z = b.Z3D - a.Z3D;
  const V2X = c.X3D - a.X3D,
    V2Y = c.Y3D - a.Y3D,
    V2Z = c.Z3D - a.Z3D;

  // 'Calcola il vett. perpendicolare
  const x = V1Y * V2Z - V1Z * V2Y,
    y = V1Z * V2X - V1X * V2Z,
    z = V1X * V2Y - V1Y * V2X;

  // 'Normalizza il vettore
  const Ro = Math.sqrt(x * x + y * y + z * z) || 1;
  face.VNormX = x / Ro;
  face.VNormY = y / Ro;
  face.VNormZ = z / Ro;
}

// 'Ruota i vettori normali dei poligoni
// PoliNorm leaves the normal in the world: each turn starts again from there.
export function RotateNorm(face, { CosX, SinX, CosY, SinY }) {
  const X2 = face.VNormX;
  const Y2 = face.VNormY;
  const Z2 = X2 * SinY + face.VNormZ * CosY;
  return {
    VNX: X2 * CosY - face.VNormZ * SinY,
    VNY: Y2 * CosX - Z2 * SinX,
    VNZ: Y2 * SinX + Z2 * CosX,
  };
}

export function variation({ VNX, VNY, VNZ }, light) {
  const Angolo = light.LVettX * VNX + light.LVettY * VNY + light.LVettZ * VNZ;
  return Math.floor(Angolo * light.LPow) + light.LPow;
}

function channel(value) {
  const n = Math.floor(value);
  const rounded = value - n === 0.5 ? n + (n & 1) : Math.round(value);
  return Math.min(255, Math.max(0, rounded));
}

// 'VSolid + illuminazione dinamica (16/32 bit)
export function VLight(face, Variazione) {
  // 'Calcola il colore del poligono
  return (
    (channel(face.ColorR - Variazione) << 16) |
    (channel(face.ColorG - Variazione) << 8) |
    channel(face.ColorB - Variazione)
  );
}

// 'VLight + sfumatura dei poligoni (16/32 bit)
export function VShade(face, Variazione, p, light) {
  // 'Distanze dei punti dalla luce
  const Dist =
    Math.sqrt(
      (p.X3D - light.LVettX * ZMin) ** 2 +
        (p.Y3D - light.LVettY * ZMin) ** 2 +
        (p.Z3D - light.LVettZ * ZMin) ** 2,
    ) + ZMin;
  return VLight(face, Variazione + Dist * 2);
}
