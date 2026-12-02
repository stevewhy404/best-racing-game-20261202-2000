// game.js — Ember Coast Grand Prix: the race itself. Title screen, countdown,
// 3 laps against three AI rivals, lap/checkpoint logic, positions, results and
// restart. Keyboard and mouse. `?shot=start|race|finish` stages a deterministic
// scene for screenshots, rendered by the same code that plays the game.

import { START, CHECKPOINTS, pointAt, trackLengthPx, nearestOnTrack } from './track.js';
import { makeCar, stepCar, bumpCars } from './car.js';
import { rivalDefs, rivalInput } from './rivals.js';
import { drawWorld, drawHud, drawTitle, drawCountdown, drawResults } from './render.js';
import { ensureAudio, setEngine, beepCount, fanfare, scrape, toggleMute, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const VIEW_W = 1280;
const VIEW_H = 720;
const TOTAL_LAPS = 3;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let state = 'title'; // title | countdown | racing | finished
let cars = [];
let player = null;
let countdownMs = 0;
let countdownShown = '';
let raceMs = 0;
let lapStartMs = 0;
let lastLapText = null;
let lastLapShownUntil = 0;
let results = null;
let resultsAtMs = 0;
let bestLapMs = null;
let autoPilot = false;
let frozen = false; // staged screenshot scenes hold one frame once it is good
let cam = { x: 0, y: 0 };

const keys = {};

function fmtMs(ms) {
  const total = Math.max(0, Math.round(ms));
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const c = total % 1000;
  return `${m}:${String(s).padStart(2, '0')}.${String(c).padStart(3, '0')}`;
}

function kmh(speed) {
  return Math.round(Math.abs(speed) * 0.42);
}

function gridSlot(i) {
  // Grid behind the start line, staggered two by two, player at the back.
  const back = trackLengthPx() - 70 - Math.floor(i / 2) * 46;
  const side = i % 2 === 0 ? -34 : 34;
  const p = pointAt(back);
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  return { x: p.x + nx * side, y: p.y + ny * side, angle: p.angle };
}

function resetRace() {
  const length = trackLengthPx();
  cars = [];
  const defs = rivalDefs();
  defs.forEach((def, i) => {
    const slot = gridSlot(i);
    const car = makeCar({ name: def.name, color: def.color, accent: def.accent, x: slot.x, y: slot.y, angle: slot.angle });
    car.def = def;
    cars.push(car);
  });
  const slot = gridSlot(3);
  player = makeCar({
    name: 'EMBER', color: '#e8452c', accent: '#ffd23e',
    x: slot.x, y: slot.y, angle: slot.angle, isPlayer: true,
  });
  cars.push(player);
  raceMs = 0;
  lapStartMs = 0;
  lastLapText = null;
  results = null;
  player.lap = 1;
  player.checkpoint = 0;
  for (const car of cars) {
    car.lap = 1;
    car.checkpoint = 0;
    car.totalMs = 0;
    car.finished = false;
  }
}

function startCountdown() {
  ensureAudio();
  resetRace();
  state = 'countdown';
  countdownMs = 0;
  countdownShown = '';
}

function playerInput() {
  if (autoPilot) {
    // Attract-mode driver: same racing-line chase the rivals use.
    const target = pointAt(player.progress + 110 + Math.abs(player.speed) * 0.42);
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    let diff = Math.atan2(dy, dx) - player.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const ahead = pointAt(player.progress + 260);
    let bend = ahead.angle - Math.atan2(dy, dx);
    while (bend > Math.PI) bend -= Math.PI * 2;
    while (bend < -Math.PI) bend += Math.PI * 2;
    const input = { up: false, down: false, left: false, right: false, handbrake: false };
    const want = Math.abs(bend) > 0.5 ? 300 : 560;
    if (Math.abs(player.speed) < want) input.up = true;
    else if (Math.abs(player.speed) > want + 40) input.down = true;
    if (diff > 0.08) input.right = true;
    else if (diff < -0.08) input.left = true;
    return input;
  }
  return {
    up: !!(keys['KeyW'] || keys['ArrowUp']),
    down: !!(keys['KeyS'] || keys['ArrowDown']),
    left: !!(keys['KeyA'] || keys['ArrowLeft']),
    right: !!(keys['KeyD'] || keys['ArrowRight']),
    handbrake: !!keys['Space'],
  };
}

// Advance one car's lap/checkpoint state from its along-track distance.
function updateLap(car, prevDist, newDist) {
  const length = trackLengthPx();
  const cpDists = CHECKPOINTS.map((f) => f * length);
  if (prevDist < newDist) {
    for (let i = car.checkpoint; i < cpDists.length; i++) {
      if (prevDist < cpDists[i] && newDist >= cpDists[i]) car.checkpoint = i + 1;
    }
  }
  // Crossed the start line forward.
  if (prevDist > length * 0.75 && newDist < length * 0.25) {
    if (car.checkpoint >= cpDists.length) {
      const lapMs = raceMs - lapStartMsFor(car);
      car.lastLapMs = lapMs;
      if (car.isPlayer) {
        lastLapText = fmtMs(lapMs);
        lastLapShownUntil = raceMs + 4000;
        if (bestLapMs === null || lapMs < bestLapMs) bestLapMs = lapMs;
      }
      if (car.bestLapMs === null || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
      car.lap += 1;
      car.checkpoint = 0;
      setLapStart(car);
      if (car.lap > TOTAL_LAPS && !car.finished) {
        car.finished = true;
        car.finishMs = raceMs;
      }
    } else {
      car.checkpoint = 0;
    }
  }
  // Crossed the line backwards (spun around): do not count it.
  if (prevDist < length * 0.25 && newDist > length * 0.75) {
    car.checkpoint = 0;
  }
}

const lapStarts = new Map();
function lapStartMsFor(car) {
  return lapStarts.get(car) ?? 0;
}
function setLapStart(car) {
  lapStarts.set(car, raceMs);
}

function racePosition(car) {
  const length = trackLengthPx();
  const score = (car.lap - 1) * length + car.progress + car.checkpoint * 0.001;
  return score;
}

function standings() {
  return [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishMs - b.finishMs;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return racePosition(b) - racePosition(a);
  });
}

function positionOf(car) {
  return standings().indexOf(car) + 1;
}

function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

function stepRace(dt) {
  raceMs += dt * 1000;
  for (const car of cars) {
    if (car.finished) continue;
    const prevDist = car.progress;
    const input = car.isPlayer ? playerInput() : rivalInput(car, car.def, raceMs);
    const near = stepCar(car, input, dt);
    updateLap(car, prevDist, near.dist);
  }
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) bumpCars(cars[i], cars[j]);
  }
  if (player.finished && !results) {
    // Let the field finish, then show the results.
    const allDone = cars.every((c) => c.finished);
    if (allDone || raceMs - player.finishMs > 25000) {
      showResults();
    }
  }
}

function showResults() {
  const order = standings();
  const pos = positionOf(player);
  fanfare();
  state = 'finished';
  resultsAtMs = raceMs;
  results = {
    title: pos === 1 ? 'YOU WIN THE GRAND PRIX!' : `YOU FINISH ${ordinal(pos).toUpperCase()}`,
    rows: order.map((car, i) => ({
      you: car.isPlayer,
      text: `${ordinal(i + 1)}  ${car.name}${car.isPlayer ? '  (YOU)' : ''}   ${car.finished ? fmtMs(car.finishMs) : 'DNF'}`,
    })),
    footer: `Best lap: ${bestLapMs === null ? '—' : fmtMs(bestLapMs)}   ·   Press R or click RACE AGAIN`,
  };
  setEngine(0, false);
  scrape(false);
}

function update(dt) {
  if (frozen) return;
  if (state === 'countdown') {
    countdownMs += dt * 1000;
    const step = Math.floor(countdownMs / 800);
    const label = step < 3 ? String(3 - step) : 'GO!';
    if (label !== countdownShown) {
      countdownShown = label;
      beepCount(label === 'GO!');
      if (label === 'GO!') {
        state = 'racing';
        lapStarts.clear();
        for (const car of cars) setLapStart(car);
      }
    }
    return;
  }
  if (state === 'racing') {
    stepRace(dt);
    setEngine(player.speed, true);
    scrape(player.scraping);
  }
}

function render() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  // Camera chases the player, clamped to the course map. It snaps when far
  // away (after a staged scene jumps the car), then eases the rest of the way.
  const tx = player.x - VIEW_W / 2;
  const ty = player.y - VIEW_H / 2;
  if (Math.abs(tx - cam.x) > 320 || Math.abs(ty - cam.y) > 320) {
    cam.x = tx;
    cam.y = ty;
  } else {
    cam.x += (tx - cam.x) * 0.2;
    cam.y += (ty - cam.y) * 0.2;
  }
  cam.x = Math.max(-80, Math.min(2800 - VIEW_W + 80, cam.x));
  cam.y = Math.max(-80, Math.min(1900 - VIEW_H + 80, cam.y));
  drawWorld(ctx, cam, cars, player, state);
  if (state === 'title') {
    drawTitle(ctx, bestLapMs === null ? null : fmtMs(bestLapMs));
  } else if (state === 'countdown') {
    drawHud(ctx, hudData());
    drawCountdown(ctx, countdownShown || '3');
  } else if (state === 'racing') {
    drawHud(ctx, hudData());
  } else if (state === 'finished' && results) {
    drawResults(ctx, results);
  }
}

function hudData() {
  return {
    lap: Math.min(player.lap, TOTAL_LAPS),
    position: positionOf(player),
    positionText: `${ordinal(positionOf(player))} / 4`,
    timeText: fmtMs(raceMs),
    bestLap: bestLapMs === null ? null : fmtMs(bestLapMs),
    speedKmh: kmh(player.speed),
    offTrack: player.offTrack,
    lastLap: lastLapText && raceMs < lastLapShownUntil ? player.lap - 1 : null,
    lastLapText,
  };
}

let lastT = performance.now();
function frame(now) {
  const dt = Math.min(1 / 30, Math.max(0.001, (now - lastT) / 1000));
  lastT = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

// ---- input: keyboard + mouse ----
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'KeyR' && (state === 'racing' || state === 'finished')) startCountdown();
  if (e.code === 'Enter' && state === 'title') startCountdown();
  if (e.code === 'Enter' && state === 'finished') startCountdown();
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

canvas.addEventListener('click', (e) => {
  ensureAudio();
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (VIEW_W / rect.width);
  const y = (e.clientY - rect.top) * (VIEW_H / rect.height);
  if (state === 'title') {
    if (x > VIEW_W / 2 - 150 && x < VIEW_W / 2 + 150 && y > 380 && y < 444) startCountdown();
  } else if (state === 'finished') {
    if (x > VIEW_W / 2 - 150 && x < VIEW_W / 2 + 150 && y > 510 && y < 570) startCountdown();
  }
});

// ---- deterministic screenshot scenes (?shot=...) ----
function stageShot() {
  if (shot === 'race') {
    autoPilot = true;
    startCountdown();
    // Fast-forward: 3.2 s of countdown, then race on autopilot until the
    // player is centred on the start straight at speed on lap 2, and hold
    // that frame: the cover shows the car on the road, the lap counter,
    // the speed readout and the finish line in one shot.
    for (let i = 0; i < 200; i++) update(1 / 60);
    state = 'racing';
    let guard = 0;
    while (guard < 60 * 45) {
      update(1 / 60);
      guard++;
      const near = nearestOnTrack(player.x, player.y);
      if (
        player.lap === 2 &&
        player.progress > 150 &&
        player.progress < 650 &&
        Math.abs(near.lateral) < 25 &&
        Math.abs(player.speed) > 350
      ) {
        frozen = true;
        break;
      }
    }
  } else if (shot === 'finish') {
    autoPilot = true;
    startCountdown();
    for (let i = 0; i < 200; i++) update(1 / 60);
    state = 'racing';
    // Simulate the whole race at fixed steps until the player finishes.
    let guard = 0;
    while (state === 'racing' && guard < 60 * 240) {
      update(1 / 60);
      guard++;
    }
    if (state === 'racing') {
      // Fallback: force the results screen from the live standings.
      player.finished = true;
      player.finishMs = raceMs;
      showResults();
    }
  }
}

resetRace();
cam.x = player.x - VIEW_W / 2;
cam.y = player.y - VIEW_H / 2;
if (shot) stageShot();
requestAnimationFrame(frame);
