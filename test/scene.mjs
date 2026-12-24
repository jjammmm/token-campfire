// 모닥불 그림의 장면 전환과, 신호를 받아 불이 바뀌는 규칙을 시험한다
import { Campfire } from '../app/art/fire.js';
import { FLOOR, FOOT, GH, GW, OUTLINE, ink } from '../app/art/kit.js';
import { mini } from '../app/art/mini.js';
import { levelOf } from '../app/burn.js';
import { Hearth } from '../app/hearth.js';
import { DEFAULTS } from '../app/settings.js';
import { canvas } from '../scripts/kit.mjs';
import { check, result } from './kit.mjs';

const opaque = color => color >>> 24 === 255;

function burn(fire, seconds) {
  for (let i = 0; i < seconds * 24; i++) {
    fire.step(1 / 24);
    if (i % 6 === 0) fire.draw();
  }
  fire.draw();
}

/** 가장 높은 점이 있는 줄 */
const topOf = fire => Math.floor(fire.all.findIndex(opaque) / GW);

/** from줄부터 to줄 앞까지 칠해진 점의 수 */
const inked = (fire, from, to) => fire.all.subarray(from * GW, to * GW).filter(opaque).length;

// ─────────────────────────── 타고, 꺼지고, 재가 되고, 다시 피어나기
const fire = new Campfire(canvas(), 5);
fire.level = 1;
burn(fire, 8);
const big = fire.area();
fire.level = 0;
burn(fire, 8);
check(
  '토큰이 끊기면 불꽃이 사라지고 숯불만 남는다',
  [big > 350, fire.area() < 25, fire.glow > 0.9],
  [true, true, true],
);
fire.turn('out');
burn(fire, 40);
check(
  '꺼지면 불빛도 연기도 없고 화면이 쉰다',
  [fire.glow, fire.fume, fire.area(), fire.still, topOf(fire) < FLOOR - 20],
  [0, 0, 0, 2, true],
);
fire.turn('fire');
fire.level = 0.5;
burn(fire, 4);
check('다시 일하면 불이 붙는다', fire.area() > 70);
fire.level = 0;
fire.turn('ash');
burn(fire, 60);
check('재만 남는다', [fire.area(), topOf(fire) > FLOOR - 10, fire.still], [0, true, 2]);
fire.turn('fire', true);
burn(fire, 4);
check('한도가 풀리면 불사조가 난다', fire.beast?.kind, 'phoenix');
burn(fire, 14);
check('새 장작이 쌓인다', [fire.beast, fire.ash, topOf(fire) < FLOOR - 20], [null, 0, true]);
fire.turn('ash');
burn(fire, 12);
fire.turn('fire');
fire.level = 0.6;
burn(fire, 6);
check('한도 중에 토큰이 나오면 바로 새 장작에 불이 붙는다', [fire.beast, fire.area() > 70], [null, true]);

// ─────────────────────────── 용과 불사조
for (const [kind, name] of [
  ['dragon', '용이'],
  ['phoenix', '불사조가'],
]) {
  fire.become(kind);
  burn(fire, 6);
  const on = fire.beast?.kind;
  fire.beast.leave();
  burn(fire, 3);
  check(`${name} 나왔다가 불로 돌아온다`, [on, fire.beast], [kind, null]);
}
{
  fire.become('dragon');
  burn(fire, 5);
  fire.become('phoenix');
  burn(fire, 0.5);
  const mid = [fire.beast.kind, fire.beast.leaving];
  burn(fire, 2.5);
  check('용이 녹은 다음에 불사조가 나온다', [mid, fire.beast?.kind], [['dragon', true], 'phoenix']);
}
fire.release();
burn(fire, 3);
check('불사조가 떠나면 불만 남는다', fire.beast, null);
fire.become('dragon');
burn(fire, 3);
fire.become('phoenix');
fire.release();
burn(fire, 3);
check('바뀌는 도중에 떠나면 불사조는 나오지 않는다', fire.beast, null);

// ─────────────────────────── 말풍선의 자리
{
  fire.say = '15/s';
  fire.talk = true;
  fire.level = 0;
  burn(fire, 8);
  const above = inked(fire, 0, FLOOR - 24);
  fire.place(true);
  check('말풍선을 옮기는 순간에도 불이 비지 않는다', inked(fire, FLOOR - 20, FLOOR) > 300);
  burn(fire, 1);
  check(
    '말풍선을 아래에 두면 땅 밑에 뜨고 위는 비운다',
    [
      above > 100,
      fire.canvas.height,
      inked(fire, 0, FLOOR - 24),
      inked(fire, GH, GH + FOOT) > 100,
      fire.hit(GW >> 1, GH + 7),
    ],
    [true, GH + FOOT, 0, true, true],
  );
  fire.place(false);
  burn(fire, 1);
  check('다시 위로 옮기면 돌아온다', [fire.canvas.height, inked(fire, 0, FLOOR - 24) > 100], [GH, true]);
  fire.talk = false;
}

// ─────────────────────────── 거센 바람
{
  fire.level = levelOf(Infinity, 1);
  let sane = true;
  for (let i = 0; i < 60; i++) {
    fire.wind = Math.sin(i) * 1.2;
    if (i % 9 === 0) fire.toss(3);
    burn(fire, 1);
    const wild = fire.flow.back.some(heat => !(heat < 9));
    if (wild || fire.area() < 170 || fire.area() > GW * GH * 0.45) sane = false;
  }
  check('거센 바람에 오래 태워도 불이 터지거나 꺼지지 않는다', sane);
}

// ─────────────────────────── 메뉴 막대와 작업 표시줄의 작은 모닥불
{
  const edge = ink(OUTLINE);
  const sizes = [16, 18, 20, 24, 28]; // 화면 배율마다 쓰는 크기
  const looks = ['fire', 'out', 'ash'].flatMap(mood =>
    [0, 0.125, 0.5, 1].flatMap(level => Array.from({ length: 8 }, (_, t) => [level, t, mood])),
  );
  const good = n =>
    looks.every(look => {
      const px = mini(...look, n);
      const colors = new Set(px).size;
      // 둘레의 한 줄에는 외곽선만 있을 수 있다. 다른 색이 있으면 그림이 잘렸거나 반대쪽으로 넘어간 것이다
      const inside = px.every((color, i) => {
        const [x, y] = [i % n, Math.floor(i / n)];
        const rim = x === 0 || y === 0 || x === n - 1 || y === n - 1;
        return !rim || color === 0 || color === edge;
      });
      return inside && colors >= 4;
    });
  check('작은 모닥불은 어느 크기에서도 잘리지 않는다', sizes.filter(good), sizes);
}

// ─────────────────────────── 신호를 받아 사는 규칙 (Hearth)
{
  const need = { dragon: DEFAULTS.dragon, phoenix: DEFAULTS.phoenix };
  const make = (more, calm) => new Hearth(new Campfire(canvas(), 3), { ...DEFAULTS, need, ...more }, calm);
  const line = (...parts) => parts.join('\t');
  let now = performance.now();
  const live = (hearth, seconds) => {
    for (let i = 0; i < seconds * 24; i++) hearth.frame((now += 1000 / 24));
  };

  const quiet = make();
  quiet.hear(line('r', 'c', 0));
  quiet.hear(line('t', 1200));
  quiet.hear(line('n', 0));
  live(quiet, 1);
  check(
    '기록이 없으면 꺼진 불이고, 까닭을 알려 준다',
    [quiet.fire.mood, quiet.fire.say, quiet.burner.today, quiet.notice],
    ['out', 'zzz', 1200, '아직 AI가 일한 기록이 없어요'],
  );
  quiet.hear(line('g', 1, 'c'));
  live(quiet, 3);
  const lit = [quiet.fire.mood, quiet.burner.rate > 30, quiet.notice];
  check('요청하면 불이 붙는다', lit, ['fire', true, '']);

  const tired = make();
  tired.hear(line('l', 'c', Math.floor(Date.now() / 1000) + 7200));
  tired.hear(line('g', 1, 'c'));
  live(tired, 2);
  check(
    '한도를 다 쓴 AI에게 말을 걸어도 재 그대로다',
    [tired.fire.mood, /^⌛(2h 0|1h 59)m$/.test(tired.fire.say)],
    ['ash', true],
  );
  tired.hear(line('u', 2, 'x', 3000));
  live(tired, 2);
  check('다른 AI가 토큰을 쓰면 탄다', [tired.fire.mood, tired.burner.rate > 100], ['fire', true]);

  const still = make({ pin: false }, () => true);
  still.hear(line('g', 1, 'c'));
  still.hear(line('u', 1, 'c', 30000));
  let drawn = 0;
  for (let i = 0; i < 6 * 24; i++) drawn += still.frame((now += 1000 / 24));
  check(
    '움직임을 줄인 컴퓨터에서는 1.5초마다 한 장면씩 넘기고, 장작을 던지거나 변신하지 않는다',
    [drawn, still.spirit.flow > need.phoenix, still.fire.beast, still.fire.sticks.length],
    [4, true, null, 0],
  );
  const { t, pop } = still.fire;
  still.settings.pin = true;
  live(still, 1 / 24);
  check('그때도 숫자는 바로 뜨고, 불은 제때 넘어간다', [pop, still.fire.pop, still.fire.t], [0, 1, t]);

  const show = make();
  show.show('big');
  live(show, 6);
  const most = [show.fire.level, show.fire.say];
  live(show, 9);
  check(
    '가장 큰 불을 미리 보고 돌아온다',
    [most, show.fire.level],
    [[levelOf(1, 1), `${DEFAULTS.full}/s`], 0],
  );
}

process.exit(result.bad ? 1 : 0);
