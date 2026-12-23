// 소개 글의 그림: 작업 화면 위에 불만 떠 있는 모습. 창과 바탕은 이 그림을 위해 그린 것이다.
// 점 하나가 화면의 1픽셀이고, 모닥불은 점 하나를 3픽셀로 키운다
import { bubble, widthOf } from '../app/art/bubble.js';
import { FLOOR, GW, rgb } from '../app/art/kit.js';
import { MINI, mini } from '../app/art/mini.js';

const SKY = ['#a8c3bb', '#b5cdc2', '#c3d6c8', '#d3dfcf'].map(rgb);
const HILLS = [
  { color: rgb('#93b3a4'), top: 330, high: 22, wide: 90, shift: 40 },
  { color: rgb('#7b9f90'), top: 382, high: 16, wide: 62, shift: 210 },
];
const BAR = rgb('#eef2ea');
const BAR_TEXT = rgb('#5e6f68');
const WINDOW = { x: 44, y: 56, w: 520 };
const CODE_COLORS = ['#e3a56c', '#8fb7ad', '#e6ddc6', '#6d8a86', '#c98b52'].map(rgb);
// 창 안의 글줄: [들여쓰기, [길이, 색] …]
const CODE = [
  [0, [60, 0], [90, 2]],
  [1, [44, 1], [120, 2], [36, 3]],
  [1, [80, 4], [150, 2]],
  [2, [30, 1], [96, 0], [64, 2]],
  [2, [140, 3]],
  [1, [52, 0], [70, 2], [40, 1]],
  [0, [24, 3]],
  [0],
  [0, [72, 0], [110, 1]],
  [1, [130, 2], [48, 4]],
  [1, [36, 1], [84, 2], [90, 3]],
  [2, [62, 0], [54, 2]],
  [2, [110, 1], [30, 2]],
  [1, [46, 4], [120, 2]],
  [0, [24, 3]],
  [0],
  [0, [88, 0], [60, 2]],
  [1, [58, 1], [100, 2]],
];

export class Desk {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.px = this.base = Buffer.alloc(w * h * 4, 255);
    this.paintWallpaper();
    this.paintBar();
    this.paintWindow();
  }

  box(x, y, w, h, color, alpha = 1) {
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) {
      for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) {
        const o = (j * this.w + i) * 4;
        for (let c = 0; c < 3; c++)
          this.px[o + c] = Math.round(color[c] * alpha + this.px[o + c] * (1 - alpha));
      }
    }
  }

  paintWallpaper() {
    const { w, h } = this;
    SKY.forEach((color, i) => this.box(0, i * 92, w, h, color));
    for (const { color, top, high, wide, shift } of HILLS) {
      for (let x = 0; x < w; x += 4) {
        const a = (x + shift) / wide;
        const y = Math.round((top - high * (Math.sin(a) + 0.4 * Math.sin(a * 2.3))) / 4) * 4;
        this.box(x, y, 4, h - y, color);
      }
    }
  }

  paintBar() {
    this.box(0, 0, this.w, 24, BAR);
    this.box(14, 8, 10, 8, BAR_TEXT);
    for (const [x, w] of [
      [36, 34],
      [82, 22],
      [116, 28],
      [156, 22],
    ]) {
      this.box(x, 10, w, 4, rgb('#aab8b0'));
    }
  }

  paintWindow() {
    const { x, y, w } = WINDOW;
    this.box(x + 6, y + 8, w, this.h, rgb('#6d9082')); // 그림자
    this.box(x, y, w, this.h, rgb('#1b2226'));
    this.box(x, y, w, 28, rgb('#2a3338'));
    ['#e5695a', '#e9b44c', '#6fae7a'].forEach((color, i) =>
      this.box(x + 12 + i * 18, y + 10, 8, 8, rgb(color)),
    );
    for (const corner of [x, x + w - 4]) this.box(corner, y, 4, 4, SKY[0]);
    CODE.forEach(([deep, ...words], i) => {
      const top = y + 48 + i * 20;
      let left = x + 44 + deep * 24;
      this.box(x + 16, top, 8, 6, rgb('#3d494e')); // 줄 번호
      for (const [length, color] of words) {
        this.box(left, top, length, 6, CODE_COLORS[color]);
        left += length + 12;
      }
    });
  }

  /** 불 하나를 올려놓고 그린다. 그림의 점들(RGBA)을 돌려준다 */
  paint([fire]) {
    this.px = Buffer.from(this.base);
    const { data } = fire.img;
    const left = 480;
    const top = this.h - 24 - (FLOOR + 1) * 3;
    for (let i = 0; i < fire.all.length; i++) {
      const [r, g, b, a] = data.subarray(i * 4, i * 4 + 4);
      if (a) this.box(left + (i % GW) * 3, top + Math.floor(i / GW) * 3, 3, 3, [r, g, b], a / 255);
    }
    this.writeRate(fire);
    return this.px;
  }

  writeRate(fire) {
    // 메뉴 막대의 작은 불꽃과 숫자. 숫자는 말풍선과 같은 글꼴이다
    const long = widthOf(fire.say);
    const end = this.w - 18 - long * 2;
    const text = new Uint32Array(64 * 20);
    bubble(text, 64, 20, fire.say, 32, 15, 1, 0);
    const x0 = 32 - ((long + 8) >> 1) + 4;
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < long; x++) {
        const red = text[(4 + y) * 64 + x0 + x] & 255;
        if (red === 0xff || red === 0xf3) continue; // 말풍선의 바탕
        this.box(end + x * 2, 7 + y * 2, 2, 2, red === 0x2b ? rgb('#2b0f14') : BAR_TEXT);
      }
    }
    mini(fire.L, fire.t, fire.mood).forEach((v, i) => {
      if (v)
        this.box(end - 24 + (i % MINI), 3 + Math.floor(i / MINI), 1, 1, [
          v & 255,
          (v >> 8) & 255,
          (v >> 16) & 255,
        ]);
    });
  }
}
