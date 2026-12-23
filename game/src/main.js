// BAKSO BOWL GRAND PRIX — eight street-food karts race three laps around
// the rim of a giant soup bowl. Drifting fills your SPICE METER: the hotter
// you run (Mild → Medium → Hot → Inferno) the faster you go and the
// greasier the kart gets. Chili boosts, lime slicks, kerupuk shields and
// a star round out the item box; dumplings, tofu and broth puddles litter
// the rim. First across the checkered line after lap 3 wins the bowl.
import { SAMPLES, WORLD, TRACK_HALF, at, N } from './bowl-circuit.js';
import { makeKart, stepKart, collideKarts, SPICE_LEVELS, spiceLevel } from './spice-kart-physics.js';
import { paintStaticWorld, drawKart, roundRect, PALETTE } from './render-bowl-world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = 1280, H = 720;
const LAPS = 3;

const RACERS = [
  { name: 'YOU · BAKSO', sprite: 'kart-bakso', color: '#d93a1e', player: true },
  { name: 'SIOMAY', sprite: 'kart-siomay', color: '#f2a71b' },
  { name: 'TAHU', sprite: 'kart-tahu', color: '#e8cf9e' },
  { name: 'PANGSIT', sprite: 'kart-pangsit', color: '#c96a1e' },
  { name: 'TELUR', sprite: 'kart-telur', color: '#ff9d2e' },
  { name: 'KERUPUK', sprite: 'kart-kerupuk', color: '#e58e7a' },
  { name: 'CABAI', sprite: 'kart-cabai', color: '#ff2e2e' },
  { name: 'JERUK', sprite: 'kart-jeruk', color: '#7ac74f' },
];
const ITEMS = [
  { id: 'chili', name: 'CHILI BOOST!', sprite: 'item-cabai-boost' },
  { id: 'lime', name: 'LIME SLICK!', sprite: 'item-jeruk-licin' },
  { id: 'shield', name: 'KERUPUK SHIELD!', sprite: 'item-kerupuk-perisai' },
  { id: 'star', name: 'STAR POWER!', sprite: 'item-bintang' },
];

const imageNames = [...RACERS.map((r) => r.sprite), ...ITEMS.map((i) => i.sprite),
  'rintangan-pangsit', 'rintangan-tahu', 'rintangan-bakso', 'genangan-kuah'];
const images = {};
let staticWorld = null;

let seed = 20261222;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

const state = {
  phase: 'loading', // countdown | racing | finished
  time: 0, raceTime: 0, countdown: 3.6,
  karts: [], particles: [], slicks: [], banner: null, bannerUntil: 0,
  camera: { x: 1400, y: 1000, zoom: 0.92 },
  shake: 0, muted: false,
};

// Item pads, obstacles and broth puddles pinned to rim samples so they sit
// on the racing surface every run.
function trackProp(sample, side, kind, sprite, radius) {
  const s = at(sample);
  return { x: s.x + -s.ty * side, y: s.y + s.tx * side, kind, sprite, radius, sample, side, respawn: 0, rot: rnd() * 6.28 };
}
const itemPads = [70, 150, 235, 320, 405, 490, 575, 660].flatMap((s) => [
  trackProp(s, -58, 'item', null, 40), trackProp(s, 58, 'item', null, 40),
]);
const obstacles = [
  trackProp(112, 30, 'bump', 'rintangan-pangsit', 40),
  trackProp(196, -44, 'bump', 'rintangan-tahu', 40),
  trackProp(278, 52, 'bump', 'rintangan-bakso', 38),
  trackProp(364, -30, 'bump', 'rintangan-pangsit', 40),
  trackProp(448, 44, 'bump', 'rintangan-tahu', 40),
  trackProp(532, -52, 'bump', 'rintangan-bakso', 38),
  trackProp(616, 26, 'bump', 'rintangan-pangsit', 40),
  trackProp(692, -38, 'bump', 'rintangan-tahu', 40),
];
const puddles = [92, 258, 424, 590].map((s, i) => trackProp(s, i % 2 ? 34 : -34, 'broth', 'genangan-kuah', 74));

function resetRace() {
  seed = 20261222;
  state.karts = RACERS.map((r, i) => {
    const k = makeKart(r, i);
    k.aiSkill = 0.9 + rnd() * 0.14;
    k.aiOffset = (rnd() - 0.5) * 110;
    k.aiWander = rnd() * 6.28;
    return k;
  });
  state.particles = [];
  state.slicks = [];
  state.phase = 'countdown';
  state.countdown = 3.6;
  state.raceTime = 0;
  for (const p of itemPads) p.respawn = 0;
}
const player = () => state.karts[0];
const standings = () => [...state.karts].sort((a, b) =>
  (b.finished - a.finished) || (a.finished ? a.finishTime - b.finishTime : b.progress - a.progress));
const playerPlace = () => standings().indexOf(player()) + 1;
const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][n] || 'th');

function banner(text, sub = '', secs = 1.8) {
  state.banner = { text, sub };
  state.bannerUntil = state.time + secs;
}

// --- sound: tiny synthesized engine blips, no audio files -----------------
let audio = null;
function beep(freq, dur = 0.12, type = 'square', gain = 0.05) {
  if (state.muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + dur);
  } catch { /* silent is fine */ }
}

// --- input -----------------------------------------------------------------
const keys = {};
addEventListener('keydown', (e) => {
  keys[e.key.toLowerCase()] = true;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) e.preventDefault();
  if (e.key.toLowerCase() === 'r' && state.phase === 'finished') resetRace();
  if (e.key.toLowerCase() === 'm') state.muted = !state.muted;
  if ((e.key === ' ' || e.key.toLowerCase() === 'e') && state.phase === 'racing') useItem(player());
});
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('pointerdown', () => { if (state.phase === 'racing') useItem(player()); });

function playerInput() {
  return {
    throttle: (keys.arrowup || keys.w ? 1 : 0) + (keys.arrowdown || keys.s ? -1 : 0),
    steer: (keys.arrowright || keys.d ? 1 : 0) + (keys.arrowleft || keys.a ? -1 : 0),
    drift: !!(keys.shift || keys[' ']),
  };
}

// --- items -----------------------------------------------------------------
function useItem(k) {
  if (!k.item || k.finished) return;
  const item = k.item;
  k.item = null;
  if (item.id === 'chili') { k.boost = 1.6; k.spice = Math.min(100, k.spice + 18); }
  if (item.id === 'shield') k.shield = 9;
  if (item.id === 'star') { k.star = 6; k.spice = Math.min(100, k.spice + 25); }
  if (item.id === 'lime') {
    state.slicks.push({ x: k.x - Math.cos(k.angle) * 70, y: k.y - Math.sin(k.angle) * 70, owner: k, life: 22 });
  }
  if (k.player) { banner(item.name, '', 1.1); beep(880, 0.15, 'square', 0.06); }
  burst(k.x, k.y, item.id === 'chili' ? '#ff5a1f' : '#ffd94d', 16, 190);
}

function burst(x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2, v = speed * (0.35 + rnd());
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.55 + rnd() * 0.4, color, size: 4 + rnd() * 7 });
  }
}

// --- AI: chase a point up the rim, wander laterally, drift the corners ----
function aiInput(k, dt) {
  const look = 46 + Math.abs(k.speed || 0) * 0.09;
  k.aiWander += dt * 0.35;
  let offset = k.aiOffset + Math.sin(k.aiWander) * 34;
  for (const o of obstacles) { // shy away from dumplings ahead
    const dx = o.x - k.x, dy = o.y - k.y;
    if (dx * dx + dy * dy < 190 * 190) offset += (k.lateral > 0 ? 46 : -46);
  }
  offset = Math.max(-TRACK_HALF + 34, Math.min(TRACK_HALF - 34, offset));
  const t = at(k.sample + look);
  const tx = t.x + -t.ty * offset, ty = t.y + t.tx * offset;
  let diff = Math.atan2(ty - k.y, tx - k.x) - k.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  // Rubber-banding keeps the pack honest but beatable.
  const gap = player().progress - k.progress;
  const pace = k.aiSkill + Math.max(-0.05, Math.min(0.07, gap / 2600));
  const corner = Math.abs(diff) > 0.42 && (k.speed || 0) > 300;
  if (k.item && rnd() < dt * 0.25) useItem(k);
  return {
    throttle: Math.abs(diff) > 1.15 ? 0.25 : pace,
    steer: Math.max(-1, Math.min(1, diff * 2.4)),
    drift: corner,
  };
}

// --- race logic --------------------------------------------------------------
function update(dt) {
  state.time += dt;
  if (state.phase === 'countdown') {
    const before = Math.ceil(state.countdown);
    state.countdown -= dt;
    const after = Math.ceil(state.countdown);
    if (after !== before && after > 0) beep(440, 0.12);
    if (state.countdown <= 0) { state.phase = 'racing'; banner('GO!', 'drift the corners — hotter is faster', 1.4); beep(880, 0.3); }
  }
  const live = state.phase === 'racing';
  if (live) state.raceTime += dt;

  for (const k of state.karts) {
    const input = k.finished ? { throttle: 0.4, steer: 0, drift: false }
      : k.player ? playerInput() : aiInput(k, dt);
    k.onBroth = puddles.some((p) => (p.x - k.x) ** 2 + (p.y - k.y) ** 2 < p.radius ** 2);
    stepKart(k, input, dt, live);
    if (k.justLapped) {
      k.justLapped = false;
      if (k.lap > LAPS && !k.finished) {
        k.finished = true;
        k.finishTime = state.raceTime;
        if (k.player) {
          state.phase = 'finished';
          banner(ordinal(playerPlace()) + ' PLACE!', 'press R to race the bowl again', 99);
          beep(660, 0.2); setTimeout(() => beep(880, 0.25), 180); setTimeout(() => beep(1320, 0.4), 380);
          burst(k.x, k.y, '#ffd94d', 60, 340);
        }
      } else if (k.player && k.lap <= LAPS) {
        banner(k.lap === LAPS ? 'FINAL LAP!' : 'LAP ' + k.lap + ' / ' + LAPS, '', 1.6);
        beep(740, 0.16);
      }
    }
    // Spice flames + broth-steam drift smoke: big flame tongues in the
    // level colour, plus pale steam puffs that swell as they rise, so a
    // drifting kart reads at a glance even in a still frame.
    if (live && (k.speed || 0) > 200 && (k.drifting || spiceLevel(k.spice) >= 2 || k.boost > 0)) {
      const lvl = spiceLevel(k.spice);
      state.particles.push({
        x: k.x - Math.cos(k.angle) * 52, y: k.y - Math.sin(k.angle) * 52,
        vx: -Math.cos(k.angle) * 120 + (rnd() - 0.5) * 60,
        vy: -Math.sin(k.angle) * 120 + (rnd() - 0.5) * 60,
        life: 0.45, color: SPICE_LEVELS[lvl].color, size: 9 + lvl * 5 + rnd() * 7, flame: true,
      });
      if (k.drifting || lvl === 3) state.particles.push({
        x: k.x - Math.cos(k.angle) * 40 + (rnd() - 0.5) * 36,
        y: k.y - Math.sin(k.angle) * 40 + (rnd() - 0.5) * 36,
        vx: -Math.cos(k.angle) * 55 + (rnd() - 0.5) * 40,
        vy: -Math.sin(k.angle) * 55 - 46,
        life: 0.8, color: '#fff6e0', size: 13 + rnd() * 9, steam: true,
      });
    }
    if (k.player && live) {
      const lvl = spiceLevel(k.spice);
      if (lvl > (k.lastLevel || 0) && lvl >= 2) banner(SPICE_LEVELS[lvl].name + '!', lvl === 3 ? 'maximum speed, minimum grip' : 'hotter = faster, greasier', 1.2);
      k.lastLevel = lvl;
    }
  }
  collideKarts(state.karts);

  // Item pads hand out a random item to anyone without one.
  for (const pad of itemPads) {
    pad.respawn = Math.max(0, pad.respawn - dt);
    if (pad.respawn > 0 || !live) continue;
    for (const k of state.karts) {
      if (!k.item && (pad.x - k.x) ** 2 + (pad.y - k.y) ** 2 < 52 ** 2) {
        k.item = ITEMS[Math.floor(rnd() * ITEMS.length)];
        pad.respawn = 7;
        if (k.player) { banner('GOT: ' + k.item.name, 'SPACE / click to use', 1.2); beep(990, 0.12); }
        burst(pad.x, pad.y, '#7ac74f', 12, 150);
        break;
      }
    }
  }
  // Obstacles: bounce off, unless shielded or starring (then smash through).
  for (const o of obstacles) {
    for (const k of state.karts) {
      const dx = k.x - o.x, dy = k.y - o.y, d2 = dx * dx + dy * dy;
      if (d2 > (o.radius + 34) ** 2 || d2 === 0) continue;
      const d = Math.sqrt(d2);
      if (k.star > 0 || k.shield > 0) {
        if (k.shield > 0 && k.star <= 0) k.shield = 0;
        o.smashed = 4;
        burst(o.x, o.y, '#e8cf9e', 22, 240);
        if (k.player) { banner('SMASHED THROUGH!', '', 0.9); state.shake = 6; }
      } else {
        // Slide around the obstacle: kill the inward velocity, keep the
        // tangential part, and bounce gently out so nobody wedges forever.
        const nx = dx / d, ny = dy / d;
        k.x = o.x + nx * (o.radius + 34);
        k.y = o.y + ny * (o.radius + 34);
        const vn = k.vx * nx + k.vy * ny;
        const vtx = (k.vx - vn * nx) * 0.82, vty = (k.vy - vn * ny) * 0.82;
        const bounce = vn < 0 ? -vn * 0.45 + 70 : vn;
        k.vx = vtx + nx * bounce;
        k.vy = vty + ny * bounce;
        if (vn < -130) {
          k.spice = Math.max(0, k.spice - 22);
          k.squash = 1;
          if (k.player) state.shake = 8;
        }
      }
    }
    o.smashed = Math.max(0, (o.smashed || 0) - dt);
  }
  // Lime slicks spin whoever crosses them (not the owner, not the shielded).
  for (const s of state.slicks) {
    s.life -= dt;
    for (const k of state.karts) {
      if (k === s.owner || k.spin > 0) continue;
      if ((s.x - k.x) ** 2 + (s.y - k.y) ** 2 < 56 ** 2) {
        if (k.shield > 0) { k.shield = 0; s.life = 0; }
        else if (k.star <= 0) { k.spin = 1.1; k.spice = Math.max(0, k.spice - 30); s.life = 0; if (k.player) banner('LIME SLICK!', '', 1); }
      }
    }
  }
  state.slicks = state.slicks.filter((s) => s.life > 0);
  state.particles = state.particles.filter((p) => (p.life -= dt) > 0);
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; }

  // Camera follows the player, leaning into the heading.
  const p = player();
  const lookX = p.x + Math.cos(p.angle) * 90, lookY = p.y + Math.sin(p.angle) * 90;
  state.camera.x += (lookX - state.camera.x) * Math.min(1, dt * 4.5);
  state.camera.y += (lookY - state.camera.y) * Math.min(1, dt * 4.5);
  state.camera.zoom += ((p.boost > 0 || spiceLevel(p.spice) === 3 ? 0.84 : 0.94) - state.camera.zoom) * dt * 2;
  state.shake = Math.max(0, state.shake - dt * 26);
}

// --- drawing -----------------------------------------------------------------
function drawWorld() {
  const cam = state.camera;
  ctx.fillStyle = '#2a1608';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2 + (rnd() - 0.5) * state.shake, H / 2 + (rnd() - 0.5) * state.shake);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  if (staticWorld) ctx.drawImage(staticWorld, 0, 0);

  // Steam curls rising off the soup.
  ctx.strokeStyle = 'rgba(255,246,224,.62)';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const sx = 850 + i * 190, sy = 820 + (i % 3) * 190;
    const wob = Math.sin(state.time * 1.4 + i * 1.7) * 26;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.bezierCurveTo(sx + wob, sy - 70, sx - wob, sy - 140, sx + wob * 0.6, sy - 205);
    ctx.stroke();
  }
  for (const p of puddles) {
    const img = images[p.sprite];
    if (img) ctx.drawImage(img, p.x - 84, p.y - 84, 168, 168 * img.height / img.width);
  }
  for (const s of state.slicks) {
    const img = images['item-jeruk-licin'];
    if (img) ctx.drawImage(img, s.x - 46, s.y - 46, 92, 92 * img.height / img.width);
  }
  for (const o of obstacles) {
    if (o.smashed > 0) continue;
    const img = images[o.sprite];
    ctx.beginPath();
    ctx.ellipse(o.x + 5, o.y + 34, 44, 16, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(60,26,6,.3)';
    ctx.fill();
    if (img) ctx.drawImage(img, o.x - 52, o.y - 52, 104, 104 * img.height / img.width);
  }
  // Item pads: a bobbing dumpling box with a glowing ring.
  for (const pad of itemPads) {
    if (pad.respawn > 0) continue;
    const bob = Math.sin(state.time * 3.4 + pad.sample) * 7;
    ctx.beginPath();
    ctx.ellipse(pad.x, pad.y + 26, 40, 14, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(60,26,6,.3)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pad.x, pad.y + bob, 40, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,217,77,.28)';
    ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#ffd94d'; ctx.stroke();
    roundRect(ctx, pad.x - 30, pad.y - 30 + bob, 60, 60, 14);
    ctx.fillStyle = PALETTE.teal;
    ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = PALETTE.cream; ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    ctx.font = '900 40px Arial';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', pad.x, pad.y + 2 + bob);
  }
  for (const p of state.particles) {
    // Steam swells and fades as it rises; flames shrink as they burn out.
    ctx.globalAlpha = p.steam ? Math.min(0.5, p.life * 0.75) : Math.min(1, p.life * 2.4);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.flame ? p.life * 1.8 : p.steam ? 1.7 - p.life : 1), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const k of sorted) drawKart(ctx, k, images[k.sprite], state.time, k.player);
  ctx.restore();
}

function plaque(x, y, w, h, fill = 'rgba(58,28,13,.88)') {
  roundRect(ctx, x, y, w, h, 16);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = PALETTE.cream;
  ctx.stroke();
}
const fmtTime = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') + '.' + Math.floor((t % 1) * 10);

function drawHud() {
  const p = player();
  const lvl = spiceLevel(p.spice);
  // Title ribbon, with the full count plaque under it: racers/laps/spice
  // on one line, items/obstacles/puddles on the next, all true in code.
  plaque(18, 14, 482, 86, 'rgba(168,35,15,.92)');
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'italic 900 31px Georgia, serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('BAKSO BOWL GRAND PRIX', 36, 37);
  ctx.font = '700 16px Arial';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText('8 racers · 3 laps · 4 spice levels', 37, 62);
  ctx.fillText('4 items · 8 obstacles · 4 broth puddles', 37, 84);
  // Lap + clock.
  plaque(W - 252, 14, 234, 66);
  ctx.fillStyle = '#fff3d6';
  ctx.font = '900 32px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('LAP ' + Math.min(p.lap, LAPS) + ' / ' + LAPS, W - 135, 40);
  ctx.font = '700 17px Arial';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText(fmtTime(state.raceTime), W - 135, 66);
  // Live position, big and centre-top.
  plaque(W / 2 - 92, 12, 184, 74, 'rgba(12,69,63,.92)');
  ctx.fillStyle = '#fff3d6';
  ctx.font = '900 46px Arial';
  ctx.fillText(ordinal(playerPlace()), W / 2 - 26, 50);
  ctx.font = '900 22px Arial';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText('/ 8', W / 2 + 52, 58);
  // Standings.
  plaque(18, 108, 196, 8 * 27 + 16);
  standings().forEach((k, i) => {
    const y = 108 + 22 + i * 27;
    ctx.beginPath();
    ctx.arc(42, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = k.color; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#fff3d6'; ctx.stroke();
    ctx.font = (k.player ? '900' : '700') + ' 16px Arial';
    ctx.fillStyle = k.player ? '#ffd94d' : '#fff3d6';
    ctx.textAlign = 'left';
    ctx.fillText((i + 1) + '. ' + k.nameTag.replace('YOU · ', ''), 60, y);
  });
  // Spice meter: four wide segments, one per level, chili flame at the tip.
  // Segments are 100px so even INFERNO sits inside its pill with margin.
  plaque(18, H - 146, 464, 102);
  ctx.font = '900 19px Arial';
  ctx.fillStyle = '#fff3d6';
  ctx.textAlign = 'left';
  ctx.fillText('SPICE LEVEL', 38, H - 120);
  ctx.fillStyle = SPICE_LEVELS[lvl].color;
  ctx.font = '900 25px Arial';
  ctx.fillText(SPICE_LEVELS[lvl].name + ' ' + '🌶'.repeat(lvl + 1), 196, H - 120);
  for (let i = 0; i < 4; i++) {
    const x = 38 + i * 108;
    roundRect(ctx, x, H - 100, 100, 30, 9);
    ctx.fillStyle = 'rgba(255,243,214,.16)';
    ctx.fill();
    const fill = Math.max(0, Math.min(1, (p.spice - i * 25) / 25));
    if (fill > 0) {
      roundRect(ctx, x, H - 100, 100 * fill, 30, 9);
      ctx.fillStyle = SPICE_LEVELS[i].color;
      ctx.fill();
    }
    // Cream label with a dark outline stays readable where a partial fill
    // ends mid-pill (the v1 INFERNO label bled past its red fill).
    ctx.font = '900 14px Arial';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(58,28,13,.9)';
    ctx.strokeText(SPICE_LEVELS[i].name, x + 50, H - 85);
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(SPICE_LEVELS[i].name, x + 50, H - 85);
  }
  ctx.font = '700 15px Arial';
  ctx.fillStyle = '#ffd94d';
  ctx.textAlign = 'left';
  ctx.fillText('SHIFT drift to heat up — hot karts slide!', 38, H - 58);
  // Item slot.
  plaque(W - 150, H - 118, 132, 100, p.item ? 'rgba(20,102,94,.94)' : 'rgba(58,28,13,.88)');
  ctx.font = '900 16px Arial';
  ctx.fillStyle = '#fff3d6';
  ctx.textAlign = 'center';
  ctx.fillText('ITEM', W - 84, H - 94);
  if (p.item && images[p.item.sprite]) {
    const img = images[p.item.sprite];
    const ih = 62, iw = ih * img.width / img.height;
    ctx.drawImage(img, W - 84 - iw / 2, H - 84, iw, ih);
  } else {
    ctx.font = '900 34px Arial';
    ctx.fillStyle = 'rgba(255,243,214,.4)';
    ctx.fillText('—', W - 84, H - 52);
  }
  drawMinimap();
  // Controls strip.
  plaque(W / 2 - 300, H - 40, 640, 32, 'rgba(58,28,13,.75)');
  ctx.font = '700 16px Arial';
  ctx.fillStyle = '#fff3d6';
  ctx.textAlign = 'center';
  ctx.fillText('↑ drive · ←→ steer · SHIFT drift (heat!) · SPACE item · R restart', W / 2 + 20, H - 23);
  // Banner + countdown.
  if (state.phase === 'countdown') {
    const n = Math.ceil(state.countdown);
    ctx.font = '900 150px Arial';
    ctx.textAlign = 'center';
    ctx.lineWidth = 14; ctx.strokeStyle = PALETTE.ink;
    const label = n > 3 ? 'READY' : String(n);
    ctx.strokeText(label, W / 2, H / 2 - 60);
    ctx.fillStyle = '#ffd94d';
    ctx.fillText(label, W / 2, H / 2 - 60);
    ctx.font = 'italic 900 30px Georgia, serif';
    ctx.lineWidth = 7; ctx.strokeStyle = PALETTE.ink;
    ctx.strokeText('on the grid — first to cross the line after lap 3 wins the bowl', W / 2, H / 2 + 6);
    ctx.fillStyle = '#fff3d6';
    ctx.fillText('on the grid — first to cross the line after lap 3 wins the bowl', W / 2, H / 2 + 6);
  } else if (state.banner && state.time < state.bannerUntil) {
    // Dark ribbon behind the banner so INFERNO! / FINAL LAP! stays legible
    // over the busy pack instead of fighting the track colours.
    ctx.textAlign = 'center';
    ctx.font = '900 52px Arial';
    const tw = ctx.measureText(state.banner.text).width;
    ctx.font = 'italic 700 21px Georgia, serif';
    const sw = state.banner.sub ? ctx.measureText(state.banner.sub).width : 0;
    const bw = Math.max(tw, sw) + 64, bh = state.banner.sub ? 100 : 76;
    plaque(W / 2 - bw / 2, 170 - 44, bw, bh, 'rgba(58,28,13,.78)');
    ctx.font = '900 52px Arial';
    ctx.lineWidth = 10; ctx.strokeStyle = PALETTE.ink;
    ctx.strokeText(state.banner.text, W / 2, 170);
    ctx.fillStyle = '#ffd94d';
    ctx.fillText(state.banner.text, W / 2, 170);
    if (state.banner.sub) {
      ctx.font = 'italic 700 21px Georgia, serif';
      ctx.lineWidth = 6;
      ctx.strokeText(state.banner.sub, W / 2, 206);
      ctx.fillStyle = '#fff3d6';
      ctx.fillText(state.banner.sub, W / 2, 206);
    }
  }
  if (state.phase === 'finished') drawResults();
}

function drawMinimap() {
  const mx = W - 308, my = H - 252, mw = 290, mh = 128;
  plaque(mx, my, mw, mh, 'rgba(58,28,13,.82)');
  const sx = (x) => mx + 14 + (x / WORLD.w) * (mw - 28);
  const sy = (y) => my + 12 + (y / WORLD.h) * (mh - 24);
  ctx.beginPath();
  SAMPLES.forEach((s, i) => { if (i === 0) ctx.moveTo(sx(s.x), sy(s.y)); else ctx.lineTo(sx(s.x), sy(s.y)); });
  ctx.closePath();
  ctx.lineWidth = 11;
  ctx.strokeStyle = '#e8cf9e';
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.chili;
  ctx.stroke();
  for (const k of state.karts) {
    ctx.beginPath();
    ctx.arc(sx(k.x), sy(k.y), k.player ? 7 : 5, 0, Math.PI * 2);
    ctx.fillStyle = k.color;
    ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
  }
  ctx.font = '900 13px Arial';
  ctx.fillStyle = '#ffd94d';
  ctx.textAlign = 'left';
  ctx.fillText('THE BOWL', mx + 14, my + mh - 10);
}

function drawResults() {
  plaque(W / 2 - 270, 250, 540, 330, 'rgba(58,28,13,.94)');
  ctx.font = 'italic 900 38px Georgia, serif';
  ctx.fillStyle = '#ffd94d';
  ctx.textAlign = 'center';
  ctx.fillText('🏆 FINAL STANDINGS 🏆', W / 2, 296);
  standings().forEach((k, i) => {
    const y = 340 + i * 29;
    ctx.font = (k.player ? '900' : '700') + ' 19px Arial';
    ctx.fillStyle = k.player ? '#ffd94d' : '#fff3d6';
    ctx.textAlign = 'left';
    ctx.fillText(ordinal(i + 1) + '  ' + k.nameTag, W / 2 - 200, y);
    ctx.textAlign = 'right';
    ctx.fillText(k.finished ? fmtTime(k.finishTime) : 'lap ' + Math.min(k.lap, LAPS), W / 2 + 200, y);
  });
}

// --- staged screenshots (?shot=cover|grid|drift|finish) ---------------------
// Deterministic scenes rendered by the real game code, so every screenshot
// shows the actual track, grid, items, lap counter and finish line.
function stageShot(kind) {
  resetRace();
  const place = (k, sample, side, spice) => {
    const s = at(sample);
    k.x = s.x + -s.ty * side;
    k.y = s.y + s.tx * side;
    k.angle = s.angle;
    k.sample = ((Math.round(sample) % N) + N) % N;
    k.progress = sample;
    k.vx = Math.cos(s.angle) * 420;
    k.vy = Math.sin(s.angle) * 420;
    k.speed = 420;
    k.spice = spice;
  };
  if (kind === 'grid') {
    state.phase = 'countdown';
    state.countdown = 2.4;
    state.camera = { x: at(-46).x, y: at(-46).y, zoom: 0.95 };
    return;
  }
  state.phase = 'racing';
  if (kind === 'cover') {
    // Lap 2 on the start straight, field spread along the rim so all eight
    // racers are separately visible and countable (the cover must prove the
    // "8 Soup Racers" title claim): checkered line, item pads, player
    // mid-drift at INFERNO, broth steaming inside the bowl below the rim.
    state.raceTime = 96.4;
    const spots = [[706, -34, 96], [690, 50, 55], [722, 46, 40], [674, -56, 66],
      [738, -16, 30], [658, 12, 74], [754, -56, 48], [642, -42, 22]];
    state.karts.forEach((k, i) => {
      place(k, spots[i][0], spots[i][1], spots[i][2]);
      k.lap = 2;
      k.angle += (i % 3 - 1) * 0.16;
    });
    const p = player();
    p.drifting = true;
    p.item = ITEMS[0];
    state.karts[2].shield = 5;
    state.karts[5].star = 4;
    state.karts[5].drifting = true;
    state.karts[3].drifting = true;
    p.lastLevel = 3;
    banner('INFERNO! 🌶🌶🌶🌶', 'drift = spicier = faster (and greasier)', 99);
    state.camera = { x: p.x + 30, y: p.y - 130, zoom: 0.8 };
  } else if (kind === 'drift') {
    state.raceTime = 141.2;
    const spots = [[238, -20, 97], [252, 40, 61], [226, 55, 44], [262, -48, 70],
      [214, -58, 35], [244, 74, 52], [206, 16, 80], [272, 6, 28]];
    state.karts.forEach((k, i) => {
      place(k, spots[i][0], spots[i][1], spots[i][2]);
      k.progress += N; k.lap = 3;
      k.angle += (i % 3 - 1) * 0.2;
    });
    const p = player();
    p.drifting = true;
    p.item = ITEMS[3];
    state.slicks.push({ x: at(222).x, y: at(222).y + 30, owner: state.karts[1], life: 20 });
    p.lastLevel = 3;
    banner('FINAL LAP!', 'INFERNO — maximum speed, minimum grip', 99);
    state.camera = { x: p.x - 150, y: p.y - 90, zoom: 0.97 };
  } else if (kind === 'finish') {
    state.raceTime = 187.6;
    const spots = [[14, -20, 88], [2, 46, 57], [-16, -58, 63], [-30, 30, 41],
      [-46, -24, 72], [-60, 58, 33], [-78, -44, 49], [-94, 12, 26]];
    state.karts.forEach((k, i) => {
      place(k, spots[i][0], spots[i][1], spots[i][2]);
      k.progress += N * 3 - i * 14;
      k.lap = 3;
    });
    const p = player();
    p.finished = true;
    p.finishTime = 187.6;
    p.item = ITEMS[1];
    state.phase = 'finished';
    banner('1st PLACE!', 'press R to race the bowl again', 99);
    burst(p.x, p.y, '#ffd94d', 40, 300);
    state.camera = { x: p.x + 40, y: p.y, zoom: 0.94 };
  }
  // Pre-roll particles so flames read in a still frame. The cover gets a
  // shorter pre-roll so the spread field stays where it was staged.
  const preRoll = kind === 'cover' ? 8 : 26;
  for (let i = 0; i < preRoll; i++) update(1 / 30);
  if (kind === 'cover') {
    // Seed a clear drift flame trail behind each drifting kart, so the
    // "spicy drift" mechanic reads in the still cover frame, not just live.
    for (const k of state.karts.filter((kart) => kart.drifting)) {
      const lvl = spiceLevel(k.spice);
      for (let i = 0; i < 16; i++) {
        const back = 54 + i * 9;
        state.particles.push({
          x: k.x - Math.cos(k.angle) * back + (rnd() - 0.5) * 26,
          y: k.y - Math.sin(k.angle) * back + (rnd() - 0.5) * 26,
          vx: -Math.cos(k.angle) * 60, vy: -Math.sin(k.angle) * 60 - 30,
          life: 0.45, color: SPICE_LEVELS[lvl].color,
          size: 10 + lvl * 4 + rnd() * 7, flame: true,
        });
      }
    }
  }
  state.bannerUntil = state.time + 99;
}

// --- boot ----------------------------------------------------------------------
async function loadImages() {
  await Promise.all(imageNames.map((name) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { images[name] = img; resolve(); };
    img.onerror = resolve;
    img.src = 'assets/' + name + '.webp';
  })));
}

window.__bakso = state; // play-test hook: lets a headless driver read race state
window.__baksoSteer = () => { const p = player(); const t = at(p.sample + 42);
  let d = Math.atan2(t.y - p.y, t.x - p.x) - p.angle;
  while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
  return d; };
const shot = new URLSearchParams(location.search).get('shot');
loadImages().then(() => {
  staticWorld = paintStaticWorld(images);
  if (shot) stageShot(shot);
  else resetRace();
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!shot) update(dt);
    // Staged screenshots stay frozen exactly as staged, particles included,
    // so the frame is deterministic whenever it is captured.
    else state.time += dt;
    drawWorld();
    drawHud();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
});
