// 메뉴 막대에 놓는 18×18 모닥불
import { OUTLINE } from './kit.js';

const SIZE = 18;
const FLAME = ['#e5342b', '#ff8a1f', '#ffd440'];
const WOOD = ['#c98b52', '#8a5230', '#f3c988'];
const GREY = ['#c0b5ac', '#978b85', '#e6ded4'];

/** g에 그린다. L은 불의 세기, mood는 fire, out(꺼짐), ash(재) */
export function mini(g, L, t, mood) {
  const dots = new Map();
  if (mood === 'ash') shape(dots, heap());
  else {
    if (mood !== 'out') shape(dots, blaze(Math.min(1, L), L < 0.02 ? 2 : 3, t));
    for (const side of [-1, 1]) shape(dots, log(side, mood === 'out' ? GREY : WOOD)); // 엇갈린 장작 두 개
  }
  g.clearRect(0, 0, SIZE, SIZE);
  for (const [i, color] of dots) {
    g.fillStyle = color;
    g.fillRect(i % SIZE, (i / SIZE) | 0, 1, 1);
  }
}

function shape(dots, cells) {
  // 덩어리 하나와 둘레의 외곽선
  const dot = (x, y, color) => {
    if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) dots.set(y * SIZE + x, color);
  };
  const has = new Set(cells.map(([x, y]) => y * SIZE + x));
  for (const [x, y] of cells) {
    for (const [i, j] of [
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
      [x, y + 1],
    ]) {
      if (!has.has(j * SIZE + i)) dot(i, j, OUTLINE);
    }
  }
  for (const [x, y, color] of cells) dot(x, y, color);
}

function heap() {
  const rows = [
    [13, 7, 10, 2],
    [14, 5, 12, 0],
    [15, 3, 14, 0],
    [16, 2, 15, 1],
  ];
  const out = [];
  for (const [y, from, to, c] of rows) for (let x = from; x <= to; x++) out.push([x, y, GREY[c]]);
  return out;
}

function blaze(k, layers, t) {
  const cells = new Map();
  FLAME.slice(0, layers).forEach((color, layer) => {
    const thin = 1 - layer * 0.28;
    const high = (3 + 9 * k) * thin;
    for (let y = 0; y < high; y++) {
      const v = y / high;
      const belly = 0.86 + 0.42 * Math.sin(Math.min(1, v * 1.6 + 0.25) * Math.PI);
      const r = (2.4 + 2.6 * k) * thin * Math.pow(1 - v, 0.8) * belly;
      const cx = 8.5 + Math.sin(v * 3.2 - t * 3) * v * 1.4 + Math.sin(t * 2.1) * v * 0.7;
      for (let x = Math.round(cx - r); x <= Math.round(cx + r); x++) {
        cells.set(`${x},${y}`, [x, Math.round(12.4 - y), color]);
      }
    }
  });
  return [...cells.values()];
}

function log(side, [body, under, cut]) {
  const out = [];
  for (let i = 0; i < 14; i++) {
    const x = side > 0 ? 15 - i : 2 + i;
    const y = 15 - Math.round(i * 0.24);
    out.push([x, y, i < 2 ? cut : body], [x, y + 1, i < 2 ? cut : under]);
  }
  return out;
}
