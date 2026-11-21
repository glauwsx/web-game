// DualSense 手把（WebHID）：連線、讀取輸入、送出扳機／震動／燈光
const VENDOR = 0x054c, PRODUCTS = [0x0ce6, 0x0df2];
export const zoneRaw = k => Math.min(255, 5 + 30 * k);   // 第 k 區對應的扳機按壓量（實測）

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(bytes) { let c = 0xffffffff; for (const x of bytes) c = CRC_TABLE[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

function encodeEffect(c) {
  const b = new Uint8Array(11);
  if (!c || c.mode === 'off') { b[0] = 0x05; return b; }
  if (c.mode === 'feedback') {
    let active = 0, force = 0;
    for (let i = c.start; i < 10; i++) { active |= 1 << i; force += (c.force - 1) * 2 ** (3 * i); }
    b[0] = 0x21; b[1] = active & 0xff; b[2] = active >> 8;
    for (let i = 0; i < 4; i++) b[3 + i] = Math.floor(force / 2 ** (8 * i)) & 0xff;
  } else if (c.mode === 'weapon') {
    const zones = (1 << c.start) | (1 << c.end);
    b[0] = 0x25; b[1] = zones & 0xff; b[2] = zones >> 8; b[3] = c.force - 1;
  }
  return b;
}

const BUTTONS = { square: [0, 0x10], cross: [0, 0x20], circle: [0, 0x40], triangle: [0, 0x80], options: [1, 0x20], ps: [2, 0x01] };

export class DualSense {
  constructor() {
    this.dev = null; this.bt = false; this.seq = 0; this.timer = null; this.lightSetup = true;
    this.out = { l2: null, r2: null, rumL: 0, rumR: 0, rgb: [0, 0, 0], leds: 0 };
    this.lastSent = '';
    this.st = { l2: 0, r2: 0, b: [8, 0, 0], accel: [0, 0, 0], full: false };
    this.presses = [];
    this.onDisconnect = () => {};
  }
  async connect(interactive) {
    if (!navigator.hid) throw new Error('這個瀏覽器不支援 WebHID。請用電腦版 Chrome 或 Edge。');
    let d = (await navigator.hid.getDevices()).find(x => x.vendorId === VENDOR && PRODUCTS.includes(x.productId));
    if (!d && interactive) [d] = await navigator.hid.requestDevice({ filters: PRODUCTS.map(productId => ({ vendorId: VENDOR, productId })) });
    if (!d) return false;
    if (!d.opened) await d.open();
    this.dev = d; this.lightSetup = true; this.lastSent = '';
    this.bt = d.collections.some(c => (c.outputReports || []).some(r => r.reportId === 0x31));
    if (this.bt) { try { await d.receiveFeatureReport(0x05); } catch {} }   // 切換到完整報告模式
    d.addEventListener('inputreport', e => this.onInput(e));
    navigator.hid.addEventListener('disconnect', e => { if (e.device === this.dev) { this.dev = null; this.onDisconnect(); } });
    this.flush();
    return true;
  }
  onInput(e) {
    const v = e.data, st = this.st;
    let o;
    if (e.reportId === 0x01 && v.byteLength >= 60) o = 0;
    else if (e.reportId === 0x31) o = 1;
    else if (e.reportId === 0x01) { st.full = false; st.l2 = v.getUint8(7); st.r2 = v.getUint8(8); this.setButtons([v.getUint8(4), v.getUint8(5), v.getUint8(6)]); return; }
    else return;
    st.full = true;
    st.l2 = v.getUint8(o + 4); st.r2 = v.getUint8(o + 5);
    for (let k = 0; k < 3; k++) st.accel[k] = v.getInt16(o + 21 + 2 * k, true) / 8192;
    this.setButtons([v.getUint8(o + 7), v.getUint8(o + 8), v.getUint8(o + 9)]);
  }
  setButtons(b) {
    for (const [name, [i, m]] of Object.entries(BUTTONS)) {
      if ((b[i] & m) && !(this.st.b[i] & m)) this.presses.push(name);   // 只記錄「剛按下」
    }
    this.st.b = b;
  }
  takePresses() { const p = this.presses; this.presses = []; return p; }
  set(patch) { Object.assign(this.out, patch); if (!this.timer) this.timer = setTimeout(() => { this.timer = null; this.flush(); }, 8); }
  build() {
    const o = this.out, p = new Uint8Array(47);
    p[0] = 0x01 | 0x02 | 0x04 | 0x08;   // 震動、右扳機、左扳機
    p[1] = 0x04 | 0x10;                 // 燈條、玩家指示燈
    p[2] = o.rumR; p[3] = o.rumL;
    p.set(encodeEffect(o.r2), 10); p.set(encodeEffect(o.l2), 21);
    p[38] = 0x04;
    if (this.lightSetup) { p[38] |= 0x02; p[41] = 0x02; }
    p[43] = o.leds | 0x20;
    p[44] = o.rgb[0]; p[45] = o.rgb[1]; p[46] = o.rgb[2];
    return p;
  }
  async flush() {
    if (!this.dev?.opened) return;
    const common = this.build(), key = common.join(',');
    if (key === this.lastSent) return;   // 沒變就不送
    this.lastSent = key; this.lightSetup = false;
    try {
      if (!this.bt) await this.dev.sendReport(0x02, common);
      else {
        const data = new Uint8Array(77);
        data[0] = (this.seq << 4) & 0xf0; this.seq = (this.seq + 1) & 0x0f; data[1] = 0x10;
        data.set(common, 2);
        new DataView(data.buffer).setUint32(73, crc32([0xa2, 0x31, ...data.subarray(0, 73)]), true);
        await this.dev.sendReport(0x31, data);
      }
    } catch (e) { console.warn(e); }
  }
}
