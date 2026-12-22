// The circuit: one closed loop painted around the rim of a giant soup bowl.
// The centreline is a Catmull-Rom spline through hand-placed control points;
// everything else (progress, laps, minimap, AI) reads sampled points from it.

export const WORLD = { w: 2800, h: 2000 };
export const TRACK_HALF = 118; // half the drivable rim width, in world units

const CONTROL = [
  [1420, 330], [1980, 380], [2380, 640], [2460, 1010], [2240, 1400],
  [1820, 1640], [1280, 1700], [760, 1580], [420, 1280], [340, 900],
  [520, 560], [950, 360],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// 720 samples around the rim; each carries its tangent so karts, the start
// grid and the AI all agree on which way "forward" is.
export const SAMPLES = (() => {
  const pts = [];
  const per = 60;
  for (let i = 0; i < CONTROL.length; i++) {
    const p0 = CONTROL[(i + CONTROL.length - 1) % CONTROL.length];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % CONTROL.length];
    const p3 = CONTROL[(i + 2) % CONTROL.length];
    for (let j = 0; j < per; j++) pts.push(catmull(p0, p1, p2, p3, j / per));
  }
  return pts.map(([x, y], i) => {
    const n = pts[(i + 1) % pts.length];
    const dx = n[0] - x, dy = n[1] - y;
    const len = Math.hypot(dx, dy) || 1;
    return { x, y, tx: dx / len, ty: dy / len, angle: Math.atan2(dy, dx) };
  });
})();

export const N = SAMPLES.length;
export const at = (i) => SAMPLES[((Math.round(i) % N) + N) % N];

// Nearest sample to a point, searched in a window around a hint so a kart
// never teleports its progress to the far side of the bowl.
export function nearestSample(x, y, hint) {
  let best = hint, bestD = Infinity;
  for (let k = -70; k <= 70; k++) {
    const i = ((hint + k) % N + N) % N;
    const s = SAMPLES[i];
    const d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

// Signed lateral offset from the centreline: positive = left of travel.
export function lateralOffset(x, y, index) {
  const s = SAMPLES[index];
  return (x - s.x) * -s.ty + (y - s.y) * s.tx;
}

// Decorative soup contents, placed once with a seeded scatter inside the
// bowl's inner pool (well away from the rim) plus garnishes on the table.
export function seededScatter(seed, count, cx, cy, rx, ry) {
  let s = seed >>> 0;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const out = [];
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd());
    out.push({ x: cx + Math.cos(a) * rx * r, y: cy + Math.sin(a) * ry * r, r: 0.5 + rnd(), rot: rnd() * Math.PI * 2 });
  }
  return out;
}
