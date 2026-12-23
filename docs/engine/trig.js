// Five samples per original QBasic step.
const turn = 2 * Math.PI;
const samplesPerRadian = 1000;
const last = Math.floor(turn * samplesPerRadian);
const SinTab = new Float64Array(last + 1);
const CosTab = new Float64Array(last + 1);
for (let i = 0; i <= last; i++) {
  const angle = i / samplesPerRadian;
  SinTab[i] = Math.sin(angle);
  CosTab[i] = Math.cos(angle);
}

export function cameraRotation(angle) {
  const position = (Math.abs(angle) % turn) * samplesPerRadian;
  const i = Math.floor(position);

  // The final interval to 2π is shorter than one sample.
  const next = i === last ? 0 : i + 1;
  const fraction =
    (position - i) / (i === last ? turn * samplesPerRadian - last : 1);
  const sin = SinTab[i] + fraction * (SinTab[next] - SinTab[i]);
  const cos = CosTab[i] + fraction * (CosTab[next] - CosTab[i]);
  return { sin: angle < 0 ? -sin : sin, cos };
}
