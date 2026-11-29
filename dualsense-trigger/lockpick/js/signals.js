// 訊號記憶（第三、四關）
import { $, L, game, say, showOverlay } from './state.js';
import { pulse, flash } from './feedback.js';
import { audio, sfx } from './audio.js';

export const KEYS = [{ id: 'square', sym: '□' }, { id: 'circle', sym: '○' }, { id: 'triangle', sym: '△' }, { id: 'cross', sym: '✕' }];
const SIGNALS = [
  { rgb: [255, 40, 40],  steps: [[0, 220, 0, 80], [0, 220, 180, 80]] },                              // 短短（右馬達，輕）
  { rgb: [40, 110, 255], steps: [[230, 0, 0, 650]] },                                                // 長（左馬達，重）
  { rgb: [60, 255, 90],  steps: [[0, 200, 0, 70], [230, 0, 160, 400], [0, 200, 640, 70]] },          // 短長短
  { rgb: [200, 60, 255], steps: [[255, 255, 0, 70], [255, 255, 150, 70], [255, 255, 300, 70]] },     // 三連震（雙馬達）
];

export function playSignal(i, color) {
  const s = SIGNALS[i];
  let total = 0;
  for (const [l, r, d, ms] of s.steps) { pulse(l, r, ms, d); total = Math.max(total, d + ms); }
  if (color) flash(s.rgb, total + 80);
  return total;
}

export function startMemo() {
  game.map = [0, 1, 2, 3].sort(() => Math.random() - 0.5);   // map[第幾個鍵] = 訊號編號
  game.phase = 'memo';
  const box = $('#memoKeys'); box.innerHTML = '';
  KEYS.forEach((k, i) => { const c = document.createElement('button'); c.className = 'chip'; c.textContent = k.sym; c.onclick = () => { audio(); memoPress(i); }; box.append(c); });
  $('#memoTip').textContent = L.colorHint ? '這一關每種訊號有自己的燈條顏色。' : '這一關只有震動，沒有燈色。';
  showOverlay('ovMemo'); say('');
}

export function memoPress(i) {
  playSignal(game.map[i], L.colorHint);
  const c = $('#memoKeys').children[i]; c.classList.add('lit'); setTimeout(() => c.classList.remove('lit'), 250);
}

export function startSignal() {
  game.phase = 'signal'; game.lowSince = 0;
  game.target = Math.floor(Math.random() * 4);   // 這次要按的鍵（第幾個）
  game.sigNext = performance.now() + 500;
  say('鎖裡傳來一個訊號……', '按下和它對應的鍵');
}

export function answerSignal(k) {
  if (k === game.target) {
    sfx.set(); pulse(0, 170, 70); flash([0, 255, 90], 250);
    return true;
  }
  game.misses++; sfx.fail(); pulse(200, 0, 160); flash([255, 30, 0], 300);
  say('不是這個訊號', '再回想一下，訊號會再傳一次');
  game.sigNext = performance.now() + 1200;
  return false;
}
