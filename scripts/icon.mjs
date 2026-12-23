// 앱 아이콘을 만든다: 64×64점 그림(icon/art.png) 하나에서 맥용(icon/app.icns)과 윈도우용(icon/app.ico)이 나온다.
// 밤 숲에서 타는 모닥불이다. 모양을 바꾸려면 그림 프로그램으로 art.png를 고치고 이것을 다시 돌린다 (맥에서만 된다).
// 맥에는 32픽셀 아래를 넣지 않는다: 맥이 큰 그림을 줄여 쓴다. 따로 그려 넣으면 macOS 26이 회색 받침을 덧댄다.
// 윈도우의 작은 크기에는 작업 표시줄에 놓는 작은 모닥불을 넣는다: 숲까지 줄이면 알아볼 수 없다.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { mini } from '../app/art/mini.js';
import { at, png } from './kit.mjs';

const N = 64;

// ─────────────────────────── 바탕: 824 크기의 둥근 네모. 모서리는 애플이 쓰는 부드러운 곡선이다

const MARGIN = { mac: 100, windows: 0 }; // 둘레의 빈자리. 맥은 1024 가운데에 놓고, 윈도우는 꽉 채운다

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
function cover(size, margin) {
  const out = new Float32Array(size * size);
  const k = (824 + margin * 2) / size;
  const slices = 8;
  for (let y = 0; y < size; y++) {
    for (let s = 0; s < slices; s++) {
      const e = inset((y + (s + 0.5) / slices) * k - margin);
      const l = (margin + e) / k;
      const r = (margin + 824 - e) / k;
      for (let x = Math.floor(l); x < Math.min(size, r); x++) {
        out[y * size + x] += Math.max(0, Math.min(x + 1, r) - Math.max(x, l)) / slices;
      }
    }
  }
  return out;
}

/** n×n점 그림을 size×size픽셀로 키운다 */
function grow(dots, n, size) {
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const from = (Math.floor((y * n) / size) * n + Math.floor((x * n) / size)) * 4;
      dots.copy(out, (y * size + x) * 4, from, from + 4);
    }
  }
  return out;
}

/** 둥근 네모로 오린 그림 */
function big(size, margin) {
  const out = grow(art, N, size);
  cover(size, margin).forEach((on, i) => {
    out[i * 4 + 3] = Math.round(on * 255);
  });
  return png(size, size, out, 4);
}

/** 바탕이 없는 작은 모닥불. n점을 zoom배로 */
const small = (n, zoom) =>
  png(n * zoom, n * zoom, grow(Buffer.from(mini(0.8, 3, 'fire', n).buffer), n, n * zoom), 4);

/** art.png의 점들. 그림 프로그램마다 PNG를 다르게 적으니, 맥의 sips로 풀어서 읽는다 */
function readArt() {
  const file = path.join(work, 'art.bmp');
  execFileSync('sips', ['-s', 'format', 'bmp', at('icon/art.png'), '--out', file]);
  const data = fs.readFileSync(file);
  const [start, width, height] = [10, 18, 22].map(i => data.readInt32LE(i));
  const bytes = data.readUInt16LE(28) / 8; // 점 하나의 크기
  if (width !== N || Math.abs(height) !== N) throw new Error(`art.png는 ${N}×${N}이어야 합니다`);
  const dots = Buffer.alloc(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    const y = Math.floor(i / N);
    const from = start + ((height < 0 ? y : N - 1 - y) * N + (i % N)) * bytes;
    dots.set([data[from + 2], data[from + 1], data[from], 255], i * 4); // 파랑, 초록, 빨강 순서로 적혀 있다
  }
  return dots;
}

function forMac() {
  const set = path.join(work, 'app.iconset');
  fs.mkdirSync(set);
  for (const size of [32, 128, 256, 512]) {
    if (size > 32) fs.writeFileSync(path.join(set, `icon_${size}x${size}.png`), big(size, MARGIN.mac));
    fs.writeFileSync(path.join(set, `icon_${size}x${size}@2x.png`), big(size * 2, MARGIN.mac));
  }
  execFileSync('iconutil', ['-c', 'icns', set, '-o', at('icon/app.icns')]);
}

function forWindows() {
  // 화면 배율(100~200%)마다 픽셀이 딱 맞는 크기를 넣는다
  const pictures = [
    ...[256, 128, 64].map(size => [size, big(size, MARGIN.windows)]),
    ...[24, 20, 16].map(n => [n * 2, small(n, 2)]),
    ...[24, 20, 16].map(n => [n, small(n, 1)]),
  ];
  // 파일 모양: 머리말 6바이트, 그림마다 차례 16바이트, 그 뒤에 PNG들
  const head = Buffer.alloc(6 + pictures.length * 16);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(pictures.length, 4);
  let from = head.length;
  pictures.forEach(([size, data], i) => {
    const entry = 6 + i * 16;
    head.writeUInt8(size % 256, entry); // 256은 0으로 적는다
    head.writeUInt8(size % 256, entry + 1);
    head.writeUInt16LE(1, entry + 4);
    head.writeUInt16LE(32, entry + 6);
    head.writeUInt32LE(data.length, entry + 8);
    head.writeUInt32LE(from, entry + 12);
    from += data.length;
  });
  fs.writeFileSync(at('icon/app.ico'), Buffer.concat([head, ...pictures.map(([, data]) => data)]));
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'icon-'));
const art = readArt();
forMac();
forWindows();
fs.rmSync(work, { recursive: true });
for (const file of ['icon/app.icns', 'icon/app.ico']) {
  console.log(file, `${Math.round(fs.statSync(at(file)).size / 1024)}KB`);
}
