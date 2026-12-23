// 픽셀 말풍선과 숫자 글꼴. 불과 같은 굵은 점, 같은 외곽선으로 그린다.
import { OUTLINE, clamp, ink } from './kit.js';

const OUT = ink(OUTLINE);
const PAPER = ink('#fff6e2');
const SHADE = ink('#f3d6a4');
const TEXT = ink('#2b0f14'); // 숫자, 단위, 빗금. 숫자가 가장 눈에 띄고 s는 옅게, 빗금은 더 옅게
const SOFT = ink('#c05a2b');
const PALE = ink('#e3a56c');

const FONT = {
  0: '###|#.#|#.#|#.#|###',
  1: '##.|.#.|.#.|.#.|###',
  2: '###|..#|###|#..|###',
  3: '###|..#|.##|..#|###',
  4: '#.#|#.#|###|..#|..#',
  5: '###|#..|###|..#|###',
  6: '###|#..|###|#.#|###',
  7: '###|..#|..#|.#.|.#.',
  8: '###|#.#|###|#.#|###',
  9: '###|#.#|###|..#|###',
  '.': '.|.|.|.|#',
  '/': '..#|..#|.#.|#..|#..',
  ' ': '.|.|.|.|.',
  s: '....|.###|##..|..##|###.', // 숫자보다 한 점 낮다
  k: '#..|#.#|##.|##.|#.#',
  M: '#...#|##.##|#.#.#|#...#|#...#',
  B: '##.|#.#|##.|#.#|##.',
  T: '###|.#.|.#.|.#.|.#.',
  h: '#..|#..|###|#.#|#.#',
  m: '.....|.....|#####|#.#.#|#.#.#',
  d: '..#|..#|###|#.#|###',
  z: '....|####|..#.|.#..|####',
  '?': '###|..#|.##|...|.#.',
  '⌛': '#####|.#.#.|..#..|.###.|#####',
};
const GLYPH = Object.fromEntries(Object.entries(FONT).map(([c, rows]) => [c, rows.split('|')]));

/** 글자를 적었을 때의 너비 (점) */
export const widthOf = text => [...text].reduce((n, c) => n + (GLYPH[c]?.[0].length ?? 0) + 1, -1);

/**
 * 말풍선 하나를 W×H 그림에 그린다. (x, y)는 꼬리 끝, grow는 0(없음)~1(다 펼침)이다.
 * under이면 꼬리가 위로 나고 말풍선은 그 아래에 놓인다.
 */
export function bubble(px, W, H, text, x, y, grow, t, under) {
  if (grow <= 0) return;
  const { w, h, tail, full } = sizeOf(text, grow);
  const x0 = clamp(Math.round(x) - (w >> 1), 0, Math.max(0, W - w));
  const y0 = under ? Math.min(H - h, Math.round(y) + tail) : Math.max(0, Math.round(y) - h - tail);
  const tx = clamp(Math.round(x) - x0 - 1, 2, Math.max(2, w - 5)); // 꼬리가 나는 자리

  const dot = (i, j, color) => {
    const X = i + x0;
    const Y = j + y0;
    if (X >= 0 && Y >= 0 && X < W && Y < H) px[Y * W + X] = color;
  };
  const inside = (i, j) => {
    if (i < 0 || i >= w) return false;
    if (j >= 0 && j < h) return !((j === 0 || j === h - 1) && (i === 0 || i === w - 1));
    const k = under ? -1 - j : j - h; // 꼬리가 몸통에서 멀어진 정도
    return k >= 0 && k < tail && i >= tx && i < tx + tail - k;
  };
  const edge = (i, j) => !inside(i - 1, j) || !inside(i + 1, j) || !inside(i, j - 1) || !inside(i, j + 1);
  const shaded = (i, j) => full && j === h - 2 && (under || !(i > tx && i < tx + tail - 1));

  for (let j = -tail; j < h + tail; j++) {
    for (let i = 0; i < w; i++) {
      if (inside(i, j)) dot(i, j, edge(i, j) ? OUT : shaded(i, j) ? SHADE : PAPER);
    }
  }
  if (full) write(dot, text, t);
}

function sizeOf(text, grow) {
  // 작게 돋았다가 다 펼쳐진 다음에 글자가 나온다
  if (grow > 0.7) return { w: widthOf(text) + 8, h: 10, tail: 3, full: true };
  return grow > 0.35 ? { w: 11, h: 7, tail: 2 } : { w: 6, h: 5, tail: 2 };
}

function write(dot, text, t) {
  let x = 4;
  let unit = false; // 빗금 뒤는 단위
  for (const c of text) {
    const glyph = GLYPH[c];
    if (!glyph) continue;
    if (c === '/') unit = true;
    const color = c === '/' ? PALE : unit || c === 'z' || c === '⌛' ? SOFT : TEXT;
    const lift = c === 'z' ? Math.round(Math.sin(t * 2.2 - x * 0.4) * 0.8) : 0;
    for (const [j, row] of glyph.entries()) {
      for (let i = 0; i < row.length; i++) if (row[i] === '#') dot(x + i, 2 + j + lift, color);
    }
    x += glyph[0].length + 1;
  }
}
