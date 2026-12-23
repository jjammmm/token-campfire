// 앱 아이콘(icon/app.icns)을 그린다: 밤 숲에서 타는 모닥불. 64×64점 그림 하나를 모든 크기에 쓴다.
// 32픽셀 아래는 넣지 않는다: 맥이 큰 그림을 줄여 쓴다. 따로 그려 넣으면 macOS 26이 회색 받침을 덧댄다.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Campfire } from '../app/art/fire.js';
import { FLOOR, GH, GW, rgb } from '../app/art/kit.js';
import { at, canvas, png } from './kit.mjs';

const N = 64;
const MID = N / 2;
const GROUND = 52; // 모닥불이 놓이는 줄
const HORIZON = 37;
const SHOT = { seed: 13, level: 0.85, frame: 284 }; // 불꽃 모양이 예쁜 장면

const SKY = ['#0f2a31', '#143740', '#1a454c', '#225557'].map(rgb);
const LAND = ['#17332c', '#122822'].map(rgb);
const FAR = rgb('#1b4246');
const NEAR = rgb('#0c2226');
const GLOW = ['#33402b', '#5a3f28', '#9a5427'].map(rgb);
const BRIGHT = rgb('#dfe9d2');
const DIM = rgb('#7fa39a');
const STARS = [
  [14, 13, BRIGHT],
  [22, 19, DIM],
  [43, 11, DIM],
  [50, 16, BRIGHT],
  [36, 9, BRIGHT],
  [25, 10, DIM],
];
const FIRS = [
  [5, 24],
  [12, 17],
  [52, 16],
  [59, 23],
];

function scene() {
  const dots = Buffer.alloc(N * N * 4, 255);
  const dot = (x, y, color) => {
    if (x >= 0 && y >= 0 && x < N && y < N) dots.set(color, (y * N + x) * 4);
  };
  for (let y = 0; y < N; y++) {
    const sky = SKY[y < 14 ? 0 : y < 23 ? 1 : y < 31 ? 2 : 3];
    for (let x = 0; x < N; x++) dot(x, y, y < HORIZON ? sky : LAND[y < 50 ? 0 : 1]);
  }
  for (const [x, y, color] of STARS) dot(x, y, color);
  for (let x = 0; x < N; x++) {
    for (let y = HORIZON - 4 - Math.abs(3 - ((x + 2) % 6)); y < HORIZON; y++) dot(x, y, FAR); // 멀리 보이는 숲
  }
  for (const [x, tall] of FIRS) {
    for (let r = 0; r < tall; r++) {
      const wide = Math.floor((r % 5) * 0.5 + r * 0.24);
      for (let i = -wide; i <= wide; i++) dot(x + i, HORIZON + 2 - tall + r, NEAR);
    }
  }
  for (let y = HORIZON + 2; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const e = Math.hypot((x + 0.5 - MID) / 25, (y - GROUND) / 7.5);
      if (e < 1) dot(x, y, GLOW[e < 0.62 ? 2 : e < 0.82 ? 1 : 0]);
    }
  }
  light(dots, dot);
  return dots;
}

function light(dots, dot) {
  // 모닥불은 앱이 그리는 것을 그대로 쓴다
  const fire = new Campfire(canvas(), SHOT.seed);
  fire.level = SHOT.level;
  for (let i = 0; i < SHOT.frame; i++) fire.step(1 / 24);
  fire.sparks = [];
  fire.draw();
  const { data } = fire.img;
  const top = GROUND - FLOOR - 1;
  for (let y = Math.max(0, -top); y < GH; y++) {
    for (let x = 0; x < GW; x++) {
      const from = (y * GW + x) * 4;
      const to = ((top + y) * N + MID - GW / 2 + x) * 4;
      const a = data[from + 3] / 255; // 장작 밑 그림자는 반투명하다
      if (!a || top + y >= N) continue;
      const mixed = [0, 1, 2].map(c => Math.round(data[from + c] * a + dots[to + c] * (1 - a)));
      dot(MID - GW / 2 + x, top + y, mixed);
    }
  }
}

// ─────────────────────────── 맥 아이콘의 바탕: 1024 가운데의 824 크기 둥근 네모. 모서리는 애플이 쓰는 부드러운 곡선이다

const CORNER = (() => {
  const out = [];
  const curve = (...points) => {
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const u = 1 - t;
      const part = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      out.push([0, 1].map(k => points.reduce((sum, p, j) => sum + p[k] * part[j], 0) * 185.4));
    }
  };
  curve([1.52866, 0], [1.08849, 0], [0.86841, 0], [0.66993, 0.0655]);
  curve([0.63149, 0.07491], [0.37282, 0.16906], [0.16906, 0.37282], [0.07491, 0.63149]);
  curve([0.07491, 0.63149], [0, 0.86841], [0, 1.08849], [0, 1.52866]);
  return out;
})();

/** 그 높이에서 옆이 얼마나 들어가는지 */
function inset(y) {
  const d = Math.min(y, 824 - y);
  if (d < 0) return 412;
  const i = CORNER.findIndex(p => p[1] >= d);
  if (i < 0) return 0;
  if (i === 0) return CORNER[0][0];
  const [a, b] = [CORNER[i - 1], CORNER[i]];
  return a[0] + ((b[0] - a[0]) * (d - a[1])) / (b[1] - a[1] || 1);
}

/** 점마다 둥근 네모에 덮이는 정도 0~1 */
function cover(size) {
  const out = new Float32Array(size * size);
  const k = 1024 / size;
  const slices = 8;
  for (let y = 0; y < size; y++) {
    for (let s = 0; s < slices; s++) {
      const e = inset((y + (s + 0.5) / slices) * k - 100);
      const l = (100 + e) / k;
      const r = (924 - e) / k;
      for (let x = Math.floor(l); x < Math.min(size, r); x++) {
        out[y * size + x] += Math.max(0, Math.min(x + 1, r) - Math.max(x, l)) / slices;
      }
    }
  }
  return out;
}

/** 한 크기의 PNG */
function icon(size, art) {
  const k = size / N;
  const on = cover(size);
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const to = (y * size + x) * 4;
      const from = (Math.floor(y / k) * N + Math.floor(x / k)) * 4;
      art.copy(out, to, from, from + 3);
      out[to + 3] = Math.round(on[y * size + x] * 255);
    }
  }
  return png(size, size, out, 4);
}

const art = scene();
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'icon-'));
const set = path.join(work, 'app.iconset');
fs.mkdirSync(set);
fs.mkdirSync(at('icon'), { recursive: true });
for (const size of [32, 128, 256, 512]) {
  if (size > 32) fs.writeFileSync(path.join(set, `icon_${size}x${size}.png`), icon(size, art));
  fs.writeFileSync(path.join(set, `icon_${size}x${size}@2x.png`), icon(size * 2, art));
}
execFileSync('iconutil', ['-c', 'icns', set, '-o', at('icon/app.icns')]);
fs.writeFileSync(at('icon/app.png'), icon(1024, art));
fs.rmSync(work, { recursive: true });
console.log('icon/app.icns', `${Math.round(fs.statSync(at('icon/app.icns')).size / 1024)}KB`);
