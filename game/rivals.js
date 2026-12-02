// rivals.js — the three AI drivers. Each one chases a point a little ahead of it
// on the racing line, with its own top speed and cornering nerve, so the field
// spreads out and stays close through the race instead of running in formation.

import { pointAt, trackLengthPx } from './track.js';

const RIVALS = [
  { name: 'TIDE', color: '#19b8c9', accent: '#e8fbff', topSpeed: 0.99, nerve: 1.05, wobble: 0.10 },
  { name: 'DUNE', color: '#e8b23a', accent: '#fff3cf', topSpeed: 1.01, nerve: 1.12, wobble: 0.16 },
  { name: 'GULL', color: '#8f7fe8', accent: '#efeaff', topSpeed: 0.97, nerve: 1.0, wobble: 0.07 },
];

export function rivalDefs() {
  return RIVALS;
}

// Steering + throttle for one rival, given its car state and the race clock.
export function rivalInput(car, def, timeMs) {
  const length = trackLengthPx();
  // Look ahead further when fast: the racing line target moves with speed.
  const lookAhead = 90 + Math.abs(car.speed) * 0.42;
  const target = pointAt(car.progress + lookAhead);
  const dx = target.x - car.x;
  const dy = target.y - car.y;
  const targetAngle = Math.atan2(dy, dx);
  let diff = targetAngle - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  // A little sinusoidal wobble per driver so they do not all trace one line.
  const wob = Math.sin(timeMs / 1000 + def.wobble * 40) * def.wobble;
  const steer = diff + wob;
  const input = { up: false, down: false, left: false, right: false, handbrake: false };

  // Brake early for a sharp bend: when the road ahead turns hard, lift off.
  const ahead = pointAt(car.progress + lookAhead * 2.2);
  let bend = ahead.angle - targetAngle;
  while (bend > Math.PI) bend -= Math.PI * 2;
  while (bend < -Math.PI) bend += Math.PI * 2;
  const sharp = Math.abs(bend) > 0.72 * def.nerve;
  const wantSpeed = 560 * def.topSpeed * (sharp ? 0.64 : 1);
  if (Math.abs(car.speed) < wantSpeed) input.up = true;
  else if (Math.abs(car.speed) > wantSpeed + 40) input.down = true;
  if (steer > 0.08) input.right = true;
  else if (steer < -0.08) input.left = true;
  return input;
}
