// 遊戲流程：開鎖、心跳、被抓、輸入處理
import { $, L, setLevel, ds, game, pinWindow, elapsed, progress, say, showOverlay } from './state.js';
import { LEVELS } from './levels.js';
import { zoneRaw } from './dualsense.js';
import { audio, sfx } from './audio.js';
import { pulse, flash, tension } from './feedback.js';
import { buildChambers } from './render.js';
import { KEYS, startMemo, memoPress, startSignal, answerSignal, playSignal } from './signals.js';

export function newLock() {
  const zones = [];
  while (zones.length < L.pins) {
    const z = 2 + Math.floor(Math.random() * (7 - L.span));   // 起始區 2 ~ 8-span
    if (!zones.length || Math.abs(z - zones.at(-1)) >= 2) zones.push(z);
  }
  game.pins = zones.map(z => ({ zone: z, set: false, fails: 0 }));
  Object.assign(game, { cur: 0, misses: 0, t0: 0, tEnd: 0, turn: 0, gravity0: null, spike: 0, nextBeat: 0, beatAt: 0, nextStep: 0, warned: false, siren: false });
  // 訊號關：隨機挑幾根鎖針，頂到位後鎖會傳來訊號
  game.signalPins = [...game.pins.keys()].sort(() => Math.random() - 0.5).slice(0, L.signals || 0);
  buildChambers();
}

// ---------- 心跳與巡邏（金庫關卡） ----------
function heartbeat(now) {
  const p = progress(now);
  game.spike = Math.max(0, game.spike - 8 * (1 / 60));
  game.bpm = 70 + 100 * p * p + game.spike;   // 70 → 170，後段加速
  if (now >= game.nextBeat) {
    const k = Math.min(1, p + game.spike / 60);
    game.beatAt = now; game.nextBeat = now + 60000 / game.bpm;
    const strength = 70 + 150 * k;             // 越緊張震得越大
    pulse(strength * 0.7, 0, 60); pulse(strength, 0, 75, 160);
    sfx.heart(k);
  }
  const left = L.time - elapsed(now);
  if (left < 15) {
    if (!game.warned) { game.warned = true; say('有腳步聲靠近……', '警衛快到了'); }
    if (now >= game.nextStep) { sfx.step((15 - left) / 15); game.nextStep = now + 650; }
  }
  if (left <= 0) caught();
}

// ---------- 遊戲流程 ----------
export function selectLevel(id) {
  setLevel(id); newLock();
  $('#levelName').textContent = L.name;
  $('#introTitle').textContent = L.name;
  $('#introBody').innerHTML = L.intro.map(t => t.startsWith('<p') ? t : `<p>${t}</p>`).join('');
  game.phase = 'intro'; showOverlay('ovIntro'); say('');
}
export function toSelect() { game.phase = 'select'; game.siren = false; $('#fx').className = ''; showOverlay('ovSelect'); $('#levelName').textContent = '選擇關卡'; say(''); }

function restart() { if (L.signals) startMemo(); else startPick(); }   // 訊號關要先回到記憶階段（重新洗牌）

export function startPick() {
  newLock(); game.phase = 'pick'; showOverlay(null); $('#fx').className = '';
  game.t0 = performance.now();
  say('按住 L2，讓扭力停在綠色範圍', '然後慢慢壓 R2，找扳機變硬的地方');
}

function setPin() {
  const i = game.cur;
  game.pins[i].set = true; sfx.set(); pulse(0, 170, 70); flash([0, 255, 90], 250);
  if (game.signalPins.includes(i)) startSignal(); else advance();
}

function advance() {
  game.cur = game.pins.findIndex(q => !q.set);
  if (game.cur === -1) {
    game.cur = game.pins.length - 1;
    game.phase = 'turn'; game.gravity0 = null;
    say('全部鎖針到位！', ds.st.full ? '把手把往任一方向轉大約 55 度' : '按 ✕ 轉開鎖');
  } else {
    game.phase = 'pick';
    say(`第 ${game.cur} 根到位`, '放開 R2，換下一根。每根鎖針的位置都不同');
  }
}

function missPin(text, sub) {
  const p = game.pins[game.cur];
  p.fails++; game.misses++;
  if (L.heartbeat) game.spike = Math.min(40, game.spike + 18);   // 失誤：心跳突然加速
  sfx.fail(); pulse(200, 0, 160); flash([255, 30, 0], 300);
  say(text, p.fails === L.hintAfter ? '提示已開啟：R2 壓在正確位置時，燈條會變亮' : sub);
}

function dropPins() {
  if (!game.pins.some(p => p.set)) return;
  for (const p of game.pins) p.set = false;
  game.cur = 0; sfx.drop(); pulse(120, 120, 250); flash([255, 30, 0], 300);
  if (L.heartbeat) game.spike = Math.min(40, game.spike + 12);
  say('扭力放掉了，鎖針全部掉回去', 'L2 要一直保持在綠色範圍');
}

function handlePress(b) {
  const st = ds.st;
  if (game.phase === 'select') { const n = { cross: 1, triangle: 2, square: 3, circle: 4 }[b]; if (n) selectLevel(n); return; }
  if (game.phase === 'intro') { if (b === 'cross') restart(); if (b === 'circle') toSelect(); return; }
  if (game.phase === 'win' || game.phase === 'fail') { if (b === 'cross') restart(); if (b === 'circle') toSelect(); return; }
  if (game.phase === 'memo') {
    const k = KEYS.findIndex(x => x.id === b);
    if (k >= 0) memoPress(k); else if (b === 'options') startPick();
    return;
  }
  if (b === 'options' && ['pick', 'turn', 'signal'].includes(game.phase)) { restart(); return; }
  if (game.phase === 'signal') { const k = KEYS.findIndex(x => x.id === b); if (k >= 0 && answerSignal(k)) advance(); return; }
  if (b !== 'cross') return;
  if (game.phase === 'pick') {
    const t = tension(), [lo, hi] = pinWindow(game.pins[game.cur]);
    if (t === 'none') say('先按住 L2 施加扭力');
    else if (t === 'over') missPin('扭力太大，鎖針卡死了', 'L2 放輕一點，回到綠色範圍');
    else if (st.r2 < lo) missPin('還沒碰到鎖針', '再壓深一點，找扳機變硬的地方');
    else if (st.r2 > hi) missPin('壓過頭了', '扳機變硬後就停住，不要壓到「喀」');
    else setPin();
  } else if (game.phase === 'turn' && !st.full) openLock();
}

export function tick(now) {
  const st = ds.st;
  for (const b of ds.takePresses()) { audio(); handlePress(b); }

  if (game.phase === 'pick') {
    if (st.l2 < L.tensionMin / 2) { if (!game.lowSince) game.lowSince = now; else if (now - game.lowSince > L.dropMs) { dropPins(); game.lowSince = now + 1e9; } }
    else game.lowSince = 0;
    const hi = zoneRaw(game.pins[game.cur].zone + L.span);
    if (tension() === 'ok' && game.prevR2 < hi && st.r2 >= hi + 4) sfx.snap();
    game.prevR2 = st.r2;
  }

  if (game.phase === 'signal' && now >= game.sigNext) {
    game.sigNext = now + playSignal(game.map[game.target], L.colorHint) + 2200;   // 沒按就重複傳送
  }

  if (game.phase === 'turn' && st.full) {
    const a = st.accel, len = Math.hypot(...a);
    if (len > 0.5) {
      if (!game.gravity0) game.gravity0 = a.map(x => x / len);
      const cos = Math.max(-1, Math.min(1, a.reduce((s, x, k) => s + x / len * game.gravity0[k], 0)));
      const ang = Math.acos(cos) * 180 / Math.PI, prev = game.turn;
      game.turn = Math.min(90, ang * 90 / 55);
      if (Math.floor(game.turn / 15) > Math.floor(prev / 15)) pulse(0, 90, 40);
      if (ang >= 55) openLock();
    }
  }

  if (L.heartbeat && ['pick', 'turn'].includes(game.phase)) heartbeat(now);
}

function openLock() {
  game.phase = 'win'; game.turn = 90; game.tEnd = performance.now();
  sfx.open(); pulse(255, 180, 350);
  const t = (game.tEnd - game.t0) / 1000;
  if (L.time) {
    const left = L.time - t;
    $('#winTitle').textContent = '金庫打開了';
    $('#stars').textContent = left >= 40 ? '★★★' : left >= 20 ? '★★☆' : '★☆☆';
    $('#winText').textContent = `剩餘 ${left.toFixed(1)} 秒，失誤 ${game.misses} 次。警衛到之前，你已經消失在黑暗裡。`;
  } else {
    $('#winTitle').textContent = '開鎖成功';
    $('#stars').textContent = game.misses === 0 ? '★★★' : game.misses <= 2 ? '★★☆' : '★☆☆';
    $('#winText').textContent = `用時 ${t.toFixed(1)} 秒，失誤 ${game.misses} 次`;
  }
  say('');
  setTimeout(() => game.phase === 'win' && showOverlay('ovWin'), 600);
}

// 時間到：被發現 → 警燈 → 開槍
function caught() {
  game.phase = 'caught'; game.tEnd = performance.now();
  const set = game.pins.filter(p => p.set).length;
  say('「警察！不許動！」');
  sfx.shout(); sfx.siren();
  game.siren = true; $('#fx').className = 'siren';
  pulse(120, 120, 300);
  const shot = delay => setTimeout(() => {
    if (game.phase !== 'caught') return;
    game.siren = false; flash([255, 255, 255], 120);
    $('#fx').className = ''; void $('#fx').offsetWidth; $('#fx').className = 'shot';
    $('#stage').classList.remove('shake'); void $('#stage').offsetWidth; $('#stage').classList.add('shake');
    sfx.gun();
    pulse(255, 255, 110); pulse(200, 60, 260, 110);   // 開槍：瞬間最大震動，再拖一段餘震
  }, delay);
  shot(1700); shot(2050);
  setTimeout(() => {
    if (game.phase !== 'caught') return;
    game.phase = 'fail';
    $('#failText').textContent = `你打開了 ${set} / ${game.pins.length} 根鎖針，失誤 ${game.misses} 次。`;
    showOverlay('ovFail'); say('');
  }, 3200);
}
