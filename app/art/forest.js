// 밤 숲: 하늘, 별, 나무, 땅. 모닥불의 빛이 땅과 나무 가장자리에 번진다.
// '토큰 속도 기준' 창, 브라우저 미리보기, 소개 글의 그림이 함께 쓴다.
import { FLOOR, GW, clamp, hash, ink, inks } from './kit.js';

const SKY = inks('#0d2127', '#10282e', '#143137', '#1a3c40', '#234a4a'); // 위부터
const SKY_FROM = [0, 0.34, 0.58, 0.78, 0.92];
const GROUND = inks('#17322c', '#132a25', '#0f221f');
const GRASS = ink('#1f4238');
const TREES = [0, ...inks('#193a3d', '#112c30', '#0b1f23')]; // 1 먼 나무, 2 가운데 나무, 3 가까운 나무
const STARS = inks('#789e96', '#e9f0dc'); // 흐린 별, 밝은 별
const GLOW = inks('#2c3326', '#4a3524', '#7a4425', '#b8602a'); // 땅에 번지는 불빛. 바깥부터
const GLOW_TO = [1, 0.74, 0.5, 0.28]; // 겹마다 닿는 거리
const BARK = inks('#2f3a2f', '#6b4128'); // 불빛이 닿은 나무 가장자리. 먼 쪽과 가까운 쪽

export class Forest {
  /**
   * w×h점 그림. spots는 모닥불을 놓을 가로 자리들, clearing은 불 둘레에 나무를 비워 두는 너비,
   * starry(x, y)는 별을 놓아도 되는 자리인지
   */
  constructor(w, h, spots, { clearing = 68, starry = () => true } = {}) {
    this.w = w;
    this.h = h;
    this.spots = spots;
    this.horizon = Math.round(h * 0.68);
    this.foot = Math.min(h - 4, Math.round(h * 0.89)); // 모닥불이 놓이는 땅
    this.base = new Uint32Array(w * h); // 불빛이 없는 숲
    this.tree = new Uint8Array(w * h); // 어느 나무의 점인지 (TREES의 번호)
    this.px = new Uint32Array(w * h);
    this.paintGround();
    this.plant(clearing);
    this.rim = this.findRim();
    this.sow();
    this.stars = Array.from({ length: Math.round((w * this.horizon) / 170) }, (_, i) => ({
      x: Math.floor(hash(i, 5) * w),
      y: Math.floor(hash(i, 9) * this.horizon * 0.72),
      glow: hash(i, 2),
    })).filter(({ x, y }) => !this.tree[y * w + x] && starry(x, y));
  }

  /** 가장 가까운 모닥불까지의 가로 거리 */
  far(x) {
    return Math.min(...this.spots.map(spot => Math.abs(x - spot)));
  }

  dot(x, y, color, tree) {
    const i = Math.floor(y) * this.w + Math.floor(x);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.base[i] = color;
    if (tree) this.tree[i] = tree;
  }

  // ─────────────────────────── 움직이지 않는 숲

  paintGround() {
    const { w, h, horizon } = this;
    for (let y = 0; y < h; y++) {
      const deep = (y - horizon) / (h - horizon);
      const color =
        y < horizon
          ? SKY[SKY_FROM.findLastIndex(from => y / horizon >= from)]
          : GROUND[deep > 0.66 ? 2 : deep > 0.3 ? 1 : 0];
      this.base.fill(color, y * w, (y + 1) * w);
    }
  }

  plant(clearing) {
    const { w, h, horizon } = this;
    for (let x = -2, i = 0; x < w + 4; i++) {
      this.fir(x, horizon, 8 + hash(i, 21) * 8, 1);
      x += 3 + hash(i, 22) * 3.4;
    }
    for (let x = -3, i = 0; x < w + 5; i++) {
      const away = clamp(this.far(x) / clearing);
      if (away > 0.34) this.fir(x, horizon + 2, (11 + hash(i, 31) * 9) * (0.55 + away * 0.8), 2);
      x += 6 + hash(i, 32) * 6;
    }
    for (const [x, tall] of [
      [-1, 1.02],
      [w, 0.94],
    ]) {
      if (this.far(x) > 50) this.fir(x, h + 5, h * tall, 3);
    }
  }

  fir(x, y, tall, tree) {
    const X = Math.trunc(x);
    for (let r = 0; r < tall; r++) {
      const wide = Math.floor((r % (4 + (r / tall) * 2.4)) * 0.55 + r * 0.2);
      for (let i = -wide; i <= wide; i++) this.dot(X + i, y - tall + r, TREES[tree], tree);
    }
    this.dot(X, y, TREES[tree], tree);
    this.dot(X, y + 1, TREES[tree], tree);
  }

  findRim() {
    // 모닥불 쪽을 보는 나무의 가장자리
    const { w, h, tree, spots } = this;
    const out = [];
    for (let y = 1; y < h; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const spot = spots.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
        if (tree[i] > 1 && tree[i + (x < spot ? 1 : -1)] < tree[i]) out.push({ x, y, near: tree[i] === 3 });
      }
    }
    return out;
  }

  sow() {
    // 풀포기
    const { w, h, horizon } = this;
    for (let i = 0; i < w / 7; i++) {
      const x = hash(i, 41) * w;
      const y = horizon + 3 + hash(i, 42) * (h - horizon - 4);
      this.dot(x, y, GRASS);
      this.dot(x + 1, y - 1, GRASS);
      this.dot(x + 2, y, GRASS);
    }
  }

  // ─────────────────────────── 불빛과 별: 매 장면

  /** 모닥불(Campfire)들을 spots의 같은 차례 자리에 놓고 그린다. 그림의 점들을 돌려준다 */
  paint(fires) {
    this.px.set(this.base);
    this.twinkle(fires[0].t);
    const lights = fires.map((fire, i) => lightOf(fire, this.spots[i]));
    this.lightGround(lights);
    this.lightTrees(lights);
    fires.forEach((fire, i) => this.place(fire, this.spots[i]));
    return this.px;
  }

  twinkle(t) {
    for (const { x, y, glow } of this.stars) {
      if (Math.sin(t * (0.6 + glow) + glow * 40) > -0.6) this.px[y * this.w + x] = STARS[glow > 0.8 ? 1 : 0];
    }
  }

  lightGround(lights) {
    // 네 겹의 납작한 타원
    const { w, h, horizon, foot, tree, px } = this;
    const on = lights.filter(s => s.glow > 0.1);
    for (let y = horizon + 1; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (tree[y * w + x]) continue;
        let best = -1;
        for (const s of on) {
          const e = Math.hypot((x - s.x) / s.wide, (y - foot) / s.deep);
          const ring = GLOW_TO.findLastIndex(to => e < to);
          best = Math.max(best, Math.min(ring, s.top));
        }
        if (best >= 0) px[y * w + x] = GLOW[best];
      }
    }
  }

  lightTrees(lights) {
    for (const { x, y, near } of this.rim) {
      for (const s of lights) {
        const e = Math.hypot(x - s.x, (y - this.foot + 16) * 1.1);
        if (e >= s.reach) continue;
        this.px[y * this.w + x] = BARK[near && e < s.reach * 0.7 ? 1 : 0];
        break;
      }
    }
  }

  place(fire, spot) {
    // 모닥불 그림을 덮는다. 그림자와 연기는 반투명하다
    const { w, h, px } = this;
    const left = spot - (GW >> 1);
    const top = this.foot - FLOOR - 1;
    fire.all.forEach((color, i) => {
      const x = left + (i % GW);
      const y = top + Math.floor(i / GW);
      if (!color || x < 0 || y < 0 || x >= w || y >= h) return;
      px[y * w + x] = over(color, px[y * w + x]);
    });
  }
}

function lightOf(fire, x) {
  // 불빛은 초당 여섯 번 흔들린다
  const L = Math.max(fire.L, fire.beast ? 0.8 : 0);
  const t = Math.floor(fire.t * 6) / 6;
  const waver = 0.5 + 0.3 * Math.sin(t * 7.3) * Math.sin(t * 3.1) + 0.2 * Math.sin(t * 1.7);
  const wide = (17 + 40 * L + waver * 2) * (0.4 + 0.6 * fire.glow);
  return {
    x,
    wide,
    deep: Math.max(3, wide * 0.27),
    reach: (14 + 70 * L + waver * 3) * fire.glow, // 나무에 닿는 거리
    glow: fire.glow,
    top: L < 0.05 ? 1 : 3, // 숯불은 가운데도 어둡다
  };
}

function over(color, under) {
  const a = (color >>> 24) / 255;
  if (a === 1) return color;
  let out = 0xff;
  for (const shift of [16, 8, 0]) {
    out = out * 256 + Math.round(((color >>> shift) & 255) * a + ((under >>> shift) & 255) * (1 - a));
  }
  return out;
}
