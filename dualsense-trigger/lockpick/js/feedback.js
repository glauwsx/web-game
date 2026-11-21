// 手把回饋：扳機阻力、燈條、震動
import { ds, L, game, pinWindow } from './state.js';

// ---------- 手把回饋 ----------
// 震動是多個脈衝疊加：每一幀取目前所有脈衝的最大值
let pulses = [];
export function pulse(l, r, ms, delay = 0) { const t = performance.now() + delay; pulses.push({ l, r, t0: t, t1: t + ms }); }
export function flash(rgb, ms) { game.flash = { rgb, until: performance.now() + ms }; }

export function tension() {
  const l = ds.st.l2;
  return l < L.tensionMin ? 'none' : l > L.tensionMax ? 'over' : 'ok';
}

export function updateOutputs(now) {
  // 扳機
  let r2 = null, l2 = { mode: 'feedback', start: 1, force: 3 };
  if (game.phase === 'pick') {
    const t = tension(), p = game.pins[game.cur];
    if (t === 'ok') r2 = { mode: 'weapon', start: p.zone, end: p.zone + L.span, force: 8 };
    else if (t === 'over') r2 = { mode: 'feedback', start: 0, force: 8 };   // 扭力太大：卡死
  } else if (!['turn', 'intro', 'signal'].includes(game.phase)) l2 = null;
  // 燈條
  let rgb = [40, 22, 0];
  if (game.phase === 'pick') {
    const t = tension(), p = game.pins[game.cur], [lo, hi] = pinWindow(p);
    rgb = t === 'ok' ? [70, 50, 15] : t === 'over' ? [90, 20, 0] : [20, 10, 0];
    if (t === 'ok' && p.fails >= L.hintAfter && ds.st.r2 >= lo && ds.st.r2 <= hi) rgb = [255, 200, 70];   // 提示
  } else if (game.phase === 'turn') rgb = [40, 120, 50];
  else if (game.phase === 'win') rgb = [0, 160, 60];
  else if (game.phase === 'caught') rgb = [60, 0, 0];
  if (L.heartbeat && ['pick', 'turn'].includes(game.phase)) {
    const glow = Math.exp(-(now - game.beatAt) / 160);   // 燈條跟著心跳閃紅
    rgb = [Math.min(255, rgb[0] + 200 * glow), rgb[1] * (1 - glow), rgb[2] * (1 - glow)];
  }
  if (game.siren) rgb = Math.floor(now / 200) % 2 ? [255, 0, 0] : [0, 40, 255];
  if (game.flash && now < game.flash.until) rgb = game.flash.rgb;
  // 震動
  pulses = pulses.filter(p => p.t1 > now);
  let rumL = 0, rumR = 0;
  for (const p of pulses) if (p.t0 <= now) { rumL = Math.max(rumL, p.l); rumR = Math.max(rumR, p.r); }
  const n = game.pins.filter(p => p.set).length;
  ds.set({ r2, l2, rgb: rgb.map(Math.round), rumL, rumR, leds: [0, 0x01, 0x03, 0x07, 0x0f, 0x1f][n] });
}
