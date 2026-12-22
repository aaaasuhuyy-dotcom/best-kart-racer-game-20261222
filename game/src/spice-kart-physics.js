// Kart physics + the one deep mechanic: DRIFTING FILLS THE SPICE METER.
// Four spice levels (Mild, Medium, Hot, Inferno). Each level raises top
// speed and engine push, but the kart gets greasier: lateral grip falls,
// so a fully-spiced kart is fast and treacherous. Spice bleeds away when
// you stop drifting, so the fast line is a chain of drifts corner to corner.
import { at, nearestSample, lateralOffset, TRACK_HALF, N } from './bowl-circuit.js';

export const SPICE_LEVELS = [
  { name: 'MILD',    top: 430, push: 560, grip: 9.5, color: '#ffd94d' },
  { name: 'MEDIUM',  top: 485, push: 640, grip: 8.0, color: '#ff9d2e' },
  { name: 'HOT',     top: 545, push: 730, grip: 6.4, color: '#ff5a1f' },
  { name: 'INFERNO', top: 620, push: 840, grip: 4.9, color: '#ff2e2e' },
];
export const spiceLevel = (meter) => Math.min(3, Math.floor(meter / 25));

export function makeKart(def, slot) {
  // Grid slots sit behind the start line (sample 0), two abreast.
  const back = 26 + Math.floor(slot / 2) * 34;
  const s = at(-back);
  const side = slot % 2 === 0 ? -52 : 52;
  return {
    ...def, slot,
    x: s.x + -s.ty * side, y: s.y + s.tx * side,
    angle: s.angle, vx: 0, vy: 0,
    sample: ((N - back) % N + N) % N, progress: -back, lap: 1,
    spice: 0, drifting: false, driftDir: 0,
    item: null, shield: 0, star: 0, spin: 0, boost: 0,
    finished: false, finishTime: 0, aiOffset: 0, aiSkill: 1,
    wheelie: 0, squash: 0, nameTag: def.name,
  };
}

// input: {throttle:-1..1, steer:-1..1, drift:boolean}
export function stepKart(k, input, dt, raceLive) {
  const lvl = SPICE_LEVELS[spiceLevel(k.spice)];
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  let fwd = k.vx * fx + k.vy * fy;
  let lat = k.vx * -fy + k.vy * fx;

  if (k.spin > 0) {
    k.spin -= dt;
    k.angle += dt * 11;
    input = { throttle: 0, steer: 0, drift: false };
  }

  const speedRatio = Math.min(1, Math.abs(fwd) / 260);
  const wantDrift = input.drift && Math.abs(input.steer) > 0.1 && fwd > 190 && raceLive;
  if (wantDrift && !k.drifting) k.driftDir = Math.sign(input.steer);
  k.drifting = wantDrift;

  // Steering: sharper at speed, extra yaw while drifting.
  const turnRate = (1.55 + (k.drifting ? 0.85 : 0)) * (0.35 + 0.65 * speedRatio);
  if (raceLive) k.angle += input.steer * turnRate * dt * (fwd < -10 ? -1 : 1);

  // Engine: spice level sets the ceiling; chili/star boosts punch past it.
  const top = lvl.top + (k.boost > 0 ? 190 : 0) + (k.star > 0 ? 130 : 0);
  if (raceLive && input.throttle > 0) {
    const push = lvl.push * input.throttle * Math.max(0, 1 - fwd / (top * 1.12));
    fwd += push * dt;
  } else if (raceLive && input.throttle < 0) {
    fwd += (fwd > 20 ? -720 : -260) * dt; // brake, then reverse
    if (fwd < -150) fwd = -150;
  }

  // The spice bargain: drift to gain, coast and it cools.
  if (k.drifting) k.spice = Math.min(100, k.spice + dt * 30);
  else k.spice = Math.max(0, k.spice - dt * (k.boost > 0 ? 2 : 7.5));

  // Grip: kill lateral slide at the level's rate; drifting keeps the slide.
  const grip = k.drifting ? 1.6 : lvl.grip * (k.onBroth ? 0.32 : 1);
  lat *= Math.exp(-grip * dt);
  fwd *= Math.exp(-(k.offTrack ? 1.5 : 0.22) * dt);
  if (k.offTrack && fwd > 215) fwd = Math.max(215, fwd - 520 * dt); // soup drag

  const nfx = Math.cos(k.angle), nfy = Math.sin(k.angle);
  k.vx = nfx * fwd + -nfy * lat;
  k.vy = nfy * fwd + nfx * lat;
  k.x += k.vx * dt;
  k.y += k.vy * dt;
  k.speed = fwd;
  k.boost = Math.max(0, k.boost - dt);
  k.shield = Math.max(0, k.shield - dt);
  k.star = Math.max(0, k.star - dt);
  k.squash = Math.max(0, k.squash - dt * 4);

  // Track progress: nearest rim sample + lap counting across the line.
  const near = nearestSample(k.x, k.y, k.sample);
  const prev = k.sample;
  k.sample = near.index;
  k.offTrack = near.dist > TRACK_HALF - 6;
  k.lateral = lateralOffset(k.x, k.y, near.index);
  let delta = near.index - prev;
  if (delta > N / 2) delta -= N;
  if (delta < -N / 2) delta += N;
  if (raceLive && !k.finished) {
    k.progress += delta;
    const newLap = Math.floor(k.progress / N) + 1;
    if (newLap > k.lap) { k.lap = newLap; k.justLapped = true; }
  }
  return k;
}

// Kart-to-kart contact: soft circle push; a star kart bowls rivals aside.
export function collideKarts(karts) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 62 * 62 || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, push = (62 - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const starHit = (a.star > 0) !== (b.star > 0);
        const impulse = starHit ? -rel * 1.5 + 160 : -rel * 0.55;
        a.vx -= nx * impulse * (b.star > 0 ? 1.6 : 0.5);
        a.vy -= ny * impulse * (b.star > 0 ? 1.6 : 0.5);
        b.vx += nx * impulse * (a.star > 0 ? 1.6 : 0.5);
        b.vy += ny * impulse * (a.star > 0 ? 1.6 : 0.5);
        if (starHit) (a.star > 0 ? b : a).spin = Math.max((a.star > 0 ? b : a).spin, 0.9);
        a.squash = b.squash = 1;
      }
    }
  }
}
