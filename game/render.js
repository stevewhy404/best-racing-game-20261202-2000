// render.js — everything the player sees: the camera that chases the car, the
// asphalt ribbon with curbs and a checkered finish line, the beach and palms
// around it, the cars, and the HUD (lap, speed, position, times, minimap).

import { PROPS, TRACK_HALF_WIDTH, centerlinePoints, pointAt, trackLengthPx, START } from './track.js';
import { CAR_LENGTH, CAR_WIDTH } from './car.js';

const VIEW_W = 1280;
const VIEW_H = 720;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTrack(ctx, cam) {
  const pts = centerlinePoints();
  // Grass base.
  ctx.fillStyle = '#2e7d4f';
  ctx.fillRect(cam.x, cam.y, VIEW_W, VIEW_H);
  // Beach strip along the south edge of the map.
  ctx.fillStyle = '#e8d39a';
  ctx.fillRect(0, 1560 - cam.y, VIEW_W, VIEW_H);
  ctx.fillStyle = '#3f8fbf';
  ctx.fillRect(0, 1680 - cam.y, VIEW_W, VIEW_H);

  // Asphalt ribbon: red curbs first, then the asphalt on top, so the red
  // shows only as a border at the road's edges.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x - cam.x, p.y - cam.y);
    else ctx.lineTo(p.x - cam.x, p.y - cam.y);
  });
  ctx.closePath();
  ctx.strokeStyle = '#c23b2e';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 + 14;
  ctx.stroke();
  ctx.strokeStyle = '#3a3f46';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 + 6;
  ctx.stroke();
  ctx.strokeStyle = '#4a4f57';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2;
  ctx.stroke();

  // Centre dashed line.
  ctx.beginPath();
  pts.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x - cam.x, p.y - cam.y);
    else ctx.lineTo(p.x - cam.x, p.y - cam.y);
  });
  ctx.closePath();
  ctx.strokeStyle = '#e8e4d2';
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Checkered start/finish line across the road at the start point.
  const s = START;
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  const cell = 11;
  for (let i = -5; i < 5; i++) {
    for (let j = 0; j < 2; j++) {
      const cx = s.x + nx * (i * cell + cell / 2) + Math.cos(s.angle) * (j * cell);
      const cy = s.y + ny * (i * cell + cell / 2) + Math.sin(s.angle) * (j * cell);
      ctx.fillStyle = (i + j) % 2 === 0 ? '#111111' : '#f5f5f5';
      ctx.fillRect(cx - cam.x - cell / 2, cy - cam.y - cell / 2, cell, cell);
    }
  }

  // Props: palms, rocks, umbrellas.
  for (const prop of PROPS) {
    const px = prop.x - cam.x;
    const py = prop.y - cam.y;
    if (px < -60 || px > VIEW_W + 60 || py < -60 || py > VIEW_H + 60) continue;
    if (prop.kind === 'palm') {
      ctx.strokeStyle = '#6b4a2a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(prop.rot) * 10, py - 16);
      ctx.stroke();
      ctx.fillStyle = '#2a9d5c';
      for (let f = 0; f < 5; f++) {
        const a = prop.rot + (f * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.ellipse(px + Math.cos(prop.rot) * 10 + Math.cos(a) * 12, py - 16 + Math.sin(a) * 7, 13, 5, a, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (prop.kind === 'rock') {
      ctx.fillStyle = '#8d9299';
      ctx.beginPath();
      ctx.ellipse(px, py, prop.size * 0.6, prop.size * 0.45, prop.rot, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#e85d75';
      ctx.beginPath();
      ctx.arc(px, py, prop.size * 0.55, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, prop.size * 0.55, Math.PI, Math.PI * 1.5);
      ctx.fill();
      ctx.strokeStyle = '#7a5a34';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, py + 10);
      ctx.stroke();
    }
  }
}

function drawCar(ctx, cam, car, isPlayer) {
  const px = car.x - cam.x;
  const py = car.y - cam.y;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(-CAR_LENGTH / 2 + 2, -CAR_WIDTH / 2 + 3, CAR_LENGTH, CAR_WIDTH);
  // Body.
  ctx.fillStyle = car.color;
  roundRect(ctx, -CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH, 6);
  ctx.fill();
  // Nose + cabin.
  ctx.fillStyle = car.accent;
  roundRect(ctx, CAR_LENGTH / 2 - 12, -CAR_WIDTH / 2 + 3, 9, CAR_WIDTH - 6, 3);
  ctx.fill();
  ctx.fillStyle = '#1d2733';
  roundRect(ctx, -6, -CAR_WIDTH / 2 + 3, 12, CAR_WIDTH - 6, 3);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#141414';
  ctx.fillRect(-CAR_LENGTH / 2 + 2, -CAR_WIDTH / 2 - 3, 8, 5);
  ctx.fillRect(-CAR_LENGTH / 2 + 2, CAR_WIDTH / 2 - 2, 8, 5);
  ctx.fillRect(CAR_LENGTH / 2 - 10, -CAR_WIDTH / 2 - 3, 8, 5);
  ctx.fillRect(CAR_LENGTH / 2 - 10, CAR_WIDTH / 2 - 2, 8, 5);
  ctx.restore();
  // Player marker + name tag.
  if (isPlayer) {
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(px, py - 30);
    ctx.lineTo(px - 7, py - 42);
    ctx.lineTo(px + 7, py - 42);
    ctx.closePath();
    ctx.fill();
  }
  ctx.font = 'bold 12px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillText(car.name, px + 1, py + 29);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(car.name, px, py + 28);
  // Scrape sparks.
  if (car.scraping) {
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      ctx.fillStyle = '#ffd23e';
      ctx.fillRect(px + Math.cos(a) * 20, py + Math.sin(a) * 20, 3, 3);
    }
  }
}

function drawMinimap(ctx, player, cars) {
  const mw = 220;
  const mh = 150;
  const mx = VIEW_W - mw - 16;
  const my = 16;
  ctx.fillStyle = 'rgba(10, 18, 28, 0.72)';
  roundRect(ctx, mx, my, mw, mh, 8);
  ctx.fill();
  const sx = mw / 2800;
  const sy = mh / 1900;
  const pts = centerlinePoints();
  ctx.beginPath();
  pts.forEach((p, i) => {
    const x = mx + p.x * sx;
    const y = my + p.y * sy;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.strokeStyle = '#c8ccd2';
  ctx.lineWidth = 4;
  ctx.stroke();
  for (const car of cars) {
    ctx.fillStyle = car.isPlayer ? '#ffd23e' : car.color;
    ctx.beginPath();
    ctx.arc(mx + car.x * sx, my + car.y * sy, car.isPlayer ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER COAST', mx + 8, my + mh - 8);
}

export function drawWorld(ctx, cam, cars, player, state) {
  drawTrack(ctx, cam);
  for (const car of cars) drawCar(ctx, cam, car, car === player);
  drawMinimap(ctx, player, cars);
}

export function drawHud(ctx, hud) {
  ctx.textAlign = 'left';
  // Lap + position panel, top left.
  ctx.fillStyle = 'rgba(10, 18, 28, 0.72)';
  roundRect(ctx, 16, 16, 250, 108, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`LAP ${hud.lap}/3`, 30, 52);
  ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = hud.position === 1 ? '#ffd23e' : '#ffffff';
  ctx.fillText(hud.positionText, 30, 82);
  ctx.font = '15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#bcd0de';
  ctx.fillText(`TIME ${hud.timeText}`, 30, 106);
  if (hud.bestLap) ctx.fillText(`BEST ${hud.bestLap}`, 150, 106);

  // Speed readout, bottom right — big, off the road.
  ctx.fillStyle = 'rgba(10, 18, 28, 0.72)';
  roundRect(ctx, VIEW_W - 216, VIEW_H - 96, 200, 80, 8);
  ctx.fill();
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`${hud.speedKmh}`, VIEW_W - 96, VIEW_H - 40);
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#bcd0de';
  ctx.fillText('km/h', VIEW_W - 32, VIEW_H - 40);
  // Speed bar.
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(VIEW_W - 200, VIEW_H - 28, 168, 6);
  ctx.fillStyle = hud.speedKmh > 200 ? '#ff5a3c' : '#37d67a';
  ctx.fillRect(VIEW_W - 200, VIEW_H - 28, 168 * Math.min(1, hud.speedKmh / 240), 6);

  if (hud.offTrack) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb02e';
    ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('OFF TRACK — SLOWING DOWN', VIEW_W / 2, VIEW_H - 110);
  }
  if (hud.lastLap) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#37d67a';
    ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(`LAP ${hud.lastLap} — ${hud.lastLapText}`, VIEW_W / 2, 150);
  }
}

export function drawTitle(ctx, bestLap) {
  ctx.fillStyle = 'rgba(8, 14, 24, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('EMBER COAST', VIEW_W / 2, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('GRAND PRIX', VIEW_W / 2, 262);
  ctx.fillStyle = '#bcd0de';
  ctx.font = '20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('3 laps around the coast. Beat TIDE, DUNE and GULL to the line.', VIEW_W / 2, 310);
  ctx.fillText('Brake early for the hairpin — the S-curves reward a steady foot.', VIEW_W / 2, 340);
  ctx.fillStyle = '#37d67a';
  roundRect(ctx, VIEW_W / 2 - 150, 380, 300, 64, 10);
  ctx.fill();
  ctx.fillStyle = '#06210f';
  ctx.font = 'bold 28px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('START RACE', VIEW_W / 2, 422);
  ctx.fillStyle = '#bcd0de';
  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('W / Up accelerate · S / Down brake · A D steer · Space handbrake · M mute', VIEW_W / 2, 480);
  ctx.fillText('or click START RACE with the mouse', VIEW_W / 2, 506);
  if (bestLap) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 18px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(`Your best lap: ${bestLap}`, VIEW_W / 2, 548);
  }
}

export function drawCountdown(ctx, n) {
  ctx.textAlign = 'center';
  ctx.fillStyle = n === 'GO!' ? '#37d67a' : '#ffd23e';
  ctx.font = 'bold 110px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(n, VIEW_W / 2, VIEW_H / 2 + 40);
}

export function drawResults(ctx, results) {
  ctx.fillStyle = 'rgba(8, 14, 24, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 52px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(results.title, VIEW_W / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
  results.rows.forEach((row, i) => {
    ctx.fillStyle = row.you ? '#ffd23e' : '#ffffff';
    ctx.fillText(row.text, VIEW_W / 2, 220 + i * 44);
  });
  ctx.fillStyle = '#bcd0de';
  ctx.font = '20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(results.footer, VIEW_W / 2, 470);
  ctx.fillStyle = '#37d67a';
  roundRect(ctx, VIEW_W / 2 - 150, 510, 300, 60, 10);
  ctx.fill();
  ctx.fillStyle = '#06210f';
  ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('RACE AGAIN', VIEW_W / 2, 549);
}
