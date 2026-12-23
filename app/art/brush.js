// 불사조와 용을 그리는 붓. 화면의 색 대신 색 번호를 칠하고, 덩어리마다 외곽선을 두른다.
import { GH, GN, GW, OUTLINE, clamp, inks } from './kit.js';

// 색 번호: 빨강, 주황, 노랑, 흰빛, 검붉음, 외곽선
export const R = 1;
export const O = 2;
export const Y = 3;
export const W = 4;
export const D = 5;
export const K = 6;
export const SKIN = [0, ...inks('#e5342b', '#ff8a1f', '#ffd440', '#fff6d6', '#9c1c1e', OUTLINE)];

const CODE = { R, O, Y, W, D, K };
const scrap = new Uint8Array(GN); // 덩어리 하나를 먼저 칠해 보는 자리

/** 글자로 그린 그림을 색 번호로 바꾼다. 점(.)은 빈자리 */
export const art = text =>
  text
    .trim()
    .split('\n')
    .map(row => [...row].map(c => CODE[c] ?? 0));

/** 두 점 사이를 가운데 점 쪽으로 휘어 잇는 선 */
export const curve = (x0, y0, x1, y1, x2, y2, n = 7) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const s = i / n;
    const q = 1 - s;
    return [q * q * x0 + 2 * q * s * x1 + s * s * x2, q * q * y0 + 2 * q * s * y1 + s * s * y2];
  });

/** 깃 모양의 폭: 가운데가 통통하고 끝이 뾰족하다 */
export const leaf = width => s => width * (s < 0.45 ? 0.72 + 0.62 * s : Math.pow(clamp((1 - s) / 0.55), 0.7));

/** draw가 칠한 덩어리 하나를 외곽선과 함께 to에 옮긴다 */
export function part(to, draw) {
  scrap.fill(0);
  draw(scrap);
  for (let i = GW + 1; i < GN - GW - 1; i++) {
    if (scrap[i]) to[i] = scrap[i];
    else if (scrap[i - 1] || scrap[i + 1] || scrap[i - GW] || scrap[i + GW]) to[i] = K;
  }
}

/** 휘어진 띠를 칠한다. wide(s)는 반폭, tone(s, d)는 색 번호 (s는 길이 0~1, d는 가로 -1~1), reach는 가장 넓은 반폭 */
export function band(a, line, wide, tone, reach = 3) {
  const xs = line.map(p => p[0]);
  const ys = line.map(p => p[1]);
  const x0 = Math.max(1, (Math.min(99, ...xs) - reach) | 0);
  const x1 = Math.min(GW - 2, (Math.max(0, ...xs) + reach) | 0);
  const y0 = Math.max(1, (Math.min(99, ...ys) - reach) | 0);
  const y1 = Math.min(GH - 2, (Math.max(0, ...ys) + reach) | 0);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const { s, d } = nearest(line, x + 0.5, y + 0.5);
      const w = wide(s);
      if (Math.abs(d) > w) continue;
      const c = tone(s, d / w);
      if (c) a[y * GW + x] = c;
    }
  }
}

function nearest(line, x, y) {
  // 선에서 가장 가까운 곳: 길이의 어디쯤인지(s)와 떨어진 거리(d, 왼쪽이면 음수)
  const n = line.length - 1;
  let best = 1e9;
  let s = 0;
  let side = 0;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = line[i];
    const dx = line[i + 1][0] - ax;
    const dy = line[i + 1][1] - ay;
    const u = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
    const ex = x - ax - dx * u;
    const ey = y - ay - dy * u;
    const e = ex * ex + ey * ey;
    if (e >= best) continue;
    best = e;
    s = (i + u) / n;
    side = dx * ey - dy * ex;
  }
  const d = Math.sqrt(best);
  return { s, d: side < 0 ? -d : d };
}

/** 글자로 그린 그림을 (x, y)에 찍는다. face가 -1이면 뒤집는다 */
export function stamp(to, rows, x, y, face = 1) {
  rows.forEach((row, j) =>
    row.forEach((c, i) => {
      const X = x + i * face;
      const Z = y + j;
      if (c && X > 0 && Z > 0 && X < GW - 1 && Z < GH - 1) to[Z * GW + X] = c;
    }),
  );
}
