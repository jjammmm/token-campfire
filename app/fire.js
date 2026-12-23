// 토큰 불멍의 그림: 굵은 점, 어두운 외곽선, 납작한 색. 화면과 시험(node)에서 같이 쓴다.
// 불꽃은 144×144칸에서 바람과 온도를 계산한 뒤 굵은 점으로 끊고, 끝을 뾰족하게 깎고, 빨강·주황·노랑 층을 입힌다.
(root => {
'use strict';
const Beast = root.Beast ?? require('./beast.js').Beast, bubble = root.bubble ?? require('./bubble.js').bubble;
const W = 144, H = 144, N = W * H, CX = 72, GY = 126; // 계산하는 칸과 숯 바닥의 가운데
const VW = W >> 1, VH = H >> 1, VN = VW * VH, GJ = 65; // 바람은 두 칸에 하나, GJ는 땅
const C = 2.5, GW = 58, GH = 68, GN = GW * GH, FLOOR = GH - 4, OY = FLOOR - 53.6, MX = GW / 2, D = 1.85, FOOT = 13; // 그림: 점 하나가 세로 C칸, 가로 D칸이라 불이 넉넉하게 퍼져 보인다. 위의 열 줄은 말풍선 자리, FLOOR는 땅. 말풍선을 아래에 두면 그림 밑에 FOOT줄을 더한다
const gx = x => (x - CX) / D + MX, gy = y => y / C + OY, sx = x => (x - MX) * D + CX, sy = y => (y - OY) * C; // 계산 칸 ↔ 그림 점
// 불의 성질: 뜨는 힘, 일렁임, 소용돌이, 모이는 정도, 부푸는 정도, 저항 둘, 불꽃 수명 둘, 식는 정도 둘, 무늬가 오르는 속도, 앞불꽃이 빨리 식는 정도, 위로 갈수록 뾰족해지는 정도, 여러 혀로 갈라지는 정도
const P = { lift: 235, turb: 190, swirl: 7.5, squeeze: .3, grow: 4, drag: 1.5, quad: .006, life0: .49, life1: 1.17, base: .3, cut: 1.5, rise: 52, thin: 1.6, tip: .5, split: 14 };
const HEAT = [0, .13, .4, .7]; // 온도가 이 값을 넘으면 빨강, 주황, 노랑

// ─────────────────────────── 색과 노이즈
const ink = (h, a = 255) => (a << 24 | parseInt(h.slice(5, 7), 16) << 16 | parseInt(h.slice(3, 5), 16) << 8 | parseInt(h.slice(1, 3), 16)) >>> 0, inks = (...a) => a.map(h => ink(h));
const OUT = ink('#2b0f14'), FLAME = [0, ...inks('#e5342b', '#ff8a1f', '#ffd440')], EMBER = inks('#3a1a18', '#8a1f1c', '#d63a22', '#ff8a1f', '#ffd440');
const BARK = inks('#4d2b21', '#77462c', '#a4683b', '#c98b52'), LIT = inks('#66301f', '#9a4f27', '#d07a33', '#f7ad54'), CUT = inks('#b0713f', '#f3c988', '#d99c5e');
const SKIN = [0, ...inks('#e5342b', '#ff8a1f', '#ffd440', '#fff6d6', '#9c1c1e', '#9c1c1e', '#9c1c1e', '#2b0f14')]; // 불사조와 용
const CHAR = inks('#3c211d', '#532f28', '#6b4236'), ASH = inks('#70635f', '#978b85', '#c0b5ac', '#e6ded4');
const hash = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const noise = (x, y) => { const X = Math.floor(x), Y = Math.floor(y); let u = x - X, v = y - Y; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return (hash(X, Y) * (1 - u) + hash(X + 1, Y) * u) * (1 - v) + (hash(X, Y + 1) * (1 - u) + hash(X + 1, Y + 1) * u) * v; };
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k, ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
// 이어 붙여도 틈이 없는 128×128 노이즈. 불꽃이 식는 속도를 자리마다 다르게 한다
const TEX = (() => { const t = new Float32Array(128 * 128); let lo = 9, hi = -9;
  for (const [cells, amp] of [[8, .5], [16, .32], [32, .18]]) for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const fx = x * cells / 128, fy = y * cells / 128, X = fx | 0, Y = fy | 0, u = ease(fx - X), v = ease(fy - Y), h = (i, j) => hash((X + i) % cells + cells * 31, (Y + j) % cells + cells * 57);
    t[y * 128 + x] += amp * mix(mix(h(0, 0), h(1, 0), u), mix(h(0, 1), h(1, 1), u), v); }
  for (const v of t) { lo = Math.min(lo, v); hi = Math.max(hi, v); } return t.map(v => (v - lo) / (hi - lo)); })();
const tex = (x, y) => TEX[(y & 127) << 7 | x & 127];

// ─────────────────────────── 장작 다섯 개: 바깥 끝은 땅에, 안쪽 끝은 가운데 위에서 만난다 (자리는 그림 점)
const LOGS = [ // 바깥 끝 x·y, 안쪽 끝 x·y(땅에서 잰 높이), 굵기, 앞에 있는지, 무늬 번호, 안쪽 끝도 잘린 면이 보이는지
  { ax: 33, ay: -8, bx: 25.5, by: -22, r: 2.2, front: 0, seed: 11, cap: 1 },
  { ax: 15.5, ay: -5.5, bx: 33.5, by: -15, r: 2.3, front: 0, seed: 23 },
  { ax: 42.9, ay: -5.5, bx: 24.9, by: -15, r: 2.3, front: 0, seed: 37 },
  { ax: 20.4, ay: -.7, bx: 31.4, by: -16.7, r: 2.4, front: 1, seed: 5 },
  { ax: 38, ay: -.7, bx: 27, by: -16.7, r: 2.4, front: 1, seed: 17 },
].map(o => ({ ...o, ay: o.ay + FLOOR, by: o.by + FLOOR }));
const EDGE = 9, FACE = 4; // 장작 점의 종류: 0~3 나무껍질(어두움→밝음), 4~6 잘린 면, 9 외곽선
function makeLogs() {
  return LOGS.map((o, id) => {
    const len = Math.hypot(o.bx - o.ax, o.by - o.ay), ux = (o.bx - o.ax) / len, uy = (o.by - o.ay) / len; let nx = -uy, ny = ux; if (ny > 0) { nx = -nx; ny = -ny; } // 법선은 위쪽을 본다
    const at = (x, y) => { const px = x + .5 - o.ax, py = y + .5 - o.ay, s = px * ux + py * uy, d = px * nx + py * ny, n = d / o.r; if (Math.abs(n) > 1) return null;
      const e = Math.hypot(s / 1.35, n), q = o.cap ? Math.hypot((s - len) / 1.2, n) : 9; if (s < 0 && e > 1 || s > len && q > 1) return null; if (e <= 1 || q <= 1) return { s, n, tone: FACE + (Math.min(e, q) < .42 ? 0 : n < -.35 ? 2 : 1) };
      const row = Math.floor((n + 1) * 1.6), mark = hash(Math.floor((s + row * 1.7) / 2.7), row + o.seed); return { s, n, tone: n > .34 ? (mark > .72 ? 3 : 2) : n > -.42 ? (mark > .7 ? 0 : 1) : 0 }; };
    const dots = []; for (let y = FLOOR - 30; y < GH; y++) for (let x = 8; x < GW - 8; x++) { const c = at(x, y), near = 1 - Math.hypot((x - MX) * .92, y - FLOOR + 13) / 14.4;
      if (c) dots.push({ x, y, near, n: c.n, s: c.s, tone: c.tone, rough: (noise(x * .45 + o.seed, y * .45) - .5) * .42, vein: noise(c.s * .55 + o.seed * 3, c.n * 1.1 + 7) });
      else if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) dots.push({ x, y, near, tone: EDGE }); }
    return { ...o, id, len, ux, uy, nx, ny, dots };
  });
}
// 던져 넣는 장작: 열여섯 방향으로 미리 그려 두고 돌아가는 동안 갈아 끼운다. [가로·세로 밀기, 반지름, 길이]는 어느 방향이든 두께가 고르게 보이는 값
const STICK = [[[0, 0, 1.75, 7], [.5, 0, 1.6, 7], [.5, .5, 1.5, 7], [0, .5, 1.6, 7], [0, 0, 1.75, 7]], [[0, 0, 1.75, 9], [0, 0, 1.65, 9], [0, 0, 1.45, 9], [0, 0, 1.65, 9], [0, 0, 1.75, 9]], [[0, .5, 2.3, 11], [.5, 0, 2.05, 11], [0, .5, 1.85, 11], [0, .5, 2.05, 11], [.5, .5, 2.25, 11]]];
const TURN = [0, Math.atan(.5), Math.PI / 4, Math.atan(2), Math.PI / 2];
function makeSticks() {
  return STICK.map(kinds => Array.from({ length: 16 }, (_, k) => { const half = k % 8, flip = half > 4, [ox, oy, r, len] = kinds[flip ? 8 - half : half], a = TURN[flip ? 8 - half : half], ux = Math.cos(a), uy = Math.sin(a), end = (k < 8) !== flip ? 1 : -1, up = half === 4 ? -1 : 1, out = [];
    const at = (x, y) => { const X = (flip ? -x : x) + ox, Y = y + oy, s = X * ux + Y * uy, n = (X * uy - Y * ux) * up; if (Math.abs(s) > len / 2 || Math.abs(n) > r || Math.abs(s) > len / 2 - .9 && Math.abs(n) > r - .75) return -1;
      if (s * end > len / 2 - 1.6) return FACE + (len > 10 && Math.abs(n) < .8 && s * end < len / 2 - .4 ? 0 : 1); if (s * end < 1.1 - len / 2) return FACE; return n > r * .3 ? (Math.abs(s * end + 1) < 1.3 ? 3 : 2) : n > -r * .35 ? (Math.abs(s * end - .6) < 1 ? 0 : 1) : 0; };
    for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) { const c = at(x, y); if (c >= 0) out.push([x, y, c]); else if (at(x - 1, y) >= 0 || at(x + 1, y) >= 0 || at(x, y - 1) >= 0 || at(x, y + 1) >= 0) out.push([x, y, EDGE]); } return out; }));
}

class Campfire {
  static logs = null;
  static P = P;
  static FLOOR = FLOOR;
  static FOOT = FOOT;
  constructor(canvas, seed = 7) {
    this.canvas = canvas; this.g = canvas.getContext('2d'); this.place(false);
    this.seed = seed; this.rand = () => { let t = this.seed += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const f = n => new Float32Array(n), b = () => new Uint8Array(GN); this.u = f(VN); this.v = f(VN); this.u2 = f(VN); this.v2 = f(VN); this.p = f(VN); this.q = f(VN); this.heat = f(VN); this.curl = f(VN);
    this.back = f(N); this.front = f(N); this.spare = f(N); this.spare2 = f(N); this.raw = b(); this.raw2 = b(); this.look = b(); this.look2 = b(); this.fire = b(); this.deep = b();
    this.t = this.rand() * 50; this.level = 0; this.L = 0; this.kick = 0; this.lean = 0; this.leanV = 0; this.wind = 0; this.sparks = []; this.sticks = []; this.due = 0; this.hot = false; this.box = [W, H, 0, 0]; this.size = 0;
    this.mood = 'fire'; this.warmth = 1; this.glow = 1; this.char = 1; this.ash = 0; this.mound = 0; this.fall = null; this.fume = 1; this.breath = .5; this.lick = 4; // 숯불 밝기, 탄 정도, 무너진 정도, 재, 새 장작, 연기, 숨, 잔불
    this.say = ''; this.talk = false; this.pop = 0; this.peak = this.tip = this.tipY = FLOOR - 24; // 말풍선
    Campfire.logs ??= makeLogs(); Campfire.sites ??= Campfire.makeSites(); Campfire.hearth ??= Campfire.sites.filter(s => !s.bed && s.e > .62); Campfire.throws ??= makeSticks();
  }
  place(low) { // 말풍선을 모닥불 위(그림 안)에 둘지, 아래(그림 밑에 더한 줄)에 둘지. px는 그림, all은 더한 줄까지
    const h = GH + (low ? FOOT : 0), again = !!this.px; this.low = !!low; this.canvas.width = GW; this.canvas.height = h; this.img = this.g.createImageData(GW, h); this.all = new Uint32Array(this.img.data.buffer); this.px = this.all.subarray(0, GN); if (again) this.draw(0); // 옮기는 순간에도 그림이 비지 않게 바로 다시 그린다
  }
  // 불이 나는 자리: 통나무 윗면과 틈, 가운데 숯. e는 가운데에 가까운 정도 (자리는 계산 칸)
  static makeSites() {
    const out = []; let id = 0; const near = (x, y) => clamp(1.08 - Math.hypot((x - CX) * .92, (y - GY + 9) * .8) / 40);
    for (const o of Campfire.logs) { for (let s = 1.8; s < o.len - .4; s += .64) { const r = o.r + .1, x = sx(o.ax + o.ux * s + o.nx * r), y = sy(o.ay + o.uy * s + o.ny * r); out.push({ x, y, e: near(x, y), w: o.front ? .74 : .92, front: o.front, id: id++ }); } id += 9; }
    for (let x = -25; x <= 25; x += 1.6) out.push({ x: CX + x, y: GY - 6 + Math.abs(x) * .14, e: 1.1 - Math.abs(x) / 34, w: 1.06, front: 0, bed: 1, id: id++ });
    return out;
  }
  // ── 유체: 온도가 공기를 밀어 올리고, 그 바람이 온도를 옮긴다
  sim(dt) {
    const { u, v, u2, v2, p, q, heat, curl, back, front } = this, t = this.t;
    const gust = (noise(t * .23, 3) - .5) * 46 + (noise(t * .9, 9) - .5) * 26 + this.lean * 210;
    for (let j = 1; j < VH - 1; j++) for (let i = 1; i < VW - 1; i++) { const k = j * VW + i, a = j * 2 * W + i * 2;
      const h = heat[k] = (back[a] + back[a + 1] + back[a + W] + back[a + W + 1]) * .25 + (front[a] + front[a + 1] + front[a + W] + front[a + W + 1]) * .16;
      if (h > .02) { v[k] -= P.lift * Math.min(1.1, h) * dt; u[k] += ((tex(i * 3 + (t * 9 | 0), j * 3 + (t * 34 | 0)) - .5) * P.turb + gust * clamp((GJ - j) / 34)) * h * dt; } }
    // 소용돌이가 뭉개지지 않게 살린다
    for (let j = 1; j < VH - 1; j++) for (let i = 1; i < VW - 1; i++) { const k = j * VW + i; curl[k] = (v[k + 1] - v[k - 1] - u[k + VW] + u[k - VW]) * .25; }
    for (let j = 2; j < VH - 2; j++) for (let i = 2; i < VW - 2; i++) { const k = j * VW + i, c = curl[k]; if (c > -.4 && c < .4) continue;
      const gx = Math.abs(curl[k + 1]) - Math.abs(curl[k - 1]), gy = Math.abs(curl[k + VW]) - Math.abs(curl[k - VW]), m = P.swirl * dt / (Math.sqrt(gx * gx + gy * gy) + .01); u[k] += gy * m * c; v[k] -= gx * m * c; }
    // 공기가 한곳에 쌓이거나 비지 않게 압력으로 고른다
    for (let i = 0; i < VW; i++) for (let j = GJ; j < VH; j++) v[j * VW + i] = Math.min(0, v[j * VW + i]) * .2;
    for (let j = 1; j < VH - 1; j++) for (let i = 1; i < VW - 1; i++) { const k = j * VW + i; q[k] = (u[k + 1] - u[k - 1] + v[k + VW] - v[k - VW]) * .5 - (heat[k] > .6 ? (heat[k] - .6) * P.grow : 0); p[k] *= .8; }
    for (let n = 0; n < 20; n++) for (let j = 1; j < GJ; j++) { const over = n < 16 ? 1.5 : 1, under = j === GJ - 1 ? 0 : VW, row = j * VW; for (let k = row + 1 + (j + n & 1), end = row + VW - 1; k < end; k += 2) p[k] += ((p[k - 1] + p[k + 1] + p[k - VW] + p[k + under] - q[k]) * .25 - p[k]) * over; } // 체스판처럼 두 색을 번갈아 고르고, 끝에는 살살 골라 가장자리를 매끈하게 한다
    for (let j = 1; j < VH - 1; j++) for (let i = 1; i < VW - 1; i++) { const k = j * VW + i; u[k] -= (p[k + 1] - p[k - 1]) * .5 * P.squeeze; v[k] -= ((j === GJ - 1 ? p[k] : p[k + VW]) - p[k - VW]) * .5 * P.squeeze; }
    // 바람이 바람을 옮긴다
    const c = dt * .5;
    for (let j = 1; j < VH - 1; j++) for (let i = 1; i < VW - 1; i++) { const k = j * VW + i; let x = i - u[k] * c, y = j - v[k] * c; x = x < 0 ? 0 : x > VW - 1.01 ? VW - 1.01 : x; y = y < 0 ? 0 : y > VH - 1.01 ? VH - 1.01 : y;
      const X = x | 0, Y = y | 0, fx = x - X, fy = y - Y, a = Y * VW + X, w0 = (1 - fx) * (1 - fy), w1 = fx * (1 - fy), w2 = (1 - fx) * fy, w3 = fx * fy, drag = 1 / (1 + dt * (P.drag + P.quad * Math.sqrt(u[k] * u[k] + v[k] * v[k])));
      u2[k] = (u[a] * w0 + u[a + 1] * w1 + u[a + VW] * w2 + u[a + VW + 1] * w3) * drag; v2[k] = (v[a] * w0 + v[a + 1] * w1 + v[a + VW] * w2 + v[a + VW + 1] * w3) * drag; }
    this.u = u2; this.u2 = u; this.v = v2; this.v2 = v;
    this.carry(dt);
  }
  carry(dt) { // 바람이 온도를 옮기고, 불꽃은 자리마다 다른 속도로 식는다. 불이 있는 네모(box) 안만 계산한다
    const { u, v, back, front, spare: b2, spare2: f2, box } = this, L = Math.max(this.L, this.beast ? .3 : 0), t = this.t, cool = dt / (P.life0 + P.life1 * L), mid = this.mid ??= new Float64Array(H).fill(CX), slim = 1 / (13 + 9 * L), ox = t * 5 | 0, oy = t * P.rise | 0, U = this.uu ??= new Float64Array(W), V = this.vv ??= new Float64Array(W);
    const x0 = Math.max(1, box[0] - 12), y0 = Math.max(1, box[1] - 12), x1 = Math.min(W - 1, box[2] + 13), y1 = Math.min(H - 1, box[3] + 13); let l = W, r = 0, top = H, low = 0; b2.fill(0); f2.fill(0);
    for (let y = y0; y < y1; y++) { const cy = y * .5 - .25, J = Math.min(VH - 2, Math.max(0, cy | 0)), g1 = (cy - J) * dt, g0 = dt - g1, row = J * VW; let a0 = 0, a1 = 0, b0 = 0, b1 = 0;
      for (let I = Math.max(0, (x0 * .5 - .25) | 0), a = row + I, end = Math.min(VW - 2, (x1 * .5) | 0), x = I * 2 + 1; I <= end; I++, a++, x += 2) { a0 = u[a] * g0 + u[a + VW] * g1; a1 = u[a + 1] * g0 + u[a + VW + 1] * g1; b0 = v[a] * g0 + v[a + VW] * g1; b1 = v[a + 1] * g0 + v[a + VW + 1] * g1; U[x] = a0 * .75 + a1 * .25; U[x + 1] = a0 * .25 + a1 * .75; V[x] = b0 * .75 + b1 * .25; V[x + 1] = b0 * .25 + b1 * .75; }
      const top16 = y < 16 ? (16 - y) * .012 : 0, c = mid[y], up = clamp((112 - y) / 44), tip = P.tip * up, split = P.split * up, fr = ((y * .34 + t * 21 | 0) & 127) << 7, fo = t * 3.1; let hot = false, sum = 0, cnt = 0; // 꼭대기에서 잘리지 않게 빨리 식힌다
      for (let x = x0; x < x1; x++) { let sx = x - U[x], sy = y - V[x]; sx = sx < 0 ? 0 : sx > W - 1.01 ? W - 1.01 : sx; sy = sy < 0 ? 0 : sy > H - 1.01 ? H - 1.01 : sy; const X = sx | 0, Y = sy | 0, s = Y * W + X;
        const e0 = back[s], e1 = back[s + 1], e2 = back[s + W], e3 = back[s + W + 1], h0 = front[s], h1 = front[s + 1], h2 = front[s + W], h3 = front[s + W + 1]; if (e0 + e1 + e2 + e3 + h0 + h1 + h2 + h3 === 0) continue;
        const fx = sx - X, fy = sy - Y, z3 = fx * fy, z1 = fx - z3, z2 = fy - z3, z0 = 1 - fx - z2, off = (x - c) * slim, n = cool * (P.base + P.cut * TEX[(y + oy & 127) << 7 | x + ox & 127]) * (1 + tip * off * off + split * Math.max(0, TEX[fr | x * .8 + fo & 127] - .45)) + top16, B = e0 * z0 + e1 * z1 + e2 * z2 + e3 * z3 - n, F = h0 * z0 + h1 * z1 + h2 * z2 + h3 * z3 - n * P.thin, k = y * W + x;
        if (B > 0) { b2[k] = B; if (F > 0) f2[k] = F; } else if (F > 0) f2[k] = F; else continue; hot = true; sum += x; cnt++; if (x < l) l = x; if (x > r) r = x; }
      if (hot) { if (y < top) top = y; low = y; mid[y] += (sum / cnt - mid[y]) * .25; } }
    this.hot = r > 0; box[0] = l; box[1] = top; box[2] = r; box[3] = low; this.back = b2; this.spare = back; this.front = f2; this.spare2 = front;
  }
  warmed(x0, y0, x1, y1) { const b = this.box; if (x0 < b[0]) b[0] = x0; if (y0 < b[1]) b[1] = y0; if (x1 > b[2]) b[2] = x1; if (y1 > b[3]) b[3] = y1; this.hot = true; } // 열을 더한 자리를 계산할 네모에 넣는다
  feed() { // 열원: 숯 가운데에서 시작해 통나무를 따라 천천히 옮겨 다닌다
    const L = this.L * this.glow, t = this.t; if (L < .004) return; this.warmed(CX - 46, 74, CX + 46, GY + 8); const reach = .12 + .95 * Math.pow(L, .62), top = .66 + .5 * Math.min(1, L * 1.4);
    const bare = this.ash > .3 || this.fall !== null; for (const s of Campfire.sites) { if (bare && !s.bed) continue; const near = clamp((s.e - 1 + reach) * 4); if (!near) continue;
      const a = near * ease((noise(s.id * .24, t * .62 + s.front * 9) - (s.bed ? .4 : s.front ? .6 : .52) + L * .16) * 4.5 + .3); if (a < .12) continue;
      const T = top * s.w * (.45 + .55 * a) * (.58 + .45 * Math.min(1, s.e + .15)) * (.8 + .4 * noise(t * 2.6, s.id * .3)), F = s.front ? this.front : this.back, r = s.bed ? 1.5 + 1.8 * a * Math.min(1, .3 + L) : 1 + .9 * a;
      for (let y = Math.ceil(s.y - r); y <= s.y + r; y++) for (let x = Math.ceil(s.x - r); x <= s.x + r; x++) { if ((x - s.x) ** 2 + (y - s.y) ** 2 > r * r) continue; const k = y * W + x; if (F[k] < T) F[k] = T; } }
  }
  toss(size) { const R = this.rand, side = R() < .5 ? -1 : 1; this.sticks.push({ x: CX + side * (38 + R() * 14), y: 34 + R() * 10, vx: -side * (34 + R() * 10), vy: -30, a: R() * 3, va: side * 5, size }); // 크기는 1~3
  }
  burst(n, x = CX, y = GY - 14, wide = 16) { const R = this.rand; for (let i = 0; i < n; i++) this.sparks.push({ x: x + (R() - .5) * wide, y: y - R() * 8, vx: (R() - .5) * 60, vy: -30 - R() * 60, life: .8 + R() * 1.6, age: 0, w: R() * 9 }); }
  puff(x, y, r, T) { this.warmed(Math.floor(x - r), Math.floor(y - r), Math.ceil(x + r), Math.ceil(y + r)); for (let j = Math.max(1, Math.ceil(y - r)); j <= Math.min(H - 2, y + r); j++) for (let i = Math.max(1, Math.ceil(x - r)); i <= Math.min(W - 2, x + r); i++) { const e = ((i - x) ** 2 + (j - y) ** 2) / (r * r), k = j * W + i; if (e < 1) this.back[k] = Math.max(this.back[k], T * (1.15 - e * .5)); } }
  blow(x, y, u, v, r) { for (let j = Math.max(1, (y - r) >> 1); j <= Math.min(VH - 2, (y + r) >> 1); j++) for (let i = Math.max(1, (x - r) >> 1); i <= Math.min(VW - 2, (x + r) >> 1); i++) { this.u[j * VW + i] = u; this.v[j * VW + i] = v; } }
  dust(n, x, y) { const R = this.rand; for (let i = 0; i < n; i++) this.sparks.push({ x: x + (R() - .5) * 12, y: y - R() * 4, vx: (R() - .5) * 22, vy: -8 - R() * 16, life: .9 + R() * 1.5, age: 0, w: R() * 9, ash: 1 }); }
  windAt(x, y) { const i = clamp(x >> 1, 0, VW - 1), j = clamp(y >> 1, 0, VH - 1), k = j * VW + i; return [this.u[k], this.v[k]]; }
  motes(dt) { // 불티는 불꽃이 만드는 바람을 탄다
    const R = this.rand, t = this.t, L = this.L * this.glow;
    for (this.due += dt * (.16 * this.glow * (this.ash < .5) + L * L * 15); this.due > 1; this.due--) { const wide = 14 + L * 26; this.sparks.push({ x: CX + (R() - .5) * wide, y: GY - 8 - R() * (6 + L * 26), vx: (R() - .5) * 16, vy: -14 - R() * 22, life: 1 + R() * 1.9, age: 0, w: R() * 9 }); }
    for (const s of this.sparks) { const [u, v] = this.windAt(s.x, s.y), k = Math.min(1, dt * 3.2); s.age += dt; s.vx += (u - s.vx) * k + (Math.sin(t * 3.1 + s.w * 4) * 46 + this.lean * 60) * dt; s.vy += (Math.min(-13, v * .9) - s.vy) * k; s.x += s.vx * dt; s.y += s.vy * dt; }
    for (const s of this.sticks) { s.x += s.vx * dt; s.vy += 190 * dt; s.y += s.vy * dt; s.a += s.va * dt; if (s.y > GY - 24 && !s.in) { s.in = 1; this.kick = Math.min(1.4, this.kick + .45 + s.size * .25); this.puff(s.x, GY - 22, 4 + s.size * 1.6, 1.1); this.burst(6 + s.size * 6, s.x, GY - 22); } }
    this.sparks = this.sparks.filter(s => s.age < s.life && s.y > 0); this.sticks = this.sticks.filter(s => !s.in);
  }
  // ── 장작의 상태: fire 타는 중(토큰이 없으면 숯불), out 꺼짐, ash 재만 남음
  turn(mood, reborn) {
    const was = this.mood; if (mood === was) return; this.mood = mood; this.release();
    if (was === 'ash') { if (reborn) { this.beast = null; this.become('phoenix'); this.reborn = true; } else this.stack(); } // 한도가 풀리면 재에서 불사조가 난다
    else if (mood === 'fire') this.burst(9, CX, GY - 6, 12); if (mood !== 'fire') this.fume = 2.2;
  }
  stack() { this.fall = 0; this.ash = 0; this.char = 0; this.reborn = false; } // 새 장작 다섯 개가 차례로 떨어져 쌓인다
  become(kind) { // 이미 나와 있으면 녹아서 불꽃으로 돌아간 다음에 바뀐다
    if (this.beast) { this.beast.leave(); this.heir = kind; return; }
    this.heir = null; this.beast = new Beast(kind); this.kick = 1.4; this.burst(30, CX, GY - 30, 40);
  }
  release() { this.heir = null; this.beast?.leave(); }
  step(dt) {
    const R = this.rand; this.t += dt; const t = this.t, b = this.beast; this.kick *= Math.exp(-dt / .9);
    const calm = b ? ease(b.age / 1.6) * (1 - b.gone) : 0; this.L = this.mood === 'fire' ? Math.min(1.15, mix(this.level + this.kick * .1, b && b.kind === 'dragon' ? .72 : .5, calm)) : 0;
    this.leanV += (-(this.lean - this.wind) * 42 - this.leanV * 5) * dt; this.lean = clamp(this.lean + this.leanV * dt, -1.3, 1.3); this.wind *= Math.exp(-dt / .25);
    // 숯불의 숨: 들이쉬고 내쉬는 길이와 깊이가 조금씩 달라 되풀이로 보이지 않는다
    this.breath = .5 + .5 * Math.sin(t * .95 + noise(t * .06, 31) * 7) * (.6 + .5 * noise(t * .09, 33));
    const warm = this.mood === 'fire' ? Math.max(this.warmth, Math.min(1, this.L * 6)) : this.mood === 'ash' && this.ash < .9 ? .9 : 0; this.glow += (warm - this.glow) * (1 - Math.exp(-dt / (warm > this.glow ? .9 : 3.2))); if (this.glow < .02 && !warm) this.glow = 0;
    this.fume += ((this.mood === 'fire' ? clamp(1 - this.L * 9) : 0) - this.fume) * (1 - Math.exp(-dt / (this.mood === 'fire' ? 1.5 : 7))); if (this.fume < .03) this.fume = 0;
    if (this.mood === 'ash') { this.ash = Math.min(1, this.ash + dt / 6.5); this.mound = ease(this.ash * 1.15 - .15); if (this.ash > .3 && this.ash < .85 && R() < dt * 20) this.dust(1, CX + (R() - .5) * 50, GY - 24 * R()); }
    else if (this.reborn) { if (b && b.age > 8) b.leave(); if (!b || b.gone > .25) this.stack(); } else if (this.mound) this.mound = Math.max(0, this.mound - dt / 7);
    if (this.fall !== null) { const was = this.fall; this.fall += dt; for (let i = 0; i < 5; i++) { const at = i * .24 + .42; if (was < at && this.fall >= at) { this.dust(7, sx(LOGS[i].ax), sy(LOGS[i].ay)); this.burst(3); } } if (this.fall > 2) this.fall = null; }
    if (this.mood === 'fire') this.char += (1 - this.char) * dt / 16 * (.25 + this.L);
    if (this.L < .004 && this.mood === 'fire' && this.glow > .45 && this.fall === null && (this.lick -= dt) < 1.3) { const s = this.spot ??= Campfire.hearth[R() * Campfire.hearth.length | 0]; this.puff(s.x, s.y, 1.8, .34 + .62 * Math.sin(Math.PI * clamp(this.lick / 1.3))); if (this.lick < 0) { this.lick = 6 + R() * 12; this.spot = null; } } // 가끔 날름거리는 잔불
    if (b) { b.step(dt, this); if (b.done) { this.beast = null; if (this.heir) this.become(this.heir); } }
    if (this.hot || this.L > .003 || b) { this.feed(); this.sim(dt); } else if (this.u[VN >> 1]) for (const a of [this.u, this.v, this.p]) a.fill(0);
    this.motes(dt); this.pop = clamp(this.pop + (this.talk && this.say ? dt : -dt) * 7);
  }
  get still() { return this.hot || this.L > .003 || this.beast || this.sparks.length || this.sticks.length || this.fall !== null || this.pop > 0 && this.pop < 1 ? 0 : this.glow > .02 || this.fume || this.mood === 'ash' && this.ash < 1 ? 1 : 2; } // 0 활발, 1 천천히, 2 멈춤: 화면을 얼마나 자주 그릴지
  // ── 온도를 굵은 점으로 끊는다. 경계에 걸친 점은 앞 장의 색을 지켜 깜빡이지 않게 한다
  flame(T, raw, out) {
    const [l, top, r, low] = this.box, d = this.deep; out.fill(0); if (r < l) { raw.fill(0); return out; } const m = raw, x0 = Math.max(1, gx(l) - 1 | 0), x1 = Math.min(GW - 2, gx(r) + 1 | 0), y0 = Math.max(7, gy(top) - 1 | 0), y1 = Math.min(GH - 2, gy(low) + 1 | 0);
    for (let y = 0, i = 0; y < GH; y++) for (let x = 0; x < GW; x++, i++) { if (y < y0 || y > y1 || x < x0 || x > x1) { m[i] = 0; continue; } const a = Math.max(0, sy(y + .25) | 0) * W, b = Math.min(H - 1, sy(y + .75) | 0) * W, p = sx(x + .25) | 0, q = Math.min(W - 1, sx(x + .75) | 0), h = (T[a + p] + T[a + q] + T[b + p] + T[b + q]) * .25, k = m[i]; m[i] = (h > HEAT[1] + (k > 0 ? -.02 : .02)) + (h > HEAT[2] + (k > 1 ? -.03 : .03)) + (h > HEAT[3] + (k > 2 ? -.03 : .03)); }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * GW + x; let c = 0; for (let j = i - GW; j <= i + GW; j += GW) c += (1 << m[j - 1] * 4) + (1 << m[j] * 4) + (1 << m[j + 1] * 4); if (c === 9) continue; let n = c & 15, b = 0; while (n < 5) n += c >> ++b * 4 & 15; out[i] = b; } // 3×3 가운뎃값
    this.point(out, x0, x1, y0, y1);
    // 층: 바깥(위와 옆)에서 한 점은 빨강, 그 안 두 점은 주황. 아래쪽은 장작에 닿아 있으니 가장자리로 치지 않는다
    for (let y = y0; y <= y1; y++) { for (let i = y * GW + x0, e = y * GW + x1; i <= e; i++) d[i] = out[i] ? Math.min(d[i - GW], d[i - 1], 8) + 1 : 0; for (let i = y * GW + x1, e = y * GW + x0; i >= e; i--) if (out[i]) { d[i] = Math.min(d[i], d[i + 1] + 1); out[i] = Math.min(out[i], d[i] < 2 ? 1 : d[i] < 4 ? 2 : 3); } }
    d.fill(0); return out;
  }
  point(m, x0, x1, y0, y1) { // 위에서 내려오며 폭이 조금씩만 넓어지게 깎는다. 꼭대기마다 뾰족한 혀가 된다
    let up = []; for (let y = y0; y <= y1; y++) { const now = [], row = y * GW; for (let x = x0; x <= x1; x++) { if (!m[row + x]) continue; let e = x; while (e < x1 && m[row + e + 1]) e++; const on = up.filter(r => r.r >= x - 1 && r.l <= e + 1);
      if (!on.length) { let hot = x, best = -99; for (let i = x; i <= e; i++) { const h = m[row + i] * 2 - Math.abs(i - (x + e) / 2) * .6; if (h > best) { best = h; hot = i; } } for (let i = x; i <= e; i++) if (i !== hot) m[row + i] = 0; now.push({ l: hot, r: hot, d: 1 }); }
      else { let at = x; for (const r of on) { const g = r.d % 5 === 0 || r.d % 5 === 2 || r.d > 9 ? 1 : 0, l = Math.max(x, r.l - g), q = Math.min(e, r.r + g); for (let i = at; i < l; i++) m[row + i] = 0; at = Math.max(at, q + 1); if (q >= l) now.push({ l, r: q, d: r.d + 1 }); } for (let i = at; i <= e; i++) m[row + i] = 0; }
      x = e; } up = []; for (const r of now) { const p = up[up.length - 1]; if (p && r.l <= p.r + 1) { p.r = Math.max(p.r, r.r); p.d = Math.max(p.d, r.d); } else up.push(r); } }
  }
  draw(dt = 1 / 24) {
    const px = this.px, wood = this.ash < 1, on = this.fire, q = this.beast; this.all.fill(0); on.fill(0); this.ground(); if (wood) this.logs(0);
    const b = this.flame(this.back, this.raw, this.look), f = this.flame(this.front, this.raw2, this.look2); if (q) { q.paint(this.t); q.show(px, q.back, SKIN); }
    for (let i = 0; i < GN; i++) if (b[i]) { px[i] = FLAME[b[i]]; on[i] = 1; }
    if (q) q.show(px, q.front, SKIN, on); if (this.ash < .9) this.coals(); if (this.mound) this.heap(); if (wood) this.logs(1);
    for (let i = 0; i < GN; i++) if (f[i] && !(q && q.front[i])) { px[i] = FLAME[on[i] ? Math.max(f[i], b[i]) : f[i]]; on[i] = 1; } // 겹치면 더 뜨거운 쪽
    for (let i = GW + 1; i < GN - GW - 1; i++) if (!on[i] && px[i] >>> 24 === 255 && !(q && q.front[i])) { const side = on[i - 1] === 1 && on[i + 1] === 1 ? 1 : on[i - GW] === 1 && on[i + GW] === 1 ? GW : 0; if (side) { px[i] = px[i - side]; on[i] = 1; } } // 불꽃 사이에 낀 한 칸짜리 장작 조각은 메운다
    let n = 0; for (let i = GW + 1; i < GN - GW - 1; i++) if (on[i]) n++; else if (px[i] >>> 24 < 255 && (on[i - 1] === 1 || on[i + 1] === 1 || on[i - GW] === 1 || on[i + GW] === 1)) { px[i] = OUT; on[i] = 2; n++; } this.size = n; // 불꽃 둘레에 외곽선
    this.smoke(); this.flyers(); this.speak(b, f, dt); this.g.putImageData(this.img, 0, 0);
  }
  speak(b, f, dt) { // 말풍선은 불꽃 끝을 천천히 따라다닌다
    let top = FLOOR - (this.mood === 'ash' ? mix(23, 9, this.ash) : 23); if (this.beast) top = Math.min(top, 14); else for (let y = 0; y < top; y++) { let n = 0; for (let i = y * GW; i < y * GW + GW; i++) if (b[i] || f[i]) n++; if (n > 1) { top = y; break; } }
    const want = Math.max(13, top - 2); this.peak = want < this.peak ? want : this.peak + (want - this.peak) * (1 - Math.exp(-dt * (1 + (want - this.peak) / 4) / 3.4)); this.tip += (this.peak - this.tip) * (1 - Math.exp(-dt / (this.peak < this.tip ? .22 : .9))); if (Math.abs(this.tip - this.tipY) > .8) this.tipY = Math.round(this.tip);
    if (this.pop > 0) bubble(this.all, GW, this.canvas.height, this.say, MX, this.low ? GH : this.tipY, this.pop, this.t, this.low);
  }
  at(x, y) { return [sx(x + .5), sy(y + .5)]; } // 그림 점 → 계산 칸
  area() { return this.size; } // 눈에 보이는 불꽃 넓이 (외곽선까지)
  hit(x, y) { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < GW && Y < this.canvas.height && this.all[Y * GW + X] >>> 24 > 200) return true; } return false; } // 캔버스 좌표가 그림 위인지
  ground() { for (const [y, r] of [[FLOOR + 1, 15], [FLOOR + 2, 12]]) for (let x = Math.round(MX - r); x < MX + r; x++) this.px[y * GW + x] = 0x2e000000; }
  logs(front) {
    const px = this.px, t = this.t, L = this.L, G = this.glow, ash = this.ash, calm = clamp(1 - L * 2.4), reach = clamp(this.char * .42 + L * .22 * Math.min(1, this.char * 5), 0, .62) - (this.char < .1 ? .3 - this.char * 3 : 0) + ash * 2;
    const warm = G * (.38 + .1 * clamp(L * 1.4) + this.breath * (.1 + .24 * calm)); // 불꽃이 없을수록 숨이 깊다
    for (const o of Campfire.logs) { if (o.front !== front) continue; let drop = 0;
      if (this.fall !== null) { const k = (this.fall - o.id * .24) / .42; if (k < 0) continue; drop = k < 1 ? Math.round(-56 * (1 - k * k)) : k < 1.4 ? -Math.round(1.4 * Math.sin((k - 1) / .4 * Math.PI)) : 0; }
      if (ash) drop = Math.round(ease((ash - .3 - o.id * .05) / .42) * 19); // 재가 되어 무너진다
      for (const d of o.dots) { const y = d.y + drop; if (y < 0 || y > FLOOR + 1 && drop > 0) continue; let col = OUT;
        if (d.tone !== EDGE) { const z = d.near + d.rough - 1 + reach;
          if (ash > .42 + d.rough * .5) col = ASH[d.n > .3 ? 2 : d.n > -.4 ? 1 : 0];
          else if (z > 0) { const g = d.vein * .7 + .5 * noise(d.x * .4 + o.seed, d.y * .4 - t * .16) + warm - 1.06 + Math.min(.16, z * .4); col = g > .27 ? EMBER[3] : g > .1 ? EMBER[2] : CHAR[d.n > .3 ? 2 : d.n > -.4 ? 1 : 0]; } // 숯: 결을 따라 뭉치로 달아오른다
          else if (d.tone >= FACE) col = CUT[d.tone - FACE]; else col = (clamp(L * 1.5 + .1) * G * clamp(d.near * 1.4 + .3) > .22 ? LIT : BARK)[d.tone]; }
        const i = y * GW + d.x; px[i] = col; this.fire[i] = 0; } } // 장작에 가린 불꽃은 넓이에서 뺀다
  }
  coals() { // 숯더미. 장작 사이로 들여다보이는 속도 여기서 채운다
    const px = this.px, t = this.t, calm = clamp(1 - this.L * 2.4), heat = this.glow * (.52 + .3 * clamp(this.L * 1.4) + (.1 + .24 * calm) * this.breath);
    for (let y = FLOOR - 12; y <= FLOOR; y++) for (let x = 18; x <= 40; x++) { const i = y * GW + x, e = Math.hypot((x + .5 - MX) / 10.5, (y - FLOOR + 2.4) / 3); if (e > 1) { if (!px[i] && y < FLOOR - 2 && Math.abs(x + .5 - MX) < (y - FLOOR + 15) * .7 && this.fall === null && this.ash < .3) px[i] = heat > .5 && y > FLOOR - 8 ? EMBER[1] : EMBER[0]; continue; }
      const h = heat + (noise(x * .34 + t * .12, y * .6 - t * .1) - .5) * 1.1 - e * .42 + .16; this.fire[i] = 0; px[i] = EMBER[h > .78 ? 4 : h > .54 ? 3 : h > .32 ? 2 : h > .14 ? 1 : 0]; }
  }
  heap() { // 잿더미
    const px = this.px, m = this.mound, G = this.glow, t = this.t, top = []; for (let x = 0; x < GW; x++) { const e = Math.abs(x + .5 - MX) / 14.5; top[x] = e < 1 ? Math.round(FLOOR + 1 - (6.4 * Math.pow(1 - Math.pow(e, 1.9), .8) + (noise(x * .4, 3) - .5) * 1.6) * m) : 99; }
    for (let x = 1; x < GW - 1; x++) for (let y = FLOOR - 20; y <= FLOOR + 2; y++) { const inn = y >= top[x] && y <= FLOOR + 1; if (!inn) { if (y <= FLOOR + 1 && (y + 1 >= top[x] || y >= top[x - 1] || y >= top[x + 1]) || y === FLOOR + 2 && top[x] <= FLOOR + 1) px[y * GW + x] = OUT; continue; }
      this.fire[y * GW + x] = 0; const v = y - top[x], n = hash(x >> 1, y * 3), hot = v > 0 ? G * (noise(x * .5 + t * .07, y * .6 + 50) * 1.2 + .1 * this.breath) : 0; px[y * GW + x] = hot > .86 ? EMBER[hot > .98 ? 3 : 2] : v < 1 ? ASH[3] : y > FLOOR ? ASH[0] : n > .86 ? CHAR[1] : n > .55 ? ASH[1] : ASH[2]; }
  }
  smoke() { // 불이 없을 때 피어오르는 연기 뭉치. 두 단계로만 옅어진다
    const px = this.px, t = this.t, k = this.fume * (this.mood === 'fire' ? this.glow : 1); if (k < .05) return; const from = FLOOR - (this.mood === 'ash' ? mix(22, 10, this.ash) : 24);
    for (let i = 0; i < 4; i++) { const p = (t * .15 + i / 4) % 1, v = clamp(k, 0, 1.5) * (1 - p) * clamp(p * 9), a = v > .5 ? 120 : v > .16 ? 64 : 0; if (!a) continue; const y = from - p * 24, x = MX - 3 + (noise(p * 3 - t * .2, 5 + i) - .5) * (4 + p * 18), r = 1 + p * 1.5;
      for (let j = Math.floor(y - r); j <= y + r; j++) for (let e = Math.floor(x - r); e <= x + r; e++) { if (j < 0 || e < 0 || e >= GW || Math.hypot(e + .5 - x, j + .5 - y) > r) continue; const q = j * GW + e; if (!px[q]) px[q] = (a << 24 | 0x9c9296) >>> 0; } }
  }
  flyers() {
    const px = this.px, put = (x, y, c) => { if (x >= 0 && y >= 0 && x < GW && y < GH) px[y * GW + x] = c; };
    for (const s of this.sticks) { const X = Math.round(gx(s.x)), Y = Math.round(gy(s.y)), k = ((Math.round(s.a / (Math.PI / 8)) % 16) + 16) % 16; for (const [x, y, c] of Campfire.throws[s.size - 1][k]) put(X + x, Y + y, c === EDGE ? OUT : c >= FACE ? CUT[c - FACE] : LIT[c]); }
    for (const s of this.sparks) { const x = gx(s.x) | 0, y = gy(s.y) | 0; if (x < 1 || y < 1 || x >= GW - 1 || y >= GH - 1) continue; const k = y * GW + x, a = s.age / s.life; if (this.fire[k] === 1) continue; px[k] = s.ash ? ASH[a < .5 ? 2 : 1] : FLAME[a < .35 ? 3 : a < .68 ? 2 : 1]; }
  }
}
Object.assign(root, { Campfire }); if (typeof module === 'object') module.exports = { Campfire, W: GW, H: GH };
})(typeof globalThis === 'object' ? globalThis : self);
