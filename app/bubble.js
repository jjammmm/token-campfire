// 픽셀 말풍선과 숫자 글꼴, 메뉴 막대용 작은 불꽃. 불과 같은 굵은 점, 같은 외곽선으로 그린다.
(root => {
'use strict';
const ink = h => (255 << 24 | parseInt(h.slice(5, 7), 16) << 16 | parseInt(h.slice(3, 5), 16) << 8 | parseInt(h.slice(1, 3), 16)) >>> 0;
const OUT = ink('#2b0f14'), PAPER = ink('#fff6e2'), SHADE = ink('#f3d6a4'), TEXT = ink('#2b0f14'), SOFT = ink('#c05a2b'), PALE = ink('#e3a56c'); // 숫자, 단위, 빗금
const GLYPH = Object.fromEntries(Object.entries({
  0: '###|#.#|#.#|#.#|###', 1: '##.|.#.|.#.|.#.|###', 2: '###|..#|###|#..|###', 3: '###|..#|.##|..#|###', 4: '#.#|#.#|###|..#|..#', 5: '###|#..|###|..#|###', 6: '###|#..|###|#.#|###', 7: '###|..#|..#|.#.|.#.',
  8: '###|#.#|###|#.#|###', 9: '###|#.#|###|..#|###', '.': '.|.|.|.|#', '/': '..#|..#|.#.|#..|#..', ' ': '.|.|.|.|.', s: '....|.###|##..|..##|###.', k: '#..|#.#|##.|##.|#.#', M: '#...#|##.##|#.#.#|#...#|#...#', B: '##.|#.#|##.|#.#|##.', T: '###|.#.|.#.|.#.|.#.',
  h: '#..|#..|###|#.#|#.#', m: '.....|.....|#####|#.#.#|#.#.#', d: '..#|..#|###|#.#|###', z: '....|####|..#.|.#..|####', '?': '###|..#|.##|...|.#.', '⌛': '#####|.#.#.|..#..|.###.|#####',
}).map(([k, v]) => [k, v.split('|')]));
const widthOf = s => [...s].reduce((n, c) => n + (GLYPH[c]?.[0].length ?? 0) + 1, -1);

// 말풍선 하나. (x, y)는 꼬리 끝, grow는 0(없음)~1(다 펼침). under이면 꼬리가 위로 나고 말풍선은 그 아래에 놓인다
function bubble(px, W, H, text, x, y, grow, t, under) {
  if (grow <= 0) return; const full = grow > .7, w = full ? widthOf(text) + 8 : grow > .35 ? 11 : 6, h = full ? 10 : grow > .35 ? 7 : 5, tail = full ? 3 : 2;
  const x0 = Math.max(0, Math.min(W - w, Math.round(x) - (w >> 1))), y0 = under ? Math.min(H - h, Math.round(y) + tail) : Math.max(0, Math.round(y) - h - tail), tx = Math.max(2, Math.min(w - 5, Math.round(x) - x0 - 1));
  const dot = (i, j, c) => { i += x0; j += y0; if (i >= 0 && j >= 0 && i < W && j < H) px[j * W + i] = c; };
  const inside = (i, j) => { if (i < 0 || i >= w) return false; if (j >= 0 && j < h) return !((j === 0 || j === h - 1) && (i === 0 || i === w - 1)); const k = under ? -1 - j : j - h; return k >= 0 && k < tail && i >= tx && i < tx + tail - k; }; // k는 꼬리가 몸통에서 멀어진 정도
  for (let j = -tail; j < h + tail; j++) for (let i = 0; i < w; i++) if (inside(i, j)) dot(i, j, !inside(i - 1, j) || !inside(i + 1, j) || !inside(i, j - 1) || !inside(i, j + 1) ? OUT : full && j === h - 2 && (under || !(i > tx && i < tx + tail - 1)) ? SHADE : PAPER);
  if (!full) return; let cx = 4, soft = false; // 숫자가 가장 눈에 띄고, s는 한 점 낮고 옅게, 빗금은 더 옅게
  for (const c of text) { const g = GLYPH[c]; if (!g) continue; if (c === '/') soft = true; const lift = c === 'z' ? Math.round(Math.sin(t * 2.2 - cx * .4) * .8) : 0, col = c === '/' ? PALE : soft || c === 'z' || c === '⌛' ? SOFT : TEXT; g.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') dot(cx + i, 2 + j + lift, col); }); cx += g[0].length + 1; }
}

// 메뉴 막대용 18×18 모닥불. 불 세기 L, 상태 mood
const FLAME = ['#e5342b', '#ff8a1f', '#ffd440'], WOOD = ['#c98b52', '#8a5230', '#f3c988'], GREY = ['#c0b5ac', '#978b85', '#e6ded4'], EDGE = '#2b0f14';
function mini(g, L, t, mood) {
  g.clearRect(0, 0, 18, 18); const m = new Map(), dot = (x, y, c) => { if (x >= 0 && y >= 0 && x < 18 && y < 18) m.set(y * 18 + x, c); };
  const shape = cells => { const has = new Set(cells.map(([x, y]) => y * 18 + x)); for (const [x, y] of cells) for (const [i, j] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (!has.has(j * 18 + i)) dot(i, j, EDGE); for (const [x, y, c] of cells) dot(x, y, c); }; // 면 하나와 둘레의 외곽선
  const show = () => { for (const [i, c] of m) { g.fillStyle = c; g.fillRect(i % 18, i / 18 | 0, 1, 1); } }, C = mood === 'out' ? GREY : WOOD;
  if (mood === 'ash') { const a = []; for (const [y, l, r, c] of [[13, 7, 10, 2], [14, 5, 12, 0], [15, 3, 14, 0], [16, 2, 15, 1]]) for (let x = l; x <= r; x++) a.push([x, y, GREY[c]]); shape(a); show(); return; }
  if (mood !== 'out') { const h = 3 + 9 * Math.min(1, L), w = 2.4 + 2.6 * Math.min(1, L), a = new Map(); FLAME.forEach((c, b) => { const H = h * (1 - b * .28); if (L < .02 && b > 1) return; for (let y = 0; y < H; y++) { const v = y / H, r = w * (1 - b * .28) * Math.pow(1 - v, .8) * (.86 + .42 * Math.sin(Math.min(1, v * 1.6 + .25) * Math.PI)), cx = 8.5 + Math.sin(v * 3.2 - t * 3) * v * 1.4 + Math.sin(t * 2.1) * v * .7; for (let x = Math.round(cx - r); x <= Math.round(cx + r); x++) a.set(x + ',' + y, [x, Math.round(12.4 - y), c]); } }); shape([...a.values()]); }
  for (const d of [-1, 1]) { const a = []; for (let i = 0; i < 14; i++) { const x = d > 0 ? 15 - i : 2 + i, y = 15 - Math.round(i * .24), end = i < 2; a.push([x, y, end ? C[2] : C[0]], [x, y + 1, end ? C[2] : C[1]]); } shape(a); } // 엇갈린 장작 두 개
  show();
}
const api = { bubble, mini, widthOf }; Object.assign(root, api); if (typeof module === 'object') module.exports = api;
})(typeof globalThis === 'object' ? globalThis : self);
