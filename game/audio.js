// audio.js — all sound is synthesised with WebAudio: an engine hum whose pitch
// follows speed, a countdown beep, a finish fanfare, and a scrape noise.
// No audio files, nothing fetched; the context starts on the first user gesture.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (engineGain) engineGain.gain.value = muted ? 0 : 0.05;
  return muted;
}

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 60;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
  } catch {
    ctx = null;
  }
}

export function setEngine(speed, racing) {
  if (!ctx || !engineOsc || !engineGain) return;
  const target = muted || !racing ? 0 : 0.04 + Math.min(0.05, Math.abs(speed) / 560 * 0.05);
  engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  engineOsc.frequency.setTargetAtTime(55 + Math.abs(speed) * 0.42, ctx.currentTime, 0.06);
}

function beep(freq, dur, type, vol, when = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function beepCount(final) {
  beep(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.12);
}

export function fanfare() {
  beep(523, 0.16, 'triangle', 0.14, 0);
  beep(659, 0.16, 'triangle', 0.14, 0.16);
  beep(784, 0.32, 'triangle', 0.16, 0.32);
}

let scrapeNode = null;
export function scrape(on) {
  if (!ctx || muted) {
    if (scrapeNode) scrapeNode.gain.value = 0;
    return;
  }
  if (!scrapeNode) {
    const len = ctx.sampleRate * 0.4;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    scrapeNode = { gain: gain.gain };
  }
  scrapeNode.gain.setTargetAtTime(on ? 0.06 : 0, ctx.currentTime, 0.05);
}
