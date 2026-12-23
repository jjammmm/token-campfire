// 브라우저 없이 불을 그리는 도구들: 가짜 캔버스, PNG 만들기, 여러 장면을 붙이는 종이
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { GH, GW } from '../app/art/kit.js';

/** 이 프로젝트 안의 자리 */
export const at = (...parts) => path.join(import.meta.dirname, '..', ...parts);

/** Campfire가 그릴 수 있는 가짜 캔버스. 그림은 fire.all에 남는다 */
export const canvas = () => ({
  width: 0,
  height: 0,
  getContext: () => ({
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    putImageData() {},
  }),
});

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc(bytes) {
  let c = ~0;
  for (const b of bytes) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc(body), body.length + 4);
  return out;
}

/** w×h 그림을 PNG로. 점 하나는 3바이트(색)나 4바이트(색과 투명도) */
export function png(w, h, dots, bytes = 3) {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head[8] = 8;
  head[9] = bytes === 4 ? 6 : 2;
  const line = w * bytes;
  const raw = Buffer.alloc((line + 1) * h); // 줄마다 앞에 거르개 번호(0)가 붙는다
  for (let y = 0; y < h; y++) dots.copy(raw, y * (line + 1) + 1, y * line, (y + 1) * line);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', zlib.deflateSync(raw, { level: 6 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const PAPER = { light: [247, 247, 245], dark: [24, 27, 32], night: [13, 33, 39], mid: [128, 140, 150] };

/** 여러 장면을 격자로 붙인다 */
export class Sheet {
  constructor(cols, rows, { scale = 5, gap = 4 } = {}) {
    this.scale = scale;
    this.gap = gap;
    this.cellW = GW * scale + gap;
    this.cellH = GH * scale + gap;
    this.w = cols * this.cellW + gap;
    this.h = rows * this.cellH + gap;
    this.dots = Buffer.alloc(this.w * this.h * 3, 60);
  }

  /** 불(Campfire)의 지금 그림을 col칸 row줄에 붙인다 */
  put(col, row, fire, paper = 'light') {
    const { scale, gap, cellW, cellH, w, dots } = this;
    const under = PAPER[paper];
    const { data } = fire.img;
    for (let y = 0; y < GH * scale; y++) {
      for (let x = 0; x < GW * scale; x++) {
        const from = (Math.floor(y / scale) * GW + Math.floor(x / scale)) * 4;
        const to = ((gap + row * cellH + y) * w + gap + col * cellW + x) * 3;
        const a = data[from + 3] / 255;
        for (let c = 0; c < 3; c++) dots[to + c] = data[from + c] * a + under[c] * (1 - a);
      }
    }
  }

  save(file) {
    fs.writeFileSync(file, png(this.w, this.h, this.dots));
    return file;
  }
}
