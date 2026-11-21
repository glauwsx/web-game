// 畫面：把遊戲狀態畫到 SVG 和 HUD
import { $, NS, ds, L, game, pinX, elapsed } from './state.js';
import { tension } from './feedback.js';

export function buildChambers() {
  const g = $('#chambers'); g.innerHTML = '';
  game.pins.forEach((p, i) => {
    const x = pinX(i), el = document.createElementNS(NS, 'g');
    el.innerHTML = `
      <rect class="slot" x="${x - 22}" y="62" width="44" height="232" rx="4" fill="#0f1013" stroke="#3b3e47" stroke-width="2"/>
      <g class="pin" opacity="0">
        <path d="M${x - 12} 70 v8 l24 6 l-24 6 l24 6 l-24 6 l24 6 l-24 6" stroke="#8a8f99" stroke-width="3" fill="none"/>
        <rect x="${x - 17}" y="118" width="34" height="82" rx="4" fill="url(#steel)"/>
        <rect x="${x - 17}" y="200" width="34" height="${40 + p.zone * 5}" rx="4" fill="url(#brass)"/>
      </g>
      <text class="q" x="${x}" y="185" fill="#3b3e47" font-size="26" text-anchor="middle">?</text>`;
    g.append(el);
  });
}

export function render(now) {
  const st = ds.st;
  const tipX = game.phase === 'pick' ? pinX(game.cur) : pinX(0) - 60;
  const lift = game.phase === 'pick' ? st.r2 / 255 * 34 : 0;
  $('#pick').setAttribute('d', `M20 318 H${tipX - 26} Q${tipX - 6} 318 ${tipX} ${318 - 8 - lift}`);
  const tState = tension();
  const col = { none: '#666', ok: '#5fcf8a', over: '#e8604c' }[tState];
  $('#wrench').setAttribute('transform', `translate(120 318) rotate(${-st.l2 / 255 * 18})`);
  $('#wrench path').setAttribute('stroke', col);
  $('#tensionBar').setAttribute('width', st.l2 / 255 * 140); $('#tensionBar').setAttribute('fill', col);
  $('#tensionOk').setAttribute('x', 40 + L.tensionMin / 255 * 140);
  $('#tensionOk').setAttribute('width', (L.tensionMax - L.tensionMin) / 255 * 140);
  [...$('#chambers').children].forEach((el, i) => {
    const p = game.pins[i];
    el.querySelector('.pin').setAttribute('opacity', p.set ? 1 : 0);
    el.querySelector('.q').setAttribute('opacity', p.set ? 0 : 1);
    el.querySelector('.slot').setAttribute('stroke', game.phase === 'pick' && i === game.cur ? '#d9a441' : '#3b3e47');
  });
  $('#face').setAttribute('transform', `rotate(${game.turn})`);
  // HUD
  $('#hudPins').textContent = `${game.pins.filter(p => p.set).length} / ${game.pins.length}`;
  $('#hudMiss').textContent = game.misses;
  const t = elapsed(now), playing = ['pick', 'turn'].includes(game.phase);
  if (L.time) {
    const left = Math.max(0, L.time - t);
    $('#hudTimeLabel').textContent = '剩餘';
    $('#hudTime').textContent = left.toFixed(1);
    $('#hudTime').classList.toggle('urgent', left < 15);
    $('#timebar').style.width = (left / L.time * 100) + '%';
    $('#timebar').style.background = left < 15 ? 'var(--bad)' : 'var(--gold)';
  } else {
    $('#hudTimeLabel').textContent = '時間';
    $('#hudTime').textContent = t.toFixed(1); $('#hudTime').classList.remove('urgent');
    $('#timebar').style.width = '0';
  }
  // 心跳圖示
  const hb = L.heartbeat && (playing || game.phase === 'caught');
  $('#heart').setAttribute('opacity', hb ? 1 : 0);
  $('#hudBpm').textContent = hb ? `　心跳 ${Math.round(game.bpm)}` : '';
  if (hb) {
    const s = 1 + 0.25 * Math.exp(-(now - game.beatAt) / 120);
    $('#heartPath').setAttribute('transform', `scale(${s})`);
    $('#bpmText').textContent = Math.round(game.bpm) + ' BPM';
  }
  // 警察的手電筒：最後 15 秒出現，越來越亮
  const left = L.time ? L.time - t : Infinity;
  if (game.phase === 'caught') { $('#beam').style.opacity = 1; $('#beam').style.setProperty('--bx', '50%'); }
  else if (playing && left < 15) {
    $('#beam').style.opacity = Math.min(1, (15 - left) / 12);
    $('#beam').style.setProperty('--bx', (50 + 45 * Math.sin(now / 900)) + '%');
  } else $('#beam').style.opacity = 0;
}
