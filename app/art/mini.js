// 메뉴 막대(맥)와 작업 표시줄(윈도우)에 놓는 작은 모닥불. 18×18점이 바탕이고, 다른 크기로도 또렷하게 그린다
import { OUTLINE, ink, inks } from './kit.js';

export const MINI = 18;
const EDGE = ink(OUTLINE);
const FLAME = inks('#e5342b', '#ff8a1f', '#ffd440');
const WOOD = inks('#c98b52', '#8a5230', '#f3c988');
const GREY = inks('#c0b5ac', '#978b85', '#e6ded4');
// 잿더미의 줄마다 [왼쪽 끝, 오른쪽 끝, 색]
const HEAP = [
  [7, 11, GREY[2]],
  [5, 13, GREY[0]],
  [3, 15, GREY[0]],
  [2, 16, GREY[1]],
];

/** n×n점의 그림(Uint32Array). L은 불의 세기, mood는 fire, out(꺼짐), ash(재) */
export function mini(L, t, mood, n = MINI) {
  const px = new Uint32Array(n * n);
  if (mood === 'ash') shape(px, n, heap(n));
  else {
    if (mood !== 'out') shape(px, n, blaze(Math.min(1, L), L < 0.02 ? 2 : 3, t, n));
    for (const side of [-1, 1]) shape(px, n, log(side, mood === 'out' ? GREY : WOOD, n)); // 엇갈린 장작 두 개
  }
  return px;
}

/** 덩어리 하나와 둘레의 외곽선 */
function shape(px, n, cells) {
  const has = new Set(cells.map(([x, y]) => y * n + x));
  for (const [x, y] of cells) {
    for (const [i, j] of [
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
      [x, y + 1],
    ]) {
      if (!has.has(j * n + i)) px[j * n + i] = EDGE;
    }
  }
  for (const [x, y, color] of cells) px[y * n + x] = color;
}

function heap(n) {
  const k = n / MINI;
  const rows = Math.round(HEAP.length * k);
  const out = [];
  for (let y = 0; y < rows; y++) {
    const [from, to, color] = HEAP[Math.floor((y * HEAP.length) / rows)];
    for (let x = Math.round(from * k); x < Math.round(to * k); x++) out.push([x, n - 1 - rows + y, color]);
  }
  return out;
}

function blaze(strong, layers, t, n) {
  const k = n / MINI;
  const cells = new Map();
  FLAME.slice(0, layers).forEach((color, layer) => {
    const thin = (1 - layer * 0.28) * k;
    const high = (3 + 9 * strong) * thin;
    for (let y = 0; y < high; y++) {
      const v = y / high;
      const belly = 0.86 + 0.42 * Math.sin(Math.min(1, v * 1.6 + 0.25) * Math.PI);
      const r = (2.4 + 2.6 * strong) * thin * Math.pow(1 - v, 0.8) * belly;
      const lean = Math.sin(v * 3.2 - t * 3) * v * 1.4 + Math.sin(t * 2.1) * v * 0.7;
      const cx = (n - 1) / 2 + lean * k;
      for (let x = Math.round(cx - r); x <= Math.round(cx + r); x++) {
        cells.set(`${x},${y}`, [x, Math.round(n - 5.6 * k - y), color]);
      }
    }
  });
  return [...cells.values()];
}

function log(side, [body, under, cut], n) {
  const thick = Math.round((2 * n) / MINI); // 굵기, 양옆의 빈틈, 밝은 자른 면이 모두 같은 길이다
  const long = n - 2 * thick;
  const out = [];
  for (let i = 0; i < long; i++) {
    const x = side > 0 ? n - 1 - thick - i : thick + i;
    const bottom = n - 2 - Math.round(i * 0.24);
    for (let j = 0; j < thick; j++) out.push([x, bottom - j, i < thick ? cut : j ? body : under]);
  }
  return out;
}
