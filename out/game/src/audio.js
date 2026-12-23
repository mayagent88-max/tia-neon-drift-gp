// Synthesized sound: engine hum, drift screech, item jingles, countdown, fanfare. No audio files.
let ctx = null, engineOsc = null, engineGain = null, muted = false;
export function initAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator(); engineOsc.type = "sawtooth"; engineOsc.frequency.value = 60;
    const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 700;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  } catch (e) { ctx = null; }
}
export function engineSound(speedRatio, boosting, drifting) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(55 + speedRatio * 190 + (boosting ? 45 : 0), t, 0.06);
  engineGain.gain.setTargetAtTime(speedRatio > 0.02 ? 0.035 + speedRatio * 0.03 : 0, t, 0.1);
  if (drifting && Math.random() < 0.25) tone(900 + Math.random() * 500, 0.07, "sine", 0.018);
}
export function tone(freq, dur = 0.15, type = "square", vol = 0.05, when = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  count: (go) => tone(go ? 880 : 440, go ? 0.5 : 0.22, "square", 0.07),
  pickup: () => { tone(660, 0.1, "square", 0.05); tone(990, 0.14, "square", 0.05, 0.08); },
  boost: () => { tone(300, 0.35, "sawtooth", 0.05); tone(620, 0.35, "sawtooth", 0.04, 0.06); },
  hit: () => tone(140, 0.3, "sawtooth", 0.08),
  spin: () => { for (let i = 0; i < 5; i++) tone(700 - i * 110, 0.09, "square", 0.05, i * 0.07); },
  lap: () => { tone(784, 0.14, "square", 0.06); tone(1047, 0.22, "square", 0.06, 0.13); },
  finish: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.28, "square", 0.06, i * 0.16)); },
  rocket: () => tone(1200, 0.4, "sawtooth", 0.04),
};
export function toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; }
