// 브라우저 없이 불을 그려 연속 장면을 PNG 한 장으로 뽑는다. 모양을 눈으로 확인할 때 쓴다.
// 예: npm run shots -- out.png 속도=0,.25,.6,1 칸=6 간격=.12 배율=4 배경=light
import fs from 'node:fs'; import zlib from 'node:zlib'; import fire from '../app/fire.js';
const { Campfire, W, H } = fire;
export const canvas = () => ({ id: 'x', width: 0, height: 0, getContext: () => ({ createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) });
export function png(w, h, px, n = 3) { // n: 한 점의 바이트 수. 3은 색만, 4는 투명도까지
  const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; }), crc = b => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0; };
  const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(data.length, 0); b.copy(o, 4); o.writeUInt32BE(crc(b), b.length + 4); return o; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = n === 4 ? 6 : 2; const raw = Buffer.alloc((w * n + 1) * h); for (let y = 0; y < h; y++) px.copy(raw, y * (w * n + 1) + 1, y * w * n, (y + 1) * w * n);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}
const BG = { light: [247, 247, 245], dark: [24, 27, 32], night: [13, 33, 39], mid: [128, 140, 150] };
export class Sheet { // 여러 장면을 격자로 붙인다. crop은 [x, y, 너비, 높이]
  constructor(cols, rows, { scale = 5, crop = [0, 0, W, H], gap = 4 } = {}) { Object.assign(this, { cols, scale, crop, gap }); this.cw = crop[2] * scale + gap; this.ch = crop[3] * scale + gap; this.w = cols * this.cw + gap; this.h = rows * this.ch + gap; this.buf = Buffer.alloc(this.w * this.h * 3, 60); }
  put(col, row, img, bg = 'light') { const { scale: s, crop: [cx, cy, cw, ch], gap } = this, B = BG[bg], d = img.data, ox = gap + col * this.cw, oy = gap + row * this.ch;
    for (let y = 0; y < ch * s; y++) for (let x = 0; x < cw * s; x++) { const i = ((cy + (y / s | 0)) * img.width + cx + (x / s | 0)) * 4, a = d[i + 3] / 255, o = ((oy + y) * this.w + ox + x) * 3; for (let c = 0; c < 3; c++) this.buf[o + c] = d[i + c] * a + B[c] * (1 - a); } }
  save(file) { fs.writeFileSync(file, png(this.w, this.h, this.buf)); return file; }
}
if (import.meta.url === new URL(process.argv[1], 'file:').href) {
  const opt = Object.fromEntries(process.argv.slice(3).map(a => a.split('='))), levels = (opt['속도'] ?? '0,.12,.3,.6,1').split(',').map(Number), cols = +(opt['칸'] ?? 6), gap = +(opt['간격'] ?? .12), sheet = new Sheet(cols, levels.length, { scale: +(opt['배율'] ?? 4) });
  levels.forEach((L, r) => { const f = new Campfire(canvas(), 7 + r); f.level = L; for (let i = 0; i < 120; i++) f.step(1 / 24); for (let c = 0; c < cols; c++) { for (let s = 0; s < Math.max(1, Math.round(gap * 24)); s++) f.step(1 / 24); f.draw(); sheet.put(c, r, f.img, opt['배경'] ?? 'light'); } });
  console.log(sheet.save(process.argv[2] ?? 'shots.png'));
}
