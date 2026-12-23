// 불사조: 정면으로 날개를 펼치고, 짧은 꼬리 넷이 장작 위로 늘어진다.
import { O, R, Y, art, band, curve, leaf, part, stamp } from './brush.js';
import { FLOOR, MX, clamp, ease, mix } from './kit.js';

const { sin, cos } = Math;
const RAD = Math.PI / 180;

const HEAD = art(`
.....KKKKK...
...KKYYYYYKK.
..KYYYYYYYYYK
.KKKKYYYYYYYK
KOOKWKYYYYYOK
KOOOYYYYYYOOK
KOKKOYYYYYOK.
.K..KKYYYYOK.
......KYYYOK.`);

// 꼬리: 벌어지는 폭, 길이
const TAILS = [
  [-21, 13],
  [21, 13.5],
  [-12, 19],
  [12.5, 19],
];

export function phoenix(beast, t) {
  const a = beast.front;
  const grow = ease(beast.age / 1.5);
  const open = ease((beast.age - 0.7) / 1.3);
  const beat = (t * Math.PI * 2) / 1.7;
  // 날갯짓은 어깨에서 손목, 깃 끝으로 조금씩 늦게 전해진다
  const flap = [sin(beat), sin(beat - 0.55), sin(beat - 1.15)];
  const x = MX;
  const y = mix(FLOOR - 10, FLOOR - 26, grow) + 1.3 * cos(beat - 0.3) * grow;
  TAILS.forEach(([dx, len], id) => tail(a, x, y, dx, len, id, grow, t));
  for (const side of [-1, 1]) wing(a, x + side * 3, y - 5, side, flap, open, grow, t);
  const hx = Math.round(x - 7 + sin(t * 0.9) * 0.7);
  const hy = Math.round(y - 19 + flap[1] * 0.6);
  crest(a, hx, hy, t);
  part(a, m => body(m, x, y, hx, hy));
  stamp(a, HEAD, hx, hy);
}

function tail(a, x, y, dx, len, id, grow, t) {
  // 양옆으로 늘어지다 끝에 불꽃 방울이 달린다
  const at = u => {
    const q = u * grow;
    return [
      x + dx * Math.pow(q, 0.9) + sin(q * 4.6 - t * 2.2 + id * 1.3) * 1.6 * q,
      y + 5 + len * (1.9 * q - 0.95 * q * q) + sin(q * 4 - t * 1.8 + id) * 1.2 * q,
    ];
  };
  const line = Array.from({ length: 13 }, (_, i) => at(i / 12));
  const wide = s =>
    s < 0.66 ? mix(1.3, 0.8, s) : 2.7 * Math.pow(sin(Math.PI * clamp((s - 0.62) / 0.4)), 0.75);
  const tone = (s, d) => {
    if (s < 0.66) return s < 0.3 ? Y : O;
    if (Math.abs(d) > 0.62) return R;
    return Math.abs(d) > 0.3 || s < 0.76 ? O : Y;
  };
  part(a, m => band(m, line, wide, tone));
}

function crest(a, hx, hy, t) {
  // 볏
  for (let i = 0; i < 3; i++) {
    const u = sin(t * 2.6 + i * 1.1);
    const line = curve(
      hx + 6 + i * 1.6,
      hy + 2 + i,
      hx + 8 + i * 2.6,
      hy - 3 + i * 2 + u * 0.5,
      hx + 11 + i * 2.6 + u * 0.6,
      hy - 5.5 + i * 3.4 + u,
    );
    part(a, m => band(m, line, leaf(1.5), s => (s < 0.45 ? Y : s < 0.72 ? O : R)));
  }
}

function body(m, x, y, hx, hy) {
  const neck = curve(x + 0.4, y - 4, x + 3.4, y - 9, hx + 8.4, hy + 7);
  band(
    m,
    neck,
    s => mix(3, 1.9, s),
    (s, d) => (d > 0.5 ? O : Y),
    4,
  );
  const chest = curve(x, y + 8, x - 0.4, y + 1, x + 0.4, y - 7);
  const wide = s => 0.6 + 4 * Math.pow(sin(Math.PI * clamp(0.04 + s * 0.82)), 0.9);
  const tone = (s, d) => {
    const far = Math.abs(d);
    if (s < 0.24 || d > 0.6 || (far > 0.72 && s < 0.7)) return O;
    const scale = Math.floor(s * 9 + far * 1.2) & 1; // 가슴의 비늘깃
    return s < 0.7 && scale && far < 0.62 && far > 0.2 ? O : Y;
  };
  band(m, chest, wide, tone, 5);
}

function wing(a, x, y, side, [shoulder, wrist, tip], open, grow, t) {
  const dir = (deg, len) => [side * cos(deg * RAD) * len, -sin(deg * RAD) * len];
  const fold = 1 - open;
  const a1 = mix(28 + 18 * shoulder, 78, fold);
  const a2 = mix(42 + 24 * wrist, 96, fold);
  const a3 = mix(15 + 30 * tip, 88, fold);
  const z = 0.35 + 0.65 * grow;
  const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
  const S = [x, y]; // 어깨, 팔꿈치, 손목, 날개 끝
  const E = add(S, dir(a1, 5.2 * z));
  const W = add(E, dir(a2, 5.6 * z));
  const T = add(W, dir(a3, 3.4 * z));
  const between = (p, q, u) => [mix(p[0], q[0], u), mix(p[1], q[1], u)];

  const plume = (m, [px, py], deg, len, w, cut, id) => {
    // 깃 하나. cut은 노랑 → 주황, 주황 → 빨강으로 바뀌는 자리
    const [dx, dy] = dir(deg, len * z);
    const l = 1 + 0.08 * sin(t * 3.4 + id * 1.9);
    const sag = ((1.6 - 2.8 * tip) * len) / 14;
    const line = curve(px, py, px + dx * 0.5, py + dy * 0.5 - sag * 0.3, px + dx * l, py + dy * l + sag, 5);
    const tone = (s, d) => {
      if (s > cut[1]) return R;
      if (d * side > 0.42 && s > cut[0] * 0.8) return s > cut[0] ? R : O;
      return s > cut[0] ? O : Y;
    };
    band(m, line, leaf(w), tone);
  };

  part(a, m => {
    // 큰 깃: 안쪽부터 바깥으로
    for (let i = 0; i < 4; i++) {
      const u = i / 3;
      const [px, py] = between(S, E, u);
      plume(m, [px, py + 0.5], mix(-84, -54, u) + 10 * wrist, mix(6.5, 9, u), 1.7, [0.3, 0.66], i);
    }
    for (let i = 0; i < 4; i++) {
      const u = i / 3;
      const deg = mix(-48, -18, u) + 14 * tip * u;
      plume(m, between(E, W, u), deg, mix(9.5, 11.5, u), 1.75, [0.34, 0.68], i + 7);
    }
    for (let i = 0; i < 5; i++) {
      const u = i / 4;
      const deg = mix(-4, 72, u) + (a3 - 24) * 0.8;
      const len = mix(12.5, 11, u) + 1.6 * sin(u * Math.PI);
      plume(m, between(W, T, u), deg, len, 1.7, [0.38, 0.7], i + 14);
    }
  });
  part(a, m => {
    // 덮깃과 팔
    for (let i = 0; i < 5; i++) {
      const u = i / 4;
      const from = u < 0.5 ? between(S, E, u * 2) : between(E, W, u * 2 - 1);
      plume(m, from, mix(-70, 20, u) + (a2 - 52) * 0.5, mix(4, 6, u), 1.6, [0.62, 2], i + 22);
    }
    band(
      m,
      [S, E, W, T],
      s => mix(1.6, 1, s),
      () => Y,
    );
  });
}
