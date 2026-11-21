// 全遊戲共用的狀態與小工具
import { DualSense, zoneRaw } from './dualsense.js';
import { LEVELS } from './levels.js';

export const $ = s => document.querySelector(s);
export const NS = 'http://www.w3.org/2000/svg';
export const ds = new DualSense();

// L 是目前關卡設定。其他檔案讀到的永遠是最新的（要換關請呼叫 setLevel）
export let L = LEVELS[1];
export function setLevel(id) { L = LEVELS[id]; }

export const pinX = i => 150 + (i + 1) * 480 / (L.pins + 1);

export const game = {
  phase: 'connect', pins: [], cur: 0, misses: 0, t0: 0, tEnd: 0,
  lowSince: 0, prevR2: 0, flash: null, gravity0: null, turn: 0,
  bpm: 70, spike: 0, nextBeat: 0, beatAt: 0, nextStep: 0, warned: false, siren: false,
  signalPins: [], map: [0, 1, 2, 3], target: 0, sigNext: 0,
};

export const pinWindow = p => [zoneRaw(p.zone) - 8, zoneRaw(p.zone + L.span) + 5];
export const elapsed = now => game.t0 ? ((game.tEnd || now) - game.t0) / 1000 : 0;
export const progress = now => L.time ? Math.min(1, elapsed(now) / L.time) : 0;

export function say(main, sub = '') { $('#msg').innerHTML = main + (sub ? `<small>${sub}</small>` : ''); }
export function showOverlay(id) { for (const o of ['ovConnect', 'ovSelect', 'ovIntro', 'ovMemo', 'ovWin', 'ovFail']) $('#' + o).classList.toggle('hidden', o !== id); }
