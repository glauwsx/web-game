// 進入點：連線、主迴圈、按鈕
import { $, ds, game, showOverlay } from './state.js';
import { audio } from './audio.js';
import { render } from './render.js';
import { updateOutputs } from './feedback.js';
import { newLock, selectLevel, toSelect, startPick, tick } from './game.js';

window.game = game;   // 方便除錯

// 本機開發時，把 JS 錯誤和階段變化送回 serve.py 印在終端機（公開網址上不會送）
if (['localhost', '127.0.0.1'].includes(location.hostname)) {
  const report = m => fetch('/__log', { method: 'POST', body: m }).catch(() => {});
  window.addEventListener('error', e => report(`錯誤 ${e.message} @ ${e.filename?.split('/').pop()}:${e.lineno}`));
  window.addEventListener('unhandledrejection', e => report(`錯誤 ${e.reason}`));
  let last = '';
  setInterval(() => { if (game.phase !== last) { last = game.phase; report(`階段 → ${last}`); } }, 200);
  report('頁面載入');
}

function loop(now) {
  if (ds.dev) { tick(now); updateOutputs(now); }
  render(now);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// ---------- 連接與滑鼠操作 ----------
async function tryConnect(interactive) {
  try { if (await ds.connect(interactive)) toSelect(); }
  catch (e) { $('#connErr').textContent = e.message; }
}
$('#btnConnect').onclick = () => { audio(); tryConnect(true); };
document.querySelectorAll('[data-level]').forEach(b => b.onclick = () => { audio(); selectLevel(+b.dataset.level); });
$('#btnMemoStart').onclick = () => { audio(); startPick(); };
ds.onDisconnect = () => { game.phase = 'connect'; game.siren = false; showOverlay('ovConnect'); $('#connErr').textContent = '手把已中斷連接'; };
if (navigator.hid) tryConnect(false); else $('#connErr').textContent = '這個瀏覽器不支援 WebHID。請用電腦版 Chrome 或 Edge。';
newLock();

window.addEventListener('beforeunload', () => {
  ds.out = { l2: null, r2: null, rumL: 0, rumR: 0, rgb: [0, 0, 40], leds: 0x04 };
  ds.flush();
});
