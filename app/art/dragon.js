// 용: 머리가 앞장서 불을 감고 오른 뒤, 위에서 좌우로 일렁이며 불을 뿜는다.
import { D, O, R, Y, art, band, curve, leaf, part, stamp } from './brush.js';
import { FLOOR, GH, GW, MX, clamp, ease, mix, noise } from './kit.js';

const { sin, cos } = Math;
const STEPS = 90; // 몸을 이루는 마디
const TURNS = Math.PI * 2 * 1.42; // 불을 감는 바퀴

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

export function dragon(beast, t) {
  const rise = ease(beast.age / 3);
  const roar = clamp(sin(t * 0.8 - 1.2) * 3 - 1.7) * (rise > 0.98 ? 1 : 0);
  const line = spine(rise, t);
  const last = line.length - 1;
  const runs = split(line);
  for (const ahead of [false, true]) {
    for (const run of runs) {
      if (run.ahead !== ahead || run.to - run.from < 1) continue;
      const a = ahead ? beast.front : beast.back;
      fins(a, line, run);
      trunk(a, line, run);
      if (ahead && run.from === 0 && run.to > 8) tailFire(a, line[0], t);
    }
  }
  const tip = line[last];
  const face = rise > 0.8 || tip[0] >= line[last - 3][0] ? 1 : -1;
  const a = tip[2] < 0 && rise < 0.8 ? beast.back : beast.front;
  beast.mouth = head(a, Math.round(tip[0]), Math.round(tip[1]), roar, t, face);
}

function spine(rise, t) {
  // 꼬리에서 머리까지 몸이 지나는 자리 [x, y, 깊이]. 깊이가 0 이상이면 불 앞이다
  const spin = 2.85 + 0.6 * sin(t * 0.7);
  const jx = MX - 5 + sin(t * 0.9) * 1.3; // 머리가 머무는 자리
  const jy = FLOOR - 33.5 + sin(t * 1.3) * 0.7;
  const last = Math.max(6, Math.round(STEPS * rise));
  return Array.from({ length: last + 1 }, (_, i) => {
    const s = i / STEPS;
    const turn = TURNS * s - spin;
    const wide = 5 + 12 * Math.pow(sin(Math.PI * clamp(s * 0.84 + 0.1)), 0.8);
    const neck = ease((s - 0.76) / 0.24);
    const depth = sin(turn);
    const pull = 0.5 * ease(1 - (last - i) / 20) * clamp((1 - rise) * 5); // 오르는 동안 머리 쪽은 가운데로 모인다
    const x = mix(MX - cos(turn) * wide, jx, neck);
    const y = mix(mix(FLOOR - 7, FLOOR - 36, s) + depth * wide * 0.22, jy, neck);
    return [mix(x, MX, pull), y, depth];
  });
}

function split(line) {
  // 불 앞과 뒤로 나뉜 토막
  const runs = [];
  let from = 0;
  for (let i = 1; i < line.length; i++) {
    const ahead = line[from][2] >= 0;
    if (line[i][2] >= 0 === ahead && i < line.length - 1) continue;
    runs.push({ from, to: i, ahead });
    from = i;
  }
  return runs;
}

const widthIn = run => s => {
  const v = mix(run.from / STEPS, run.to / STEPS, s);
  return mix(0.8, 3, ease(v * 2)) - ease((v - 0.84) * 6) * 0.5;
};

function fins(a, line, { from, to, ahead }) {
  // 등지느러미
  const wide = widthIn({ from, to });
  const s0 = from / STEPS;
  const s1 = to / STEPS;
  part(a, m => {
    for (let i = Math.ceil(from / 4) * 4; i < to; i += 4) {
      if (i < 8 || i + 2 >= line.length) continue;
      const [x, y] = line[i];
      const dx = line[i + 2][0] - x;
      const dy = line[i + 2][1] - y;
      const l = Math.hypot(dx, dy) || 1;
      const up = -dx / l > 0 ? -1 : 1; // 늘 위쪽으로 선다
      const nx = (dy / l) * up;
      const ny = (-dx / l) * up;
      const w = wide((i / STEPS - s0) / (s1 - s0 || 1));
      const fin = [
        [x + nx * w * 0.6, y + ny * w * 0.6],
        [x + nx * (w + 2.4) - dx * 0.5, y + ny * (w + 2.4) - dy * 0.5],
      ];
      band(
        m,
        fin,
        s => 1.5 * (1 - s) + 0.35,
        s => (ahead ? (s > 0.55 ? O : Y) : R),
      );
    }
  });
}

function trunk(a, line, run) {
  // 몸: 배는 마디진 노랑, 등은 빨강
  const { from, to, ahead } = run;
  const seg = line.slice(Math.max(0, from - 1), Math.min(line.length - 1, to + 1) + 1);
  const tone = (s, d) => {
    const v = mix(from / STEPS, to / STEPS, s) * 34;
    const i = clamp(Math.round(s * (seg.length - 1)), 0, seg.length - 2);
    const up = seg[i + 1][0] > seg[i][0] ? d : -d;
    if (!ahead) return up > 0.2 ? R : D;
    if (up > 0.34) return v % 1 < 0.3 ? R : Y;
    if (up < -0.55) return D;
    return noise(v * 0.9, up * 1.4 + 5) > 0.6 ? O : R;
  };
  part(a, m => band(m, seg, widthIn(run), tone, 4));
}

function tailFire(a, [x, y], t) {
  // 꼬리 끝 불꽃
  const w = sin(t * 3) * 0.8;
  const flames = [
    [-1, -0.4, 1],
    [-0.7, 0.5, 0.8],
    [-0.8, -1, 0.7],
  ];
  part(a, m => {
    for (const [u, v, l] of flames) {
      const line = curve(x, y, x + u * 2.6 * l, y + v * 2 * l + w * 0.5, x + u * 5 * l, y + v * 3.4 * l + w);
      band(m, line, leaf(1.3), s => (s < 0.4 ? Y : s < 0.7 ? O : R));
    }
  });
}

/** 용머리. face는 보는 쪽(1 오른쪽), 턱은 roar만큼 벌어진다. 불을 뿜는 동안에는 입의 자리를 돌려준다 */
function head(a, x, y, roar, t, face) {
  const X = v => x + v * face;
  mane(a, X, y, t);
  const open = Math.round(roar * 4);
  const top = y - 10 - Math.round(roar * 1.4);
  if (open) {
    for (let j = 0; j <= open; j++) {
      for (let i = 9; i < 19; i++) a[(top + 13 + j) * GW + X(i - 5)] = i < 11 ? R : D; // 입속
    }
  }
  if (roar > 0.5) breath(a, X(14), top + 13 + open / 2, face, clamp((roar - 0.5) * 2.4), t);
  stamp(a, JAW, X(open > 2 ? -5 : -4), top + 12 + open, face);
  stamp(a, SKULL, X(-5), top, face);
  whisker(a, X, 15, top + 8, -1, 0, t);
  if (!open) whisker(a, X, 14, top + 11, 1, 1.7, t);
  return roar > 0.5 ? [X(20), top + 12] : null;
}

function mane(a, X, y, t) {
  // 갈기
  for (let i = 0; i < 6; i++) {
    const w = sin(t * 2.8 + i * 0.9);
    const v = -5 + i * 2.5;
    const line = curve(
      X(1),
      y + v * 0.7,
      X(-4 - (i % 2) * 1.5),
      y + v * 0.9 - 1.5 + w * 0.4,
      X(-8 - (i % 3) * 1.4),
      y + v * 1.25 - 1 + w,
    );
    part(a, m => band(m, line, leaf(1.7), s => (s < 0.4 ? Y : s < 0.72 ? O : R)));
  }
}

function whisker(a, X, x, y, up, phase, t) {
  // 긴 수염
  for (let i = 0; i <= 26; i++) {
    const q = i / 26;
    const wx = Math.floor(X(x + 7 * sin(q * 2.5)) + 0.5);
    const wy = Math.floor(y + up * 7 * q * q + sin(q * 5 - t * 2.4 + phase) * 1.1 * q + 0.5);
    if (wx > 0 && wx < GW - 1 && wy > 0 && wy < GH && !a[wy * GW + wx]) a[wy * GW + wx] = R;
  }
}

function breath(a, x, y, face, k, t) {
  // 내뿜는 불길: 끝이 갈라져 흔들리는 세 겹
  const tongues = [
    [-3.4, 0.82, 1.5],
    [3, 0.74, 1.5],
    [0, 1, 2.7],
  ];
  part(a, m => {
    for (const [dy, l, w] of tongues) {
      const len = 17 * k * l * face;
      const z = sin(t * 9 + dy) * 1.1;
      const line = curve(x, y, x + len * 0.55, y + dy * 0.4 - 0.5, x + len, y + dy + z - 2 * k);
      const wide = s =>
        s < 0.6 ? 0.7 + s * w * 1.5 : (0.7 + 0.6 * w * 1.5) * Math.pow(clamp((1 - s) / 0.4), 0.75);
      const tone = (s, d) => {
        const far = Math.abs(d);
        if (far > 0.66 || s > 0.82) return R;
        return far > 0.34 || s > 0.62 ? O : Y;
      };
      band(m, line, wide, tone, 5);
    }
  });
}
