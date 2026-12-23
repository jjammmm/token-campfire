// 소개 글(README.md)에 넣는 움직이는 그림을 만든다: 밤 숲에서 타는 모닥불. 불은 앱이 그리는 것을 그대로 쓴다. ffmpeg가 있어야 한다
// 움직이는 PNG(APNG)다. 같은 그림이 GIF의 십분의 일이고, 못 읽는 곳에서는 첫 장면이 보인다
//   npm run readme            images/ 폴더의 그림을 모두 다시 만든다
//   npm run readme -- hero    하나만 (hero 첫 그림, desk 작업 화면 위, speed 속도 비교, phoenix 불사조, dragon 용, out 꺼진 불, ash 재)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import fire from '../app/fire.js'; import burn from '../app/burn.js'; import speech from '../app/bubble.js'; import { canvas } from './shots.mjs';
const { Campfire, W, H } = fire, { levelOf, perSec } = burn, SUB = 2, rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hash = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const warm = ['#2c3326', '#4a3524', '#7a4425', '#b8602a'].map(rgb), bark = ['#6b4128', '#2f3a2f'].map(rgb), CORNER = [5, 3, 2, 1, 1]; // CORNER: 모서리를 점으로 둥글린다. 윗줄부터 비워 두는 점의 수

const round = (px, w, h, k) => { CORNER.forEach((n, j) => { for (let y = j * k; y < (j + 1) * k; y++) for (let x = 0; x < n * k; x++) for (const X of [x, w - 1 - x]) for (const Y of [y, h - 1 - y]) px[(Y * w + X) * 4 + 3] = 0; }); return px; };

class Forest { // 앱의 미리보기(index.html의 buildScene, paintScene)와 같은 숲. spots는 모닥불을 놓을 가로 자리
  constructor(w, h, spots) {
    const horizon = Math.round(h * .68), by = Math.min(h - 4, Math.round(h * .89)), base = Buffer.alloc(w * h * 4, 255), own = new Uint8Array(w * h), near = x => Math.min(...spots.map(s => Math.abs(x - s))); Object.assign(this, { w, h, spots, horizon, by, base, own });
    const dot = (x, y, c, k) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= w || y >= h) return; base.set(c, (y * w + x) * 4); if (k !== undefined) own[y * w + x] = k; };
    const sky = ['#0d2127', '#10282e', '#143137', '#1a3c40', '#234a4a'].map(rgb), cut = [0, .34, .58, .78, .92], ground = ['#17322c', '#132a25', '#0f221f'].map(rgb);
    for (let y = 0; y < horizon + 2; y++) for (let x = 0; x < w; x++) dot(x, y, sky[cut.findLastIndex(c => y / horizon >= c)]);
    this.stars = Array.from({ length: Math.round(w * horizon / 170) }, (_, i) => [hash(i, 5) * w | 0, hash(i, 9) * horizon * .72 | 0, hash(i, 2)]);
    for (let y = horizon; y < h; y++) for (let x = 0; x < w; x++) { const v = (y - horizon) / (h - horizon); dot(x, y, ground[v > .66 ? 2 : v > .3 ? 1 : 0], 0); }
    const tree = (x, y, tall, c, k) => { for (let r = 0; r < tall; r++) { const n = Math.floor((r % (4 + r / tall * 2.4)) * .55 + r * .2); for (let i = -n; i <= n; i++) dot(x + i, y - tall + r, c, k); } dot(x, y, c, k); dot(x, y + 1, c, k); };
    for (let x = -2, i = 0; x < w + 4; i++) { tree(x | 0, horizon, 8 + hash(i, 21) * 8, rgb('#193a3d'), 1); x += 3 + hash(i, 22) * 3.4; }
    for (let x = -3, i = 0; x < w + 5; i++) { const d = Math.min(1, near(x) / 68); if (d > .34) tree(x | 0, horizon + 2, (11 + hash(i, 31) * 9) * (.55 + d * .8), rgb('#112c30'), 2); x += 6 + hash(i, 32) * 6; }
    for (const [x, k] of [[-1, 1.02], [w, .94]]) if (near(x) > 50) tree(x, h + 5, h * k, rgb('#0b1f23'), 3);
    this.rim = []; for (let y = 1; y < h; y++) for (let x = 1; x < w - 1; x++) { const k = own[y * w + x], s = spots.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a); if (k > 1 && own[y * w + x + (x < s ? 1 : -1)] < k) this.rim.push([x, y, k]); }
    for (let i = 0; i < w / 7; i++) { const x = hash(i, 41) * w, y = horizon + 3 + hash(i, 42) * (h - horizon - 4), c = rgb('#1f4238'); dot(x, y, c); dot(x + 1, y - 1, c); dot(x + 2, y, c); }
  }
  paint(fires) { // 불마다 spots의 같은 차례 자리에 놓는다
    const { w, h, horizon, by, own, spots } = this, px = Buffer.from(this.base), put = (x, y, c) => px.set(c, (y * w + x) * 4), t = fires[0].t;
    for (const [x, y, r] of this.stars) if (px[(y * w + x) * 4] < 0x24 && Math.sin(t * (.6 + r) + r * 40) > -.6) put(x, y, r > .8 ? [233, 240, 220] : [120, 158, 150]);
    const lights = fires.map((f, i) => { const L = Math.max(f.L, f.beast ? .8 : 0), at = Math.floor(f.t * 6) / 6, q = .5 + .3 * Math.sin(at * 7.3) * Math.sin(at * 3.1) + .2 * Math.sin(at * 1.7), R = (17 + 40 * L + q * 2) * (.4 + .6 * f.glow); return { x: spots[i], L, R, V: Math.max(3, R * .27), on: f.glow > .1 && f.mood === 'fire', reach: (14 + 70 * L + q * 3) * f.glow }; });
    for (let y = horizon + 1; y < h; y++) for (let x = 0; x < w; x++) { if (own[y * w + x]) continue; let c = -1; for (const s of lights) if (s.on) { const e = Math.hypot((x - s.x) / s.R, (y - by) / s.V), k = e < .28 ? 3 : e < .5 ? 2 : e < .74 ? 1 : e < 1 && s.L > .02 ? 0 : -1; c = Math.max(c, Math.min(k, s.L < .05 ? 1 : 3)); } if (c >= 0) put(x, y, warm[c]); } // 땅에 번지는 불빛
    for (const [x, y, k] of this.rim) for (const s of lights) { const e = Math.hypot(x - s.x, (y - by + 16) * 1.1); if (e < s.reach) { put(x, y, k === 3 && e < s.reach * .7 ? bark[0] : bark[1]); break; } } // 나무 가장자리에 닿는 불빛
    fires.forEach((f, i) => { const d = f.img.data, left = spots[i] - (W >> 1), top = by - Campfire.FLOOR - 1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = d[(y * W + x) * 4 + 3] / 255, X = left + x, Y = top + y; if (!a || X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = (Y * w + X) * 4; for (let c = 0; c < 3; c++) px[j + c] = Math.round(d[(y * W + x) * 4 + c] * a + px[j + c] * (1 - a)); } });
    return round(px, w, h, 1);
  }
}
class Desk { // 작업 화면 위에 불만 떠 있는 모습. 창과 바탕은 이 그림을 위해 그린 것이다. 점 하나가 화면의 1픽셀이고, 모닥불은 점 하나를 3픽셀로 키운다
  constructor(w, h) {
    const base = Buffer.alloc(w * h * 4, 255), box = (x, y, bw, bh, c) => { for (let j = Math.max(0, y); j < Math.min(h, y + bh); j++) for (let i = Math.max(0, x); i < Math.min(w, x + bw); i++) base.set(c, (j * w + i) * 4); }; Object.assign(this, { w, h, base });
    ['#a8c3bb', '#b5cdc2', '#c3d6c8', '#d3dfcf'].map(rgb).forEach((c, i) => box(0, i * 92, w, h, c)); // 하늘
    const hill = (c, top, high, wide, shift) => { for (let x = 0; x < w; x += 4) { const y = Math.round((top - high * (Math.sin((x + shift) / wide) + .4 * Math.sin((x + shift) / wide * 2.3))) / 4) * 4; box(x, y, 4, h - y, c); } }; hill(rgb('#93b3a4'), 330, 22, 90, 40); hill(rgb('#7b9f90'), 382, 16, 62, 210);
    box(0, 0, w, 24, rgb('#eef2ea')); [[14, 10], [36, 34], [82, 22], [116, 28], [156, 22]].forEach(([x, n], i) => box(x, i ? 10 : 8, n, i ? 4 : 8, rgb(i ? '#aab8b0' : '#5e6f68'))); // 메뉴 막대
    const X = 44, Y = 56, wide = 520, dark = rgb('#1b2226'), line = (x, y, n, c) => box(X + x, Y + y, n, 6, rgb(c)); box(X + 6, Y + 8, wide, h, rgb('#6d9082')); box(X, Y, wide, h, dark); box(X, Y, wide, 28, rgb('#2a3338')); for (const [i, c] of ['#e5695a', '#e9b44c', '#6fae7a'].entries()) box(X + 12 + i * 18, Y + 10, 8, 8, rgb(c)); // 창
    for (const [x, y] of [[0, 0], [wide - 4, 0]]) box(X + x, Y + y, 4, 4, rgb('#a8c3bb'));
    const ink = ['#e3a56c', '#8fb7ad', '#e6ddc6', '#6d8a86', '#c98b52'], rows = [[0, [60, 0], [90, 2]], [1, [44, 1], [120, 2], [36, 3]], [1, [80, 4], [150, 2]], [2, [30, 1], [96, 0], [64, 2]], [2, [140, 3]], [1, [52, 0], [70, 2], [40, 1]], [0, [24, 3]], [], [0, [72, 0], [110, 1]], [1, [130, 2], [48, 4]], [1, [36, 1], [84, 2], [90, 3]], [2, [62, 0], [54, 2]], [2, [110, 1], [30, 2]], [1, [46, 4], [120, 2]], [0, [24, 3]], [], [0, [88, 0], [60, 2]], [1, [58, 1], [100, 2]]];
    rows.forEach(([deep, ...bits], i) => { box(X + 16, Y + 48 + i * 20, 8, 6, rgb('#3d494e')); let x = 44 + (deep ?? 0) * 24; for (const [n, c] of bits) { line(x, 48 + i * 20, n, ink[c]); x += n + 12; } });
  }
  paint([f]) {
    const { w, h } = this, px = Buffer.from(this.base), set = (x, y, k, c, a = 1) => { for (let j = y; j < y + k; j++) for (let i = x; i < x + k; i++) { if (i < 0 || j < 0 || i >= w || j >= h) continue; const o = (j * w + i) * 4; for (let n = 0; n < 3; n++) px[o + n] = Math.round(c[n] * a + px[o + n] * (1 - a)); } };
    const d = f.img.data, left = 480, top = h - 24 - (Campfire.FLOOR + 1) * 3; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (d[i + 3]) set(left + x * 3, top + y * 3, 3, d.subarray(i, i + 3), d[i + 3] / 255); }
    const word = f.say, long = speech.widthOf(word), text = new Uint32Array(64 * 20); speech.bubble(text, 64, 20, word, 32, 15, 1, 0); const x0 = 32 - (long + 8 >> 1), dim = rgb('#5e6f68'), end = w - 18 - long * 2; // 메뉴 막대의 숫자: 말풍선과 같은 글꼴
    for (let y = 0; y < 5; y++) for (let x = 0; x < long; x++) { const c = text[(4 + y) * 64 + x0 + 4 + x], r = c & 255; if (c && r !== 0xff && r !== 0xf3) set(end + x * 2, 7 + y * 2, 2, r === 0x2b ? rgb('#2b0f14') : dim); }
    let ink = [0, 0, 0]; speech.mini({ clearRect() {}, set fillStyle(c) { ink = rgb(c); }, fillRect: (x, y) => set(end - 24 + x, 3 + y, 1, ink) }, f.L, f.t, f.mood); return round(px, w, h, 5);
  }
}
const make = (seed, rate, set = {}) => { const f = new Campfire(canvas(), seed); Object.assign(f, { talk: true, rate, goal: rate, level: levelOf(rate, 200), say: perSec(rate), said: 0 }); if (set.mood) { f.turn(set.mood); f.say = set.say; } return f; };
function step(f, dt) { // 앱처럼 속도가 목표로 천천히 따라가고, 말풍선은 0.4초마다 바뀐다
  f.rate += (f.goal * (1 + .05 * Math.sin(f.t * 2.3)) - f.rate) * (1 - Math.exp(-dt / (f.goal > f.rate ? .45 : 1.1))); if (f.mood === 'fire') { f.level = levelOf(f.rate, 200); if ((f.said += dt) > .4) { f.said = 0; f.say = perSec(f.rate < 1 ? 0 : f.rate); } } for (let i = 0; i < SUB; i++) f.step(dt / SUB); f.draw(dt);
}
function movie(name, { size: [w, h], spots, fires, plan = {}, warmup = 4, long, fps, scale, stage = new Forest(w, h, spots) }) { // plan: 몇 초에 무엇을 할지
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'readme-')), raw = path.join(tmp, 'raw'), pal = path.join(tmp, 'pal.png'), out = decodeURIComponent(new URL(`../images/${name}.png`, import.meta.url).pathname), fd = fs.openSync(raw, 'w'), dt = 1 / fps, todo = Object.entries(plan).map(([t, f]) => [+t, f]).sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < warmup * fps; i++) for (const f of fires) step(f, dt); for (let n = 0; n < long * fps; n++) { while (todo.length && todo[0][0] <= n * dt) todo.shift()[1](fires); for (const f of fires) step(f, dt); fs.writeSync(fd, stage.paint(fires)); } fs.closeSync(fd);
  const input = ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', String(fps), '-i', raw]; execFileSync('ffmpeg', [...input, '-vf', 'palettegen=max_colors=255:reserve_transparent=1', pal]);
  execFileSync('ffmpeg', [...input, '-i', pal, '-lavfi', `scale=iw*${scale}:ih*${scale}:flags=neighbor[x];[x][1:v]paletteuse=dither=none`, '-f', 'apng', '-plays', '0', '-pred', 'up', out]); fs.rmSync(tmp, { recursive: true }); console.log(`images/${name}.png ${w * scale}×${h * scale} ${long}초 ${Math.round(fs.statSync(out).size / 1024)}KB`);
}
const go = rate => ([f]) => { f.goal = rate; }, tile = { size: [56, 74], spots: [28], fps: 16.6667, scale: 6 };
const pictures = {
  hero: () => movie('hero', { size: [160, 74], spots: [80], fires: [make(13, 48)], long: 21.6, fps: 16.6667, scale: 10, plan: { 1.6: go(120), 3.8: go(210), 6.2: ([f]) => { f.goal = 620; f.become('phoenix'); }, 10.8: ([f]) => { f.goal = 1200; f.become('dragon'); }, 16.2: ([f]) => { f.goal = 0; f.release(); }, 19.6: go(48) } }),
  desk: () => movie('desk', { size: [800, 440], stage: new Desk(800, 440), fires: [make(16, 96)], long: 9, fps: 16.6667, scale: 2, plan: { 2: ([f]) => { f.toss(3); f.goal = 175; }, 6.4: go(96) } }),
  speed: () => movie('speed', { size: [200, 74], spots: [20, 60, 100, 140, 180], fires: [0, 25, 60, 120, 200].map((v, i) => make(20 + i, v)), warmup: 6, long: 6, fps: 16.6667, scale: 8 }),
  phoenix: () => { const f = make(41, 612); f.become('phoenix'); movie('phoenix', { ...tile, fires: [f], warmup: 4, long: 4 }); },
  dragon: () => { const f = make(42, 1200); f.become('dragon'); movie('dragon', { ...tile, fires: [f], warmup: 4, long: 5 }); },
  out: () => movie('out', { ...tile, fires: [make(43, 0, { mood: 'out', say: 'zzz' })], warmup: 8, long: 4 }), ash: () => movie('ash', { ...tile, fires: [make(44, 0, { mood: 'ash', say: '⌛2h 14m' })], warmup: 10, long: 4 }),
};
if (import.meta.url === new URL(process.argv[1], 'file:').href) for (const name of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(pictures)) pictures[name]();
