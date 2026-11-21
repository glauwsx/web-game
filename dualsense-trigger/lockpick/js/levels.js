// 關卡設定。要加新關卡，在這裡新增一筆即可
export const LEVELS = {
  1: { name: '第一關：練習鎖', pins: 3, span: 2, tensionMin: 40, tensionMax: 200, dropMs: 300, hintAfter: 2, time: 0, heartbeat: false,
       intro: ['1. 按住 <span class="keys">L2</span> 施加扭力，保持在綠色範圍。',
               '2. 慢慢壓 <span class="keys">R2</span>。扳機突然變硬，就是碰到鎖針了。',
               '3. 停在變硬的地方，按 <span class="keys">✕</span> 把鎖針頂到位。',
               '壓過頭會聽到「喀」並感覺扳機一鬆，代表要重來。'] },
  2: { name: '第二關：金庫', pins: 4, span: 1, tensionMin: 60, tensionMax: 170, dropMs: 250, hintAfter: Infinity, time: 90, heartbeat: true,
       intro: ['<p class="story">凌晨三點，你潛進了銀行的地下金庫。</p>',
               '<p class="story">警衛每 90 秒巡邏一次。在他走到這裡之前，打開這道鎖。</p>',
               '4 根鎖針，阻力區段更短，扭力範圍更窄，沒有提示。',
               '時間越少，心跳越快。心跳的震動會干擾你感覺扳機。失誤會讓心跳突然加速。'] },
};
const SIGNAL_INTRO = ['1. 開鎖前，先按 <span class="keys">□</span> <span class="keys">○</span> <span class="keys">△</span> <span class="keys">✕</span> 感受每個鍵的訊號，並記住。',
                       '2. 開鎖的方法和前面一樣。但有些鎖針頂到位後，鎖會傳來一個訊號。',
                       '3. 按下和這個訊號對應的鍵，才能繼續。按錯算失誤。',
                       '每次開局，鍵和訊號的對應都會重新洗牌。'];
LEVELS[3] = { name: '第三關：訊號鎖（燈號版）', pins: 4, span: 2, tensionMin: 40, tensionMax: 200, dropMs: 300, hintAfter: 2, time: 0, heartbeat: false,
              signals: 2, colorHint: true, intro: [...SIGNAL_INTRO, '這一關每種訊號有自己的燈條顏色，可以幫助記憶。'] };
LEVELS[4] = { name: '第四關：訊號鎖（純震動）', pins: 4, span: 2, tensionMin: 40, tensionMax: 200, dropMs: 300, hintAfter: 2, time: 0, heartbeat: false,
              signals: 2, colorHint: false, intro: [...SIGNAL_INTRO, '這一關沒有燈色，只能靠震動的節奏分辨。'] };

export { SIGNAL_INTRO };
