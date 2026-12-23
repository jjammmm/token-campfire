// 토큰을 아주 많이 쓸 때 불이 변하는 모습: 불사조와 용. 불꽃과 같은 굵은 점, 같은 색, 같은 외곽선으로 그린다.
(root => {
'use strict';
const GW = 58, GH = 68, GN = GW * GH, MX = GW / 2, FLOOR = GH - 4, TAU = Math.PI * 2, RAD = Math.PI / 180;
const R = 1, O = 2, Y = 3, P = 4, D = 5, K = 8; // 빨강, 주황, 노랑, 흰빛, 검붉음, 외곽선
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k, ease = x => { x = clamp(x); return x * x * (3 - 2 * x); }, sin = Math.sin, cos = Math.cos;
const hash = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const cloud = (x, y) => { const X = Math.floor(x), Z = Math.floor(y), u = ease(x - X), v = ease(y - Z); return mix(mix(hash(X, Z), hash(X + 1, Z), u), mix(hash(X, Z + 1), hash(X + 1, Z + 1), u), v); };

// ─────────────────────────── 붓
// 휘어진 띠: 가까운 칸을 칠한다. wide(s)는 반폭, tone(s, d)는 색 번호 (s는 길이 0~1, d는 가로 -1~1)
function band(a, pts, wide, tone, max = 3) {
  const n = pts.length - 1; let x0 = 99, x1 = 0, y0 = 99, y1 = 0; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  x0 = Math.max(1, x0 - max | 0); x1 = Math.min(GW - 2, x1 + max | 0); y0 = Math.max(1, y0 - max | 0); y1 = Math.min(GH - 2, y1 + max | 0);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { let best = 1e9, s = 0, side = 0; for (let i = 0; i < n; i++) { const [ax, ay] = pts[i], dx = pts[i + 1][0] - ax, dy = pts[i + 1][1] - ay, u = clamp(((x + .5 - ax) * dx + (y + .5 - ay) * dy) / (dx * dx + dy * dy || 1)), ex = x + .5 - ax - dx * u, ey = y + .5 - ay - dy * u, e = ex * ex + ey * ey; if (e < best) { best = e; s = (i + u) / n; side = dx * ey - dy * ex; } }
    const w = wide(s), d = Math.sqrt(best); if (d <= w) { const c = tone(s, (side < 0 ? -d : d) / w); if (c) a[y * GW + x] = c; } }
}
const curve = (x0, y0, x1, y1, x2, y2, n = 7) => Array.from({ length: n + 1 }, (_, i) => { const s = i / n, q = 1 - s; return [q * q * x0 + 2 * q * s * x1 + s * s * x2, q * q * y0 + 2 * q * s * y1 + s * s * y2]; });
const leaf = w => s => w * (s < .45 ? .72 + .62 * s : Math.pow(clamp((1 - s) / .55), .7)); // 깃: 가운데가 통통하고 끝이 뾰족하다
const CODE = { K, D, R, O, Y, W: P }, art = s => s.trim().split('\n').map(r => [...r].map(c => CODE[c] ?? 0));
const PHOENIX = art(`
.....KKKKK...
...KKYYYYYKK.
..KYYYYYYYYYK
.KKKKYYYYYYYK
KOOKWKYYYYYOK
KOOOYYYYYYOOK
KOKKOYYYYYOK.
.K..KKYYYYOK.
......KYYYOK.`);
const SKULL = art(`
KK...................
KYK....KK............
KYYK..KYK............
.KYYK.KYYK...........
..KYYKKYYK...........
...KYYYKYYKKK........
....KYYYRRRRRKK...KK.
.KKKKRRRRRROOORKKKOOK
KRRRRRRRKKKKOOOOOOOYOK
.KRRRRRKYWKRROOOOOOKOK
KKRRRRRKYKKRRRROOOOOOK
KRRRRDRRKRRRRRRRRRRRRK
.KRRRDDRRRKKKKKKKKKKK.
..KRRRDDRRKWK.KWK.KWK.`);
const JAW = art(`
.KRRRDDRRKWKKWKKWK..
..KRRRRRRRRRRRRRRRK.
...KKOOOORRRRRRRRK..
.....KKKOOOOOOKKK...
........KKKKKK......`);

class Beast {
  constructor(kind) { this.kind = kind; this.age = 0; const b = () => new Uint8Array(GN); this.back = b(); this.front = b(); this.tmp = b(); this.gone = 0; }
  get done() { return this.gone >= 1; }
  leave() { this.leaving = true; }
  step(dt, fire) { // 몸에서 불길이 일고, 떠날 때는 녹아서 불꽃으로 돌아간다
    this.age += dt; if (this.leaving) this.gone = Math.min(1, this.gone + dt / 1.5); const { back: b, front: f } = this, t = fire.t, rnd = fire.rand;
    for (let i = GW + (rnd() * 5 | 0); i < GN - GW; i += 5) { const c = f[i] || b[i]; if (!c) continue; const x = i % GW, y = i / GW | 0, melt = this.gone && this.lost(x, y, this.gone) && !this.lost(x, y, this.gone - dt * 1.6), n = cloud(x * .4, y * .4 + t * 2.4); if (melt) fire.puff(...fire.at(x, y), 3.4, .8); else if (n > .74) fire.puff(...fire.at(x, y - 1), 2.2, .32); }
    if (rnd() < dt * 22) { const i = rnd() * GN | 0; for (let k = 0; k < 400; k++) { const j = (i + k * 37) % GN; if (f[j] === R) { const [x, y] = fire.at(j % GW, j / GW | 0); fire.sparks.push({ x, y, vx: (rnd() - .5) * 20, vy: -10 - rnd() * 20, life: .7 + rnd() * 1.2, age: 0, w: rnd() * 9 }); break; } } }
    if (this.mouth) { const [x, y] = fire.at(...this.mouth); fire.puff(x, y, 3.6, 1.05); fire.blow(x, y, 110, 14, 5); }
  }
  lost(x, y, g) { return cloud(x * .55, y * .55) * .75 + y / GH * .25 < g * 1.08; }
  part(to, draw) { const a = this.tmp; a.fill(0); draw(a); for (let i = GW + 1; i < GN - GW - 1; i++) if (a[i]) to[i] = a[i]; else if (a[i - 1] || a[i + 1] || a[i - GW] || a[i + GW]) to[i] = K; } // 한 덩어리와 그 둘레의 외곽선
  sprite(to, rows, x, y, face = 1) { rows.forEach((r, j) => r.forEach((c, i) => { const X = x + i * face, Z = y + j; if (c && X > 0 && Z > 0 && X < GW - 1 && Z < GH - 1) to[Z * GW + X] = c; })); }
  paint(t) { this.back.fill(0); this.front.fill(0); this[this.kind](Math.floor(t * 12) / 12); for (const a of [this.back, this.front]) for (let y = FLOOR - 8; y < GH; y++) for (let x = 0; x < GW; x++) if (y > FLOOR || this.kind === 'dragon' && Math.abs(x + .5 - MX) < 13) a[y * GW + x] = 0; /* 땅과 장작 밑은 가린다 */ if (this.gone) for (let i = 0; i < GN; i++) if ((this.front[i] || this.back[i]) && this.lost(i % GW, i / GW | 0, this.gone)) this.front[i] = this.back[i] = 0; }
  show(px, buf, ink, on) { for (let i = 0; i < GN; i++) if (buf[i]) { px[i] = ink[buf[i]]; if (on) on[i] = 0; } }

  // ─────────────────────────── 불사조: 정면으로 날개를 펼친다
  phoenix(t) {
    const a = this.front, k = ease(this.age / 1.5), open = ease((this.age - .7) / 1.3), w = t * TAU / 1.7, flap = sin(w), lag1 = sin(w - .55), lag2 = sin(w - 1.15), bob = 1.3 * cos(w - .3), bx = MX, by = mix(54, 38, k) + bob * k;
    // 꼬리: 양옆으로 늘어지다 끝에 불꽃 방울이 달린다
    for (const [dx, len, id] of [[-21, 13, 0], [21, 13.5, 1], [-12, 19, 2], [12.5, 19, 3]]) { const at = u => { const q = u * k, z = sin(q * 4.6 - t * 2.2 + id * 1.3); return [bx + dx * Math.pow(q, .9) + z * 1.6 * q, by + 5 + len * (1.9 * q - .95 * q * q) + sin(q * 4 - t * 1.8 + id) * 1.2 * q]; };
      this.part(a, m => band(m, Array.from({ length: 13 }, (_, i) => at(i / 12)), s => s < .66 ? mix(1.3, .8, s) : 2.7 * Math.pow(sin(Math.PI * clamp((s - .62) / .4)), .75), (s, d) => s < .66 ? (s < .3 ? Y : O) : Math.abs(d) > .62 ? R : Math.abs(d) > .3 || s < .76 ? O : Y)); }
    for (const side of [-1, 1]) this.wing(a, bx + side * 3, by - 5, side, flap, lag1, lag2, open, k, t);
    const hx = Math.round(bx - 7 + sin(t * .9) * .7), hy = Math.round(by - 19 + lag1 * .6);
    for (let i = 0; i < 3; i++) { const u = sin(t * 2.6 + i * 1.1); this.part(a, m => band(m, curve(hx + 6 + i * 1.6, hy + 2 + i, hx + 8 + i * 2.6, hy - 3 + i * 2 + u * .5, hx + 11 + i * 2.6 + u * .6, hy - 5.5 + i * 3.4 + u), leaf(1.5), s => s < .45 ? Y : s < .72 ? O : R)); } // 볏
    this.part(a, m => { // 몸통과 목
      band(m, curve(bx + .4, by - 4, bx + 3.4, by - 9, hx + 8.4, hy + 7), s => mix(3, 1.9, s), (s, d) => d > .5 ? O : Y, 4);
      band(m, curve(bx, by + 8, bx - .4, by + 1, bx + .4, by - 7), s => .6 + 4 * Math.pow(sin(Math.PI * clamp(.04 + s * .82)), .9), (s, d) => Math.abs(d) > .72 && s < .7 ? O : s < .24 ? O : s < .7 && Math.floor(s * 9 + Math.abs(d) * 1.2) & 1 && Math.abs(d) < .62 && Math.abs(d) > .2 ? O : d > .6 ? O : Y, 5);
    }); this.sprite(a, PHOENIX, hx, hy); // 머리
  }
  wing(a, x, y, side, flap, lag1, lag2, open, k, t) {
    const dir = (deg, len) => [side * cos(deg * RAD) * len, -sin(deg * RAD) * len], fold = 1 - open, a1 = mix(28 + 18 * flap, 78, fold), a2 = mix(42 + 24 * lag1, 96, fold), a3 = mix(15 + 30 * lag2, 88, fold), z = .35 + .65 * k;
    const [ex, ey] = dir(a1, 5.2 * z), [wx, wy] = dir(a2, 5.6 * z), [tx, ty] = dir(a3, 3.4 * z), E = [x + ex, y + ey], W = [E[0] + wx, E[1] + wy], T = [W[0] + tx, W[1] + ty];
    const plume = (m, px, py, deg, len, w, cut, id) => { const [dx, dy] = dir(deg, len * z), l = 1 + .08 * sin(t * 3.4 + id * 1.9), sag = (1.6 - 2.8 * lag2) * len / 14; band(m, curve(px, py, px + dx * .5, py + dy * .5 - sag * .3, px + dx * l, py + dy * l + sag, 5), leaf(w), (s, d) => s > cut[1] ? R : d * side > .42 && s > cut[0] * .8 ? (s > cut[0] ? R : O) : s > cut[0] ? O : Y); };
    this.part(a, m => { // 큰 깃: 안쪽부터 바깥으로
      for (let i = 0; i < 4; i++) { const u = i / 3; plume(m, mix(x, E[0], u), mix(y, E[1], u) + .5, mix(-84, -54, u) + 10 * lag1, mix(6.5, 9, u), 1.7, [.3, .66], i); }
      for (let i = 0; i < 4; i++) { const u = i / 3; plume(m, mix(E[0], W[0], u), mix(E[1], W[1], u), mix(-48, -18, u) + 14 * lag2 * u, mix(9.5, 11.5, u), 1.75, [.34, .68], i + 7); }
      for (let i = 0; i < 5; i++) { const u = i / 4; plume(m, mix(W[0], T[0], u), mix(W[1], T[1], u), mix(-4, 72, u) + (a3 - 24) * .8, mix(12.5, 11, u) + 1.6 * sin(u * Math.PI), 1.7, [.38, .7], i + 14); }
    });
    this.part(a, m => { for (let i = 0; i < 5; i++) { const u = i / 4, p = u < .5 ? [mix(x, E[0], u * 2), mix(y, E[1], u * 2)] : [mix(E[0], W[0], u * 2 - 1), mix(E[1], W[1], u * 2 - 1)]; plume(m, p[0], p[1], mix(-70, 20, u) + (a2 - 52) * .5, mix(4, 6, u), 1.6, [.62, 2], i + 22); } band(m, [[x, y], E, W, T], s => mix(1.6, 1, s), () => Y); }); // 덮깃과 팔
  }
  // ─────────────────────────── 용: 머리가 앞장서 불을 감고 오른 뒤, 위에서 좌우로 일렁이며 불을 뿜는다
  dragon(t) {
    const rise = ease(this.age / 3), turn = TAU * 1.42, spin = 2.85 + .6 * sin(t * .7), roar = clamp(sin(t * .8 - 1.2) * 3 - 1.7) * (rise > .98 ? 1 : 0), jx = MX - 5 + sin(t * .9) * 1.3, jy = FLOOR - 33.5 + sin(t * 1.3) * .7;
    const path = s => { const th = turn * s - spin, A = 5 + 12 * Math.pow(sin(Math.PI * clamp(s * .84 + .1)), .8), neck = ease((s - .76) / .24), z = sin(th); return [mix(MX - cos(th) * A, jx, neck), mix(mix(FLOOR - 7, FLOOR - 36, s) + z * A * .22, jy, neck), z]; };
    const n = 90, last = Math.max(6, Math.round(n * rise)), pts = Array.from({ length: last + 1 }, (_, i) => { const q = path(i / n), pull = .5 * ease(1 - (last - i) / 20) * clamp((1 - rise) * 5); q[0] = mix(q[0], MX, pull); return q; }), runs = []; let from = 0; // 불 앞과 뒤로 나뉜 토막
    for (let i = 1; i <= last; i++) if ((pts[i][2] >= 0) !== (pts[from][2] >= 0) || i === last) { runs.push([from, i, pts[from][2] >= 0]); from = i; }
    for (const pass of [false, true]) for (const [p, q, ahead] of runs) { if (ahead !== pass || q - p < 1) continue; const a = ahead ? this.front : this.back, seg = pts.slice(Math.max(0, p - 1), Math.min(last, q + 1) + 1), s0 = p / n, s1 = q / n, wide = s => { const v = mix(s0, s1, s); return mix(.8, 3, ease(v * 2)) - ease((v - .84) * 6) * .5; };
      this.part(a, m => { for (let i = p + (4 - p % 4) % 4; i < q; i += 4) { if (i < 8 || i + 2 > last) continue; const [x, y] = pts[i], [x2, y2] = pts[i + 2], dx = x2 - x, dy = y2 - y, l = Math.hypot(dx, dy) || 1; let nx = dy / l, ny = -dx / l; if (ny > 0) { nx = -nx; ny = -ny; } const w = wide((i / n - s0) / (s1 - s0 || 1)); band(m, [[x + nx * w * .6, y + ny * w * .6], [x + nx * (w + 2.4) - dx * .5, y + ny * (w + 2.4) - dy * .5]], s => 1.5 * (1 - s) + .35, s => ahead ? (s > .55 ? O : Y) : R); } }); // 등지느러미
      this.part(a, m => band(m, seg, wide, (s, d) => { const v = mix(s0, s1, s) * 34, i = clamp(Math.round(s * (seg.length - 1)), 0, seg.length - 2), up = seg[i + 1][0] > seg[i][0] ? d : -d; if (!ahead) return up > .2 ? R : D; return up > .34 ? (v % 1 < .3 ? R : Y) : up < -.55 ? D : cloud(v * .9, up * 1.4 + 5) > .6 ? O : R; }, 4)); // 몸: 배는 마디진 노랑, 등은 빨강
      if (ahead && p === runs[0][0] && q > 8) this.part(a, m => { const [x, y] = pts[p], w = sin(t * 3) * .8; for (const [u, v, l] of [[-1, -.4, 1], [-.7, .5, .8], [-.8, -1, .7]]) band(m, curve(x, y, x + u * 2.6 * l, y + v * 2 * l + w * .5, x + u * 5 * l, y + v * 3.4 * l + w), leaf(1.3), s => s < .4 ? Y : s < .7 ? O : R); }); } // 꼬리 끝 불꽃
    const tip = pts[last], back = pts[last - 3], face = rise > .8 || tip[0] >= back[0] ? 1 : -1; this.head(tip[2] < 0 && rise < .8 ? this.back : this.front, Math.round(tip[0]), Math.round(tip[1]), roar, t, face);
  }
  head(a, x, y, roar, t, face) { // 용머리. face는 보는 쪽(1 오른쪽), 턱은 roar만큼 벌어진다
    const X = v => x + v * face; for (let i = 0; i < 6; i++) { const w = sin(t * 2.8 + i * .9), v = -5 + i * 2.5; this.part(a, m => band(m, curve(X(1), y + v * .7, X(-4 - (i % 2) * 1.5), y + v * .9 - 1.5 + w * .4, X(-8 - (i % 3) * 1.4), y + v * 1.25 - 1 + w), leaf(1.7), s => s < .4 ? Y : s < .72 ? O : R)); } // 갈기
    const open = Math.round(roar * 4), sy = y - 10 - Math.round(roar * 1.4), L = -5; if (open) for (let j = 0; j <= open; j++) for (let i = 9; i < 19; i++) a[(sy + 13 + j) * GW + X(L + i)] = i < 11 ? R : D; // 입속
    if (roar > .5) this.breath(a, X(14), sy + 13 + open / 2, face, clamp((roar - .5) * 2.4), t); this.mouth = roar > .5 ? [X(L + 25), sy + 12] : null;
    this.sprite(a, JAW, X(L + 1 - (open > 2 ? 1 : 0)), sy + 12 + open, face); this.sprite(a, SKULL, X(L), sy, face);
    for (const [u, v, up, o] of [[20, 8, -1, 0], [19, 11, 1, 1.7]]) { if (open && up > 0) continue; for (let i = 0; i <= 26; i++) { const q = i / 26, wx = Math.floor(X(L + u + 7 * sin(q * 2.5)) + .5), wy = Math.floor(sy + v + up * 7 * q * q + sin(q * 5 - t * 2.4 + o) * 1.1 * q + .5); if (wx > 0 && wx < GW - 1 && wy > 0 && wy < GH && !a[wy * GW + wx]) a[wy * GW + wx] = R; } } // 긴 수염
  }
  breath(a, x, y, face, k, t) { // 내뿜는 불길: 끝이 갈라져 흔들리는 세 겹
    const len = 17 * k; this.part(a, m => { for (const [dy, l, w] of [[-3.4, .82, 1.5], [3, .74, 1.5], [0, 1, 2.7]]) { const z = sin(t * 9 + dy) * 1.1; band(m, curve(x, y, x + face * len * l * .55, y + dy * .4 - .5, x + face * len * l, y + dy + z - 2 * k), s => s < .6 ? .7 + s * w * 1.5 : (.7 + .6 * w * 1.5) * Math.pow(clamp((1 - s) / .4), .75), (s, d) => Math.abs(d) > .66 || s > .82 ? R : Math.abs(d) > .34 || s > .62 ? O : Y, 5); } });
  }
}
Object.assign(root, { Beast }); if (typeof module === 'object') module.exports = { Beast };
})(typeof globalThis === 'object' ? globalThis : self);
