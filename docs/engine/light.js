// Engine61.bas · Colours are rounded once, when they become RGB.

// The light goes with the camera. For VLight it has a direction, LVett, always
// ahead; for VShade a place, the eye, Depth behind the origin of Z3D.
export function createLight(Depth) {
  return { LVettX: 0, LVettY: 0, LVettZ: 1, Depth, LPow: 50, mode: "VSolid" };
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
  face.VNormX = V1Y * V2Z - V1Z * V2Y;
  face.VNormY = -(V1X * V2Z - V1Z * V2X);
  face.VNormZ = V1X * V2Y - V1Y * V2X;

  // 'Normalizza il vettore
  const Ro =
    Math.sqrt(face.VNormX ** 2 + face.VNormY ** 2 + face.VNormZ ** 2) || 1;
  face.VNormX = face.VNormX / Ro;
  face.VNormY = face.VNormY / Ro;
  face.VNormZ = face.VNormZ / Ro;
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
  return Angolo * light.LPow + light.LPow;
}

// A channel darkened by Variazione.
function channel(color, Variazione) {
  return Math.min(255, Math.round(Math.max(0, color - Variazione)));
}

// 'VSolid + illuminazione dinamica (16/32 bit)
export function VLight(face, Variazione) {
  // 'Calcola il colore del poligono
  return (
    (channel(face.ColorR, Variazione) << 16) |
    (channel(face.ColorG, Variazione) << 8) |
    channel(face.ColorB, Variazione)
  );
}

// 'VLight + sfumatura dei poligoni (16/32 bit)
// In 2003 the shades came from the distance. Here point p, on a face with
// normal norm, takes the light along the line that reaches it from its place.
export function VShade(face, norm, p, { Depth, LPow }) {
  const X = p.X3D,
    Y = p.Y3D,
    Z = p.Z3D + Depth;

  // 'Distanze dei punti dalla luce
  const Dist = Math.sqrt(X ** 2 + Y ** 2 + Z ** 2) || 1;
  const ray = { LVettX: X / Dist, LVettY: Y / Dist, LVettZ: Z / Dist, LPow };
  return VLight(face, variation(norm, ray));
}
