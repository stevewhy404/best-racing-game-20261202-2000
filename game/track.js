// track.js — the Ember Coast circuit: a closed loop built from a Catmull-Rom
// spline through hand-placed control points, with checkpoints for lap logic.
// World units are pixels on a 2800 x 1900 course map; the camera follows the car.

export const TRACK_HALF_WIDTH = 62;

// Control points of the circuit, in order. The shape is a coastal loop: a long
// start straight along the beach, a tight hairpin at the north point, a pair of
// S-curves through the dunes, and a fast sweeping bend back to the straight.
const CONTROL_POINTS = [
  [420, 1500], [900, 1520], [1380, 1500], [1850, 1460], [2240, 1320],
  [2460, 1060], [2480, 760], [2320, 520], [2080, 330], [1720, 270],
  [1400, 350], [1180, 430], [1040, 620], [900, 860], [760, 1080],
  [560, 1240], [360, 1330], [300, 1420],
];

const SAMPLES_PER_SEGMENT = 24;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build the sampled centerline: an array of {x, y, angle} points, plus a
// cumulative distance table so any point on the track knows how far along it is.
function buildCenterline() {
  const pts = [];
  const n = CONTROL_POINTS.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      pts.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  const center = [];
  let dist = 0;
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[(i - 1 + pts.length) % pts.length];
    const [x, y] = pts[i];
    const dx = x - prev[0];
    const dy = y - prev[1];
    dist += Math.hypot(dx, dy);
    const next = pts[(i + 1) % pts.length];
    const angle = Math.atan2(next[1] - y, next[0] - x);
    center.push({ x, y, angle, dist });
  }
  return { center, length: dist };
}

const { center, length: trackLength } = buildCenterline();

// Four checkpoints spread around the loop (fractions of lap distance). A lap
// only counts after the car passes them in order, so cutting across the infield
// cannot skip the lap.
export const CHECKPOINTS = [0.25, 0.5, 0.75];

export const START = { x: center[0].x, y: center[0].y, angle: center[0].angle };

export function trackLengthPx() {
  return trackLength;
}

// Nearest centerline sample to (x, y), with its along-track distance and the
// signed lateral offset (positive = left of the driving direction).
export function nearestOnTrack(x, y) {
  let best = null;
  let bestD2 = Infinity;
  for (let i = 0; i < center.length; i++) {
    const p = center[i];
    const dx = x - p.x;
    const dy = y - p.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = p;
    }
  }
  const nx = Math.cos(best.angle);
  const ny = Math.sin(best.angle);
  const lateral = (x - best.x) * -ny + (y - best.y) * nx;
  return { dist: best.dist, lateral, along: Math.hypot(x - best.x, y - best.y), angle: best.angle, point: best };
}

// Point on the centerline at a given along-track distance (wraps around).
export function pointAt(dist) {
  const d = ((dist % trackLength) + trackLength) % trackLength;
  let lo = 0;
  let hi = center.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (center[mid].dist < d) lo = mid + 1;
    else hi = mid;
  }
  const idx = Math.max(1, lo);
  const a = center[idx - 1];
  const b = center[idx];
  const span = Math.max(1e-6, b.dist - a.dist);
  const t = (d - a.dist) / span;
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    angle: a.angle + (b.angle - a.angle) * t,
  };
}

// Decorative props scattered off the road: palm trees, rocks and beach umbrellas,
// placed once with a fixed seed so the course looks the same every run.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const PROPS = (() => {
  const rand = mulberry32(20261203);
  const props = [];
  for (let i = 0; i < 260; i++) {
    const x = 60 + rand() * 2680;
    const y = 60 + rand() * 1780;
    const near = nearestOnTrack(x, y);
    if (Math.abs(near.lateral) < TRACK_HALF_WIDTH + 46) continue;
    const r = rand();
    const kind = r < 0.55 ? 'palm' : r < 0.8 ? 'rock' : 'umbrella';
    props.push({ x, y, kind, size: 14 + rand() * 22, rot: rand() * Math.PI * 2 });
  }
  return props;
})();

export function centerlinePoints() {
  return center;
}
