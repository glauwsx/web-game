// 音效（電腦喇叭，全部用程式合成）
let actx = null;
export function audio() { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); return actx; }
function noiseBurst(t0, dur, freq, gain, type = 'bandpass', curve = 3) {
  const a = audio(), n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** curve;
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf; f.type = type; f.frequency.value = freq; f.Q.value = type === 'bandpass' ? 3 : 0.7; g.gain.value = gain;
  src.connect(f).connect(g).connect(a.destination); src.start(a.currentTime + t0);
}
function tone(t0, dur, freq, type, gain, freqEnd) {
  const a = audio(), o = a.createOscillator(), g = a.createGain(), t = a.currentTime + t0;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur);
}
export const sfx = {
  set()   { noiseBurst(0, 0.03, 3200, 1.2); noiseBurst(0.04, 0.05, 1500, 0.6); },
  snap()  { noiseBurst(0, 0.02, 4500, 1.4); },
  fail()  { tone(0, 0.18, 110, 'square', 0.12); },
  drop()  { for (let i = 0; i < 4; i++) noiseBurst(i * 0.05, 0.03, 2500 - i * 300, 0.7); },
  open()  { noiseBurst(0, 0.08, 600, 1.5); noiseBurst(0.12, 0.08, 400, 1.5); tone(0.25, 0.6, 880, 'sine', 0.15); tone(0.32, 0.8, 1320, 'sine', 0.1); },
  heart(k) { tone(0, 0.13, 62, 'sine', 0.35 + 0.5 * k, 40); tone(0.16, 0.15, 55, 'sine', 0.45 + 0.55 * k, 35); },
  step(k) { noiseBurst(0, 0.07, 300, 0.4 + 1.2 * k, 'lowpass', 4); },
  siren() { for (let i = 0; i < 4; i++) tone(i * 0.4, 0.38, i % 2 ? 620 : 820, 'triangle', 0.08); },
  shout() { tone(0, 0.25, 180, 'sawtooth', 0.12, 140); tone(0.28, 0.35, 160, 'sawtooth', 0.12, 110); },
  gun()   { noiseBurst(0, 0.45, 2200, 2.5, 'lowpass', 5); tone(0, 0.35, 90, 'sine', 0.9, 30); },
};
