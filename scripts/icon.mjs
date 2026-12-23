// 앱 아이콘(icon/app.icns)을 그린다: 밤 숲에서 타는 모닥불. 64×64점 그림 하나를 모든 크기에 쓴다.
// 32픽셀 아래는 넣지 않는다: 맥이 큰 그림을 줄여 쓴다. 따로 그려 넣으면 macOS 26이 회색 받침을 덧댄다.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import fire from '../app/fire.js'; import { canvas, png } from './shots.mjs';
const N = 64, GROUND = 52, HORIZON = 37, MID = 32, rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

export function scene([seed, level, beat] = [13, .85, 81]) { // 64×64점 그림. 모닥불은 앱이 그리는 것을 그대로 쓴다 (씨앗, 세기, 몇 번째 장면)
  const px = Buffer.alloc(N * N * 4, 255), dot = (x, y, c) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < N && y < N) px.set(c, (y * N + x) * 4); };
  const sky = ['#0f2a31', '#143740', '#1a454c', '#225557'].map(rgb), ground = ['#17332c', '#122822'].map(rgb), far = rgb('#1b4246'), near = rgb('#0c2226'), glow = ['#33402b', '#5a3f28', '#9a5427'].map(rgb), star = rgb('#dfe9d2'), dim = rgb('#7fa39a');
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) dot(x, y, y < HORIZON ? sky[y < 14 ? 0 : y < 23 ? 1 : y < 31 ? 2 : 3] : ground[y < 50 ? 0 : 1]);
  for (const [x, y, c] of [[14, 13, star], [22, 19, dim], [43, 11, dim], [50, 16, star], [36, 9, star], [25, 10, dim]]) dot(x, y, c);
  const tree = (x, foot, h, c) => { for (let r = 0; r < h; r++) { const w = Math.floor(r % 5 * .5 + r * .24); for (let i = -w; i <= w; i++) dot(x + i, foot - h + r, c); } };
  for (let x = 0; x < N; x++) for (let y = HORIZON - 4 - Math.abs(3 - (x + 2) % 6); y < HORIZON; y++) dot(x, y, far); // 멀리 보이는 숲
  for (const [x, h] of [[5, 24], [12, 17], [52, 16], [59, 23]]) tree(x, HORIZON + 2, h, near);
  for (let y = HORIZON + 2; y < N; y++) for (let x = 0; x < N; x++) { const e = Math.hypot((x + .5 - MID) / 25, (y - GROUND) / 7.5); if (e < 1) dot(x, y, glow[e < .62 ? 2 : e < .82 ? 1 : 0]); }
  const f = new fire.Campfire(canvas(), seed); f.level = level; for (let i = 0; i < 120 + 2 * (beat + 1); i++) f.step(1 / 24); f.sparks = []; f.draw();
  const { width: w, data: d } = f.img, left = MID - w / 2, top = GROUND - fire.Campfire.FLOOR - 1; for (let y = 0; y < fire.H; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, a = d[i + 3] / 255, j = ((top + y) * N + left + x) * 4; if (a && top + y >= 0 && top + y < N) dot(left + x, top + y, [0, 1, 2].map(c => Math.round(d[i + c] * a + px[j + c] * (1 - a)))); } // 장작 밑 그림자는 반투명하다
  return px;
}
// 맥 아이콘의 바탕: 1024 가운데의 824 크기 둥근 네모. 모서리는 애플이 쓰는 부드러운 곡선이다
const corner = (() => { const r = 185.4, out = [], curve = (a, b, c, d) => { for (let i = 0; i <= 40; i++) { const t = i / 40, u = 1 - t; out.push([0, 1].map(k => (u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]) * r)); } };
  curve([1.52866, 0], [1.08849, 0], [.86841, 0], [.66993, .0655]); curve([.63149, .07491], [.37282, .16906], [.16906, .37282], [.07491, .63149]); curve([.07491, .63149], [0, .86841], [0, 1.08849], [0, 1.52866]); return out; })();
const inset = y => { const d = Math.min(y, 824 - y); if (d < 0) return 412; let i = corner.findIndex(p => p[1] >= d); if (i < 0) return 0; if (!i) return corner[0][0]; const [a, b] = [corner[i - 1], corner[i]]; return a[0] + (b[0] - a[0]) * (d - a[1]) / (b[1] - a[1] || 1); }; // 그 높이에서 옆이 얼마나 들어가는지
function cover(size) { // 점마다 둥근 네모에 덮이는 정도 0~1
  const out = new Float32Array(size * size), k = 1024 / size, S = 8; for (let y = 0; y < size; y++) for (let s = 0; s < S; s++) { const e = inset((y + (s + .5) / S) * k - 100), l = (100 + e) / k, r = (924 - e) / k; for (let x = Math.floor(l); x < Math.min(size, r); x++) out[y * size + x] += Math.max(0, Math.min(x + 1, r) - Math.max(x, l)) / S; } return out;
}
export function icon(size, art) { // 한 크기의 PNG
  const k = size / N, on = cover(size), out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = (y * size + x) * 4, j = ((y / k | 0) * N + (x / k | 0)) * 4; art.copy(out, i, j, j + 3); out[i + 3] = Math.round(on[y * size + x] * 255); } return png(size, size, out, 4);
}
if (import.meta.url === new URL(process.argv[1], 'file:').href) {
  const at = f => new URL('../icon/' + f, import.meta.url).pathname, set = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'icon-')), 'app.iconset'), art = scene(); fs.mkdirSync(set); fs.mkdirSync(at(''), { recursive: true });
  for (const s of [32, 128, 256, 512]) for (const x of [1, 2]) if (s * x > 32) fs.writeFileSync(path.join(set, `icon_${s}x${s}${x === 2 ? '@2x' : ''}.png`), icon(s * x, art));
  execFileSync('iconutil', ['-c', 'icns', set, '-o', at('app.icns')]); fs.writeFileSync(at('app.png'), icon(1024, art)); fs.rmSync(path.dirname(set), { recursive: true }); console.log('icon/app.icns', Math.round(fs.statSync(at('app.icns')).size / 1024) + 'KB');
}
