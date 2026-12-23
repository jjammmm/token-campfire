// 불꽃의 움직임: 온도가 공기를 밀어 올리고, 그 바람이 온도를 옮긴다.
// 여기서는 잘게 나눈 칸으로 계산하고, 굵은 점의 불꽃으로 바꾸는 일은 flame.js가 한다.
import { FLOOR, MX, clamp, ease, hash, mix, noise } from './kit.js';

const SKY = 166; // 숯 바닥 위로 계산하는 높이
export const W = 144;
export const H = SKY + 18;
export const CX = W / 2; // 숯 바닥의 가운데 (CX, GY)
export const GY = SKY;
const N = W * H;

// 바람은 두 칸에 하나씩 계산한다
const VW = W >> 1;
const VH = H >> 1;
const VN = VW * VH;
const GJ = (GY + 4) / 2; // 땅

// 계산 칸 ↔ 그림 점. 점 하나가 가로 1.85칸, 세로 2.5칸이라 불이 옆으로 넉넉해 보인다
const WIDE = 1.85;
const TALL = 2.5;
const TOP = FLOOR - (GY + 8) / TALL;
export const gx = x => (x - CX) / WIDE + MX;
export const gy = y => y / TALL + TOP;
export const sx = x => (x - MX) * WIDE + CX;
export const sy = y => (y - TOP) * TALL;

/** 큰불(세기 1)을 얼마나 넘었는지 */
export const overOf = L => Math.max(0, L - 1);

// 불의 성질
const P = {
  lift: 235, // 뜨는 힘
  turb: 190, // 일렁임
  swirl: 7.5, // 소용돌이
  squeeze: 0.3, // 모이는 정도
  grow: 4, // 부푸는 정도
  drag: 1.5, // 저항
  quad: 0.006, // 빠를수록 커지는 저항
  life0: 0.49, // 불꽃 수명
  life1: 1.17, // 세기에 따라 늘어나는 수명
  life2: 0.8, // 큰불을 넘으면 더 늘어나는 수명
  base: 0.3, // 식는 정도
  cut: 1.5, // 자리마다 다르게 식는 정도
  rise: 52, // 식는 무늬가 오르는 속도
  thin: 1.6, // 앞불꽃이 빨리 식는 정도
  tip: 0.5, // 위로 갈수록 뾰족해지는 정도
  taper: 1.5, // 큰불을 넘으면 더 높은 곳까지 뾰족해지는 정도
  split: 14, // 여러 혀로 갈라지는 정도
};

// 이어 붙여도 틈이 없는 128×128 노이즈. 불꽃이 식는 속도를 자리마다 다르게 한다
const TEX = (() => {
  const t = new Float32Array(128 * 128);
  const layers = [
    [8, 0.5],
    [16, 0.32],
    [32, 0.18],
  ];
  for (const [cells, amp] of layers) {
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 128; x++) {
        const fx = (x * cells) / 128;
        const fy = (y * cells) / 128;
        const X = fx | 0;
        const Y = fy | 0;
        const u = ease(fx - X);
        const v = ease(fy - Y);
        const h = (i, j) => hash(((X + i) % cells) + cells * 31, ((Y + j) % cells) + cells * 57);
        t[y * 128 + x] += amp * mix(mix(h(0, 0), h(1, 0), u), mix(h(0, 1), h(1, 1), u), v);
      }
    }
  }
  const low = Math.min(...t);
  const high = Math.max(...t);
  return t.map(v => (v - low) / (high - low));
})();
const tex = (x, y) => TEX[((y & 127) << 7) | (x & 127)];

export class Flow {
  constructor() {
    const wind = () => new Float32Array(VN);
    const heat = () => new Float32Array(N);
    // 바람(가로 u, 세로 v), 압력, 흩어지는 정도, 온도, 소용돌이. 이름 끝의 2는 다음 장을 만들 때 쓰는 자리
    this.u = wind();
    this.v = wind();
    this.u2 = wind();
    this.v2 = wind();
    this.p = wind();
    this.q = wind();
    this.heat = wind();
    this.curl = wind();
    // 장작 뒤 불꽃과 앞 불꽃의 온도
    this.back = heat();
    this.front = heat();
    this.back2 = heat();
    this.front2 = heat();
    this.mid = new Float64Array(H).fill(CX); // 줄마다 불꽃의 가운데
    this.rowU = new Float64Array(W);
    this.rowV = new Float64Array(W);
    this.box = [W, H, 0, 0]; // 불이 있는 네모: 왼쪽, 위, 오른쪽, 아래
    this.hot = false;
  }

  /** 한 장면만큼 움직인다. L은 불의 세기(1이 큰불이고 그 위는 키가 더 자란다), lean은 바람에 누운 정도 */
  step(dt, t, L, lean) {
    this.push(dt, t, lean);
    this.spin(dt);
    this.balance();
    this.drift(dt);
    this.carry(dt, t, L);
  }

  /** 불이 없을 때 바람을 멈춘다 */
  rest() {
    if (!this.u[VN >> 1]) return;
    for (const a of [this.u, this.v, this.p]) a.fill(0);
  }

  push(dt, t, lean) {
    // 뜨거운 곳은 위로 뜨고 옆으로 일렁인다
    const { u, v, heat, back, front } = this;
    const gust = (noise(t * 0.23, 3) - 0.5) * 46 + (noise(t * 0.9, 9) - 0.5) * 26 + lean * 210;
    for (let j = 1; j < VH - 1; j++) {
      for (let i = 1; i < VW - 1; i++) {
        const k = j * VW + i;
        const a = j * 2 * W + i * 2;
        const h =
          (back[a] + back[a + 1] + back[a + W] + back[a + W + 1]) * 0.25 +
          (front[a] + front[a + 1] + front[a + W] + front[a + W + 1]) * 0.16;
        heat[k] = h;
        if (!(h > 0.02)) continue;
        const turb = (tex(i * 3 + ((t * 9) | 0), j * 3 + ((t * 34) | 0)) - 0.5) * P.turb;
        v[k] -= P.lift * Math.min(1.1, h) * dt;
        u[k] += (turb + gust * clamp((GJ - j) / 34)) * h * dt;
      }
    }
  }

  spin(dt) {
    // 소용돌이가 뭉개지지 않게 살린다
    const { u, v, curl } = this;
    for (let j = 1; j < VH - 1; j++) {
      for (let i = 1; i < VW - 1; i++) {
        const k = j * VW + i;
        curl[k] = (v[k + 1] - v[k - 1] - u[k + VW] + u[k - VW]) * 0.25;
      }
    }
    for (let j = 2; j < VH - 2; j++) {
      for (let i = 2; i < VW - 2; i++) {
        const k = j * VW + i;
        const c = curl[k];
        if (c > -0.4 && c < 0.4) continue;
        const dx = Math.abs(curl[k + 1]) - Math.abs(curl[k - 1]);
        const dy = Math.abs(curl[k + VW]) - Math.abs(curl[k - VW]);
        const m = (P.swirl * dt) / (Math.sqrt(dx * dx + dy * dy) + 0.01);
        u[k] += dy * m * c;
        v[k] -= dx * m * c;
      }
    }
  }

  balance() {
    // 공기가 한곳에 쌓이거나 비지 않게 압력으로 고른다
    const { u, v, p, q, heat } = this;
    for (let i = 0; i < VW; i++) {
      for (let j = GJ; j < VH; j++) v[j * VW + i] = Math.min(0, v[j * VW + i]) * 0.2;
    }
    for (let j = 1; j < VH - 1; j++) {
      for (let i = 1; i < VW - 1; i++) {
        const k = j * VW + i;
        q[k] =
          (u[k + 1] - u[k - 1] + v[k + VW] - v[k - VW]) * 0.5 -
          (heat[k] > 0.6 ? (heat[k] - 0.6) * P.grow : 0);
        p[k] *= 0.8;
      }
    }
    // 체스판처럼 두 색을 번갈아 고르고, 끝에는 살살 골라 가장자리를 매끈하게 한다
    for (let n = 0; n < 20; n++) {
      const over = n < 16 ? 1.5 : 1;
      for (let j = 1; j < GJ; j++) {
        const under = j === GJ - 1 ? 0 : VW;
        const row = j * VW;
        for (let k = row + 1 + ((j + n) & 1), end = row + VW - 1; k < end; k += 2) {
          p[k] += ((p[k - 1] + p[k + 1] + p[k - VW] + p[k + under] - q[k]) * 0.25 - p[k]) * over;
        }
      }
    }
    for (let j = 1; j < VH - 1; j++) {
      for (let i = 1; i < VW - 1; i++) {
        const k = j * VW + i;
        u[k] -= (p[k + 1] - p[k - 1]) * 0.5 * P.squeeze;
        v[k] -= ((j === GJ - 1 ? p[k] : p[k + VW]) - p[k - VW]) * 0.5 * P.squeeze;
      }
    }
  }

  drift(dt) {
    // 바람이 바람을 옮긴다
    const { u, v, u2, v2 } = this;
    const c = dt * 0.5;
    for (let j = 1; j < VH - 1; j++) {
      for (let i = 1; i < VW - 1; i++) {
        const k = j * VW + i;
        let x = i - u[k] * c;
        let y = j - v[k] * c;
        x = x < 0 ? 0 : x > VW - 1.01 ? VW - 1.01 : x;
        y = y < 0 ? 0 : y > VH - 1.01 ? VH - 1.01 : y;
        const X = x | 0;
        const Y = y | 0;
        const fx = x - X;
        const fy = y - Y;
        const a = Y * VW + X;
        const w0 = (1 - fx) * (1 - fy);
        const w1 = fx * (1 - fy);
        const w2 = (1 - fx) * fy;
        const w3 = fx * fy;
        const drag = 1 / (1 + dt * (P.drag + P.quad * Math.sqrt(u[k] * u[k] + v[k] * v[k])));
        u2[k] = (u[a] * w0 + u[a + 1] * w1 + u[a + VW] * w2 + u[a + VW + 1] * w3) * drag;
        v2[k] = (v[a] * w0 + v[a + 1] * w1 + v[a + VW] * w2 + v[a + VW + 1] * w3) * drag;
      }
    }
    this.u = u2;
    this.u2 = u;
    this.v = v2;
    this.v2 = v;
  }

  carry(dt, t, L) {
    // 바람이 온도를 옮기고, 불꽃은 자리마다 다른 속도로 식는다. 불이 있는 네모(box) 안만 계산한다
    const { back, front, back2, front2, box, mid, rowU, rowV } = this;
    const over = overOf(L);
    const cool = dt / (P.life0 + P.life1 * L + P.life2 * over);
    const slim = 1 / (13 + 9 * L);
    const ox = (t * 5) | 0;
    const oy = (t * P.rise) | 0;
    const x0 = Math.max(1, box[0] - 12);
    const y0 = Math.max(1, box[1] - 12);
    const x1 = Math.min(W - 1, box[2] + 13);
    const y1 = Math.min(H - 1, box[3] + 13);
    let l = W;
    let r = 0;
    let top = H;
    let low = 0;
    back2.fill(0);
    front2.fill(0);
    for (let y = y0; y < y1; y++) {
      this.windRow(y, x0, x1, dt);
      const edge = y < 16 ? (16 - y) * 0.012 : 0; // 꼭대기에서 잘리지 않게 빨리 식힌다
      const c = mid[y];
      const up = clamp((GY - 14 - y) / 44, 0, 1 + P.taper * over);
      const tip = P.tip * up;
      const split = P.split * up;
      const fr = (((y * 0.34 + t * 21) | 0) & 127) << 7;
      const fo = t * 3.1;
      let hot = false;
      let sum = 0;
      let count = 0;
      for (let x = x0; x < x1; x++) {
        let fromX = x - rowU[x];
        let fromY = y - rowV[x];
        fromX = fromX < 0 ? 0 : fromX > W - 1.01 ? W - 1.01 : fromX;
        fromY = fromY < 0 ? 0 : fromY > H - 1.01 ? H - 1.01 : fromY;
        const X = fromX | 0;
        const Y = fromY | 0;
        const s = Y * W + X;
        const b0 = back[s];
        const b1 = back[s + 1];
        const b2 = back[s + W];
        const b3 = back[s + W + 1];
        const f0 = front[s];
        const f1 = front[s + 1];
        const f2 = front[s + W];
        const f3 = front[s + W + 1];
        if (b0 + b1 + b2 + b3 + f0 + f1 + f2 + f3 === 0) continue;
        const fx = fromX - X;
        const fy = fromY - Y;
        const z3 = fx * fy;
        const z1 = fx - z3;
        const z2 = fy - z3;
        const z0 = 1 - fx - z2;
        const off = (x - c) * slim;
        const n =
          cool *
            (P.base + P.cut * TEX[(((y + oy) & 127) << 7) | ((x + ox) & 127)]) *
            (1 + tip * off * off + split * Math.max(0, TEX[fr | ((x * 0.8 + fo) & 127)] - 0.45)) +
          edge;
        const B = b0 * z0 + b1 * z1 + b2 * z2 + b3 * z3 - n;
        const F = f0 * z0 + f1 * z1 + f2 * z2 + f3 * z3 - n * P.thin;
        const k = y * W + x;
        if (!(B > 0) && !(F > 0)) continue;
        if (B > 0) back2[k] = B;
        if (F > 0) front2[k] = F;
        hot = true;
        sum += x;
        count++;
        if (x < l) l = x;
        if (x > r) r = x;
      }
      if (!hot) continue;
      if (y < top) top = y;
      low = y;
      mid[y] += (sum / count - mid[y]) * 0.25;
    }
    this.hot = r > 0;
    box[0] = l;
    box[1] = top;
    box[2] = r;
    box[3] = low;
    this.back = back2;
    this.back2 = back;
    this.front = front2;
    this.front2 = front;
  }

  windRow(y, x0, x1, dt) {
    // 두 칸에 하나인 바람을 한 줄만큼 칸마다 펼친다
    const { u, v, rowU, rowV } = this;
    const cy = y * 0.5 - 0.25;
    const J = Math.min(VH - 2, Math.max(0, cy | 0));
    const g1 = (cy - J) * dt;
    const g0 = dt - g1;
    const from = Math.max(0, (x0 * 0.5 - 0.25) | 0);
    const to = Math.min(VW - 2, (x1 * 0.5) | 0);
    for (let I = from, a = J * VW + from, x = from * 2 + 1; I <= to; I++, a++, x += 2) {
      const a0 = u[a] * g0 + u[a + VW] * g1;
      const a1 = u[a + 1] * g0 + u[a + VW + 1] * g1;
      const b0 = v[a] * g0 + v[a + VW] * g1;
      const b1 = v[a + 1] * g0 + v[a + VW + 1] * g1;
      rowU[x] = a0 * 0.75 + a1 * 0.25;
      rowU[x + 1] = a0 * 0.25 + a1 * 0.75;
      rowV[x] = b0 * 0.75 + b1 * 0.25;
      rowV[x + 1] = b0 * 0.25 + b1 * 0.75;
    }
  }

  /** 열을 더한 자리를 계산할 네모에 넣는다 */
  include(x0, y0, x1, y1) {
    const b = this.box;
    if (x0 < b[0]) b[0] = x0;
    if (y0 < b[1]) b[1] = y0;
    if (x1 > b[2]) b[2] = x1;
    if (y1 > b[3]) b[3] = y1;
    this.hot = true;
  }

  /** (x, y) 둘레 r칸을 적어도 heat만큼 뜨겁게 한다. 장작을 태우는 열원 */
  warm(x, y, r, heat, front) {
    const T = front ? this.front : this.back;
    for (let j = Math.ceil(y - r); j <= y + r; j++) {
      for (let i = Math.ceil(x - r); i <= x + r; i++) {
        if ((i - x) ** 2 + (j - y) ** 2 > r * r) continue;
        const k = j * W + i;
        if (T[k] < heat) T[k] = heat;
      }
    }
  }

  /** (x, y)에서 불길이 확 인다. 가운데가 가장 뜨겁다 */
  puff(x, y, r, heat) {
    this.include(Math.floor(x - r), Math.floor(y - r), Math.ceil(x + r), Math.ceil(y + r));
    for (let j = Math.max(1, Math.ceil(y - r)); j <= Math.min(H - 2, y + r); j++) {
      for (let i = Math.max(1, Math.ceil(x - r)); i <= Math.min(W - 2, x + r); i++) {
        const e = ((i - x) ** 2 + (j - y) ** 2) / (r * r);
        const k = j * W + i;
        if (e < 1) this.back[k] = Math.max(this.back[k], heat * (1.15 - e * 0.5));
      }
    }
  }

  /** (x, y) 둘레에 바람을 분다 */
  blow(x, y, u, v, r) {
    for (let j = Math.max(1, (y - r) >> 1); j <= Math.min(VH - 2, (y + r) >> 1); j++) {
      for (let i = Math.max(1, (x - r) >> 1); i <= Math.min(VW - 2, (x + r) >> 1); i++) {
        this.u[j * VW + i] = u;
        this.v[j * VW + i] = v;
      }
    }
  }

  windAt(x, y) {
    const k = clamp(y >> 1, 0, VH - 1) * VW + clamp(x >> 1, 0, VW - 1);
    return [this.u[k], this.v[k]];
  }
}
