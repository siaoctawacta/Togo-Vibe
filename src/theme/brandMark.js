// Geometry of the TogoPulse mark: a gold map pin standing on a pulse line,
// with the white star on red from the Togolese flag in its head.
// Drawn on a 1024 × 1024 canvas. Plain CommonJS so scripts/brand/build-icons.js
// (Node) and the app (BrandMark.tsx) share the same shape.

const SIZE = 1024;
const CX = 512;
const R = 200; // pin head radius
const D = 350; // head centre to tip
const SPIKE = 65; // pulse amplitude
const CY = 404; // head centre: keeps pin + pulse vertically centred

const r = (n) => Math.round(n * 10) / 10;

function pinPath() {
  // Tangent points from the tip to the head circle.
  const phi = Math.acos(R / D);
  const dx = R * Math.sin(phi);
  const dy = R * Math.cos(phi);
  const tipY = CY + D;
  return `M${CX} ${tipY} L${r(CX + dx)} ${r(CY + dy)} A${R} ${R} 0 1 0 ${r(CX - dx)} ${r(CY + dy)} Z`;
}

function starPath(cx, cy, outer) {
  const inner = outer * 0.382;
  const pts = [];
  for (let k = 0; k < 10; k++) {
    const a = ((-90 + 36 * k) * Math.PI) / 180;
    const rad = k % 2 === 0 ? outer : inner;
    pts.push(`${r(cx + rad * Math.cos(a))} ${r(cy + rad * Math.sin(a))}`);
  }
  return `M${pts.join(' L')} Z`;
}

function pulsePath() {
  const y = CY + D; // the pin's tip sits on the line
  const left = [190, 330, 365, 415, 450];
  const [x0, x1, x2, x3, x4] = left;
  const m = (x) => 2 * CX - x;
  return [
    `M${x0} ${y} H${x1} L${x2} ${y - SPIKE} L${x3} ${y + SPIKE} L${x4} ${y}`,
    `H${m(x4)} L${m(x3)} ${y + SPIKE} L${m(x2)} ${y - SPIKE} L${m(x1)} ${y} H${m(x0)}`,
  ].join(' ');
}

module.exports = {
  size: SIZE,
  pin: pinPath(),
  /** Softens the pin's tip: stroke the pin in its own colour with round joins. */
  pinStroke: 24,
  disc: { cx: CX, cy: CY, r: 118 },
  star: starPath(CX, CY, 78),
  pulse: pulsePath(),
  pulseWidth: 34,
};
