// car.js — arcade car physics for one racer: throttle, braking, steering that
// bites harder at speed, drift on the handbrake, and the wall. Off the asphalt
// the car drags through grass; past the edge it scrapes the barrier and loses speed.

import { TRACK_HALF_WIDTH, nearestOnTrack } from './track.js';

export const CAR_LENGTH = 34;
export const CAR_WIDTH = 18;

const TOP_SPEED = 560; // world px per second at full throttle
const ACCEL = 420;
const BRAKE = 640;
const REVERSE_TOP = 170;
const GRIP = 7.5; // how fast velocity aligns with the car's heading

export function makeCar(opts) {
  return {
    name: opts.name,
    color: opts.color,
    accent: opts.accent,
    x: opts.x,
    y: opts.y,
    angle: opts.angle,
    speed: 0,
    vx: 0,
    vy: 0,
    offTrack: false,
    scraping: false,
    drift: 0,
    lap: 1,
    checkpoint: 0,
    lapStart: 0,
    lastLapMs: null,
    bestLapMs: null,
    totalMs: 0,
    finished: false,
    finishMs: null,
    progress: 0, // along-track distance, for position ranking
    isPlayer: !!opts.isPlayer,
  };
}

// One physics step. `input` is {up, down, left, right, handbrake} for the player;
// rivals pass their own steering/throttle computed in rivals.js.
export function stepCar(car, input, dt) {
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  const forwardSpeed = car.vx * forwardX + car.vy * forwardY;

  // Throttle / brake / reverse.
  if (input.up) {
    car.speed += ACCEL * dt;
  } else if (input.down) {
    if (forwardSpeed > 12) car.speed -= BRAKE * dt;
    else car.speed -= ACCEL * 0.55 * dt;
  } else {
    // Engine braking and rolling resistance.
    car.speed -= Math.sign(car.speed) * Math.min(Math.abs(car.speed), 130 * dt);
  }

  const onGrass = car.offTrack;
  const top = onGrass ? TOP_SPEED * 0.45 : TOP_SPEED;
  car.speed = Math.max(-REVERSE_TOP, Math.min(top, car.speed));
  if (input.handbrake) car.speed -= Math.sign(car.speed) * Math.min(Math.abs(car.speed), 300 * dt);

  // Steering: sharper at low speed, gentler flat-out; handbrake loosens the rear.
  const steerAuthority = 2.6 * Math.min(1, Math.abs(car.speed) / 180 + 0.25);
  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  if (steer !== 0 && Math.abs(car.speed) > 8) {
    car.angle += steer * steerAuthority * (input.handbrake ? 1.7 : 1) * dt * Math.sign(car.speed);
  }
  car.drift = input.handbrake && Math.abs(car.speed) > 120 ? 1 : Math.max(0, car.drift - dt * 3);

  // Velocity follows the heading with grip; the handbrake lets the tail slide.
  const grip = input.handbrake ? GRIP * 0.35 : GRIP;
  const targetVx = Math.cos(car.angle) * car.speed;
  const targetVy = Math.sin(car.angle) * car.speed;
  car.vx += (targetVx - car.vx) * Math.min(1, grip * dt);
  car.vy += (targetVy - car.vy) * Math.min(1, grip * dt);

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Track limits: distance from the centerline decides grass vs barrier.
  const near = nearestOnTrack(car.x, car.y);
  car.offTrack = Math.abs(near.lateral) > TRACK_HALF_WIDTH;
  car.scraping = false;
  if (Math.abs(near.lateral) > TRACK_HALF_WIDTH + 26) {
    // Barrier: push the car back onto the road and bleed speed with a scrape.
    const push = Math.abs(near.lateral) - (TRACK_HALF_WIDTH + 26);
    const side = Math.sign(near.lateral);
    const nx = -Math.sin(near.angle);
    const ny = Math.cos(near.angle);
    car.x -= nx * side * push;
    car.y -= ny * side * push;
    car.speed *= 0.82;
    car.vx *= 0.86;
    car.vy *= 0.86;
    car.scraping = true;
  }
  car.progress = near.dist;
  return near;
}

// Car-to-car bump: soft push apart so rivals cannot pass through each other.
export function bumpCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 30;
  if (d > 0.01 && d < min) {
    const push = (min - d) / 2;
    const ux = dx / d;
    const uy = dy / d;
    a.x -= ux * push;
    a.y -= uy * push;
    b.x += ux * push;
    b.y += uy * push;
    const tmpVx = a.vx;
    const tmpVy = a.vy;
    a.vx = b.vx * 0.7;
    a.vy = b.vy * 0.7;
    b.vx = tmpVx * 0.7;
    b.vy = tmpVy * 0.7;
  }
}
