// 장작의 모양: 세모꼴로 세운 다섯 개, 던져 넣는 장작, 불이 나는 자리
import { CX, GY, sx, sy } from './flow.js';
import { FLOOR, GH, GW, MX, clamp, hash, noise } from './kit.js';

// 장작 점의 종류: 0~3 나무껍질(어두움→밝음), 4~6 잘린 면, 9 외곽선
export const FACE = 4;
export const EDGE = 9;

// ─────────────────────────── 장작 다섯 개: 바깥 끝은 땅에, 안쪽 끝은 가운데 위에서 만난다
// 바깥 끝 x·y, 안쪽 끝 x·y(땅에서 잰 높이), 굵기, 앞에 있는지, 무늬 번호, 안쪽 끝도 잘린 면이 보이는지
const SHAPE = [
  { ax: 33, ay: -8, bx: 25.5, by: -22, r: 2.2, front: 0, seed: 11, cap: 1 },
  { ax: 15.5, ay: -5.5, bx: 33.5, by: -15, r: 2.3, front: 0, seed: 23 },
  { ax: 42.9, ay: -5.5, bx: 24.9, by: -15, r: 2.3, front: 0, seed: 37 },
  { ax: 20.4, ay: -0.7, bx: 31.4, by: -16.7, r: 2.4, front: 1, seed: 5 },
  { ax: 38, ay: -0.7, bx: 27, by: -16.7, r: 2.4, front: 1, seed: 17 },
];
export const LOGS = SHAPE.map((o, id) => makeLog({ ...o, ay: o.ay + FLOOR, by: o.by + FLOOR }, id));

function makeLog(o, id) {
  const len = Math.hypot(o.bx - o.ax, o.by - o.ay);
  const ux = (o.bx - o.ax) / len;
  const uy = (o.by - o.ay) / len;
  // 법선은 위쪽을 본다
  const nx = ux > 0 ? uy : -uy;
  const ny = ux > 0 ? -ux : ux;
  const at = (x, y) => {
    const px = x + 0.5 - o.ax;
    const py = y + 0.5 - o.ay;
    const s = px * ux + py * uy; // 길이 방향
    const n = (px * nx + py * ny) / o.r; // 굵기 방향 -1~1
    if (Math.abs(n) > 1) return null;
    const near = Math.hypot(s / 1.35, n);
    const far = o.cap ? Math.hypot((s - len) / 1.2, n) : 9;
    if ((s < 0 && near > 1) || (s > len && far > 1)) return null;
    if (near <= 1 || far <= 1) {
      return { s, n, tone: FACE + (Math.min(near, far) < 0.42 ? 0 : n < -0.35 ? 2 : 1) };
    }
    const row = Math.floor((n + 1) * 1.6);
    const mark = hash(Math.floor((s + row * 1.7) / 2.7), row + o.seed);
    return { s, n, tone: n > 0.34 ? (mark > 0.72 ? 3 : 2) : n > -0.42 ? (mark > 0.7 ? 0 : 1) : 0 };
  };
  const dots = [];
  for (let y = FLOOR - 30; y < GH; y++) {
    for (let x = 8; x < GW - 8; x++) {
      const c = at(x, y);
      const near = 1 - Math.hypot((x - MX) * 0.92, y - FLOOR + 13) / 14.4;
      if (c) {
        const rough = (noise(x * 0.45 + o.seed, y * 0.45) - 0.5) * 0.42;
        const vein = noise(c.s * 0.55 + o.seed * 3, c.n * 1.1 + 7);
        dots.push({ x, y, near, n: c.n, tone: c.tone, rough, vein });
      } else if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) {
        dots.push({ x, y, near, tone: EDGE });
      }
    }
  }
  return { ...o, id, len, ux, uy, nx, ny, dots };
}

// ─────────────────────────── 불이 나는 자리: 통나무 윗면과 틈, 가운데 숯 (계산 칸)
// e는 가운데에 가까운 정도, w는 뜨거운 정도, bed는 숯 바닥인지
export const SITES = makeSites();
export const LICKS = SITES.filter(s => !s.bed && s.e > 0.62); // 숯불일 때 가끔 잔불이 날름거리는 자리

function makeSites() {
  const out = [];
  let id = 0;
  const near = (x, y) => clamp(1.08 - Math.hypot((x - CX) * 0.92, (y - GY + 9) * 0.8) / 40);
  for (const o of LOGS) {
    for (let s = 1.8; s < o.len - 0.4; s += 0.64) {
      const r = o.r + 0.1;
      const x = sx(o.ax + o.ux * s + o.nx * r);
      const y = sy(o.ay + o.uy * s + o.ny * r);
      out.push({ x, y, e: near(x, y), w: o.front ? 0.74 : 0.92, front: o.front, id: id++ });
    }
    id += 9;
  }
  for (let x = -25; x <= 25; x += 1.6) {
    const far = Math.abs(x);
    out.push({ x: CX + x, y: GY - 6 + far * 0.14, e: 1.1 - far / 34, w: 1.06, front: 0, bed: 1, id: id++ });
  }
  return out;
}

// ─────────────────────────── 던져 넣는 장작: 크기 셋을 열여섯 방향으로 미리 그려 두고, 돌아가는 동안 갈아 끼운다
// [가로 밀기, 세로 밀기, 반지름, 길이]. 어느 방향이든 두께가 고르게 보이는 값이다 (0°, 26°, 45°, 63°, 90°)
const STICK = [
  [
    [0, 0, 1.75, 7],
    [0.5, 0, 1.6, 7],
    [0.5, 0.5, 1.5, 7],
    [0, 0.5, 1.6, 7],
    [0, 0, 1.75, 7],
  ],
  [
    [0, 0, 1.75, 9],
    [0, 0, 1.65, 9],
    [0, 0, 1.45, 9],
    [0, 0, 1.65, 9],
    [0, 0, 1.75, 9],
  ],
  [
    [0, 0.5, 2.3, 11],
    [0.5, 0, 2.05, 11],
    [0, 0.5, 1.85, 11],
    [0, 0.5, 2.05, 11],
    [0.5, 0.5, 2.25, 11],
  ],
];
const TURN = [0, Math.atan(0.5), Math.PI / 4, Math.atan(2), Math.PI / 2];
export const STICKS = STICK.map(kinds => Array.from({ length: 16 }, (_, k) => makeStick(kinds, k)));

function makeStick(kinds, k) {
  const half = k % 8;
  const flip = half > 4;
  const turn = flip ? 8 - half : half;
  const [ox, oy, r, len] = kinds[turn];
  const ux = Math.cos(TURN[turn]);
  const uy = Math.sin(TURN[turn]);
  const end = k < 8 !== flip ? 1 : -1;
  const up = half === 4 ? -1 : 1;
  const at = (x, y) => {
    const X = (flip ? -x : x) + ox;
    const Y = y + oy;
    const s = X * ux + Y * uy;
    const n = (X * uy - Y * ux) * up;
    if (Math.abs(s) > len / 2 || Math.abs(n) > r) return -1;
    if (Math.abs(s) > len / 2 - 0.9 && Math.abs(n) > r - 0.75) return -1;
    if (s * end > len / 2 - 1.6) {
      return FACE + (len > 10 && Math.abs(n) < 0.8 && s * end < len / 2 - 0.4 ? 0 : 1);
    }
    if (s * end < 1.1 - len / 2) return FACE;
    if (n > r * 0.3) return Math.abs(s * end + 1) < 1.3 ? 3 : 2;
    return n > -r * 0.35 && !(Math.abs(s * end - 0.6) < 1) ? 1 : 0;
  };
  const out = [];
  for (let y = -9; y <= 9; y++) {
    for (let x = -9; x <= 9; x++) {
      const c = at(x, y);
      if (c >= 0) out.push([x, y, c]);
      else if (at(x - 1, y) >= 0 || at(x + 1, y) >= 0 || at(x, y - 1) >= 0 || at(x, y + 1) >= 0) {
        out.push([x, y, EDGE]);
      }
    }
  }
  return out;
}
