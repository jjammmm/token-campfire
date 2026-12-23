// 불과 변신: 신호에 따라 타는 불, 말풍선과 메뉴 막대의 숫자, 한 장 계산에 드는 시간, 불사조와 용
import { answer, ask } from '../fake.mjs';
import { check, until, wait } from '../kit.mjs';
import { mouse, pick, run, seen, write } from './kit.mjs';

const menu = (...names) => pick(seen.menu, ...names);
const RATE = /^ [\d.]+k?\/s$/;

// 불을 계산하고 그리는 데 걸린 시간을 한 장마다 costs에 적는다
const STOPWATCH = `{
  const { fire } = hearth;
  const step = fire.step.bind(fire);
  const draw = fire.draw.bind(fire);
  let busy = 0;
  window.costs = [];
  fire.step = dt => { const t = performance.now(); step(dt); busy += performance.now() - t; };
  fire.draw = dt => { const t = performance.now(); draw(dt); costs.push(busy + performance.now() - t); busy = 0; };
} 0`;

run(async pet => {
  check('기록이 없으면 꺼진 불', (await pet.when(s => s.mood === 'out')).say, 'zzz');
  write(ask('안녕'));
  check('요청하면 불이 붙는다', !!(await pet.when(s => s.mood === 'fire' && s.area > 12)));
  write(answer('a', 4000, 'tool_use'));
  check('토큰이 오면 커진다', !!(await pet.when(s => s.area > 350)));
  check('메뉴 막대에 속도가 뜬다', await until(() => RATE.test(seen.title)));

  await pet.js(STOPWATCH);
  await wait(4000);
  const costs = (await pet.js('costs')).sort((a, b) => a - b);
  const [usual, slow] = [0.5, 0.95].map(k => costs[Math.floor(costs.length * k)]);
  const fps = costs.length / 4;
  // 맥이 한가하면 느린 속도로 돌아 두세 배로 재진다. 5ms여도 한 코어의 12%다
  check(
    `큰 불 한 장 계산: 보통 ${usual.toFixed(1)}ms, 느릴 때 ${slow.toFixed(1)}ms, 초당 ${fps.toFixed(0)}장`,
    usual < 5 && fps > 20,
  );

  // ─────────────────────────── 숫자
  check('숫자는 늘 떠 있다', (await pet.state()).pop, 1);
  menu('말풍선 숫자', '마우스').click();
  mouse(pet.win, 'mouseMove', [6, 6]);
  check('마우스를 올렸을 때만: 평소에는 숨는다', !!(await pet.when(s => s.pop === 0)));
  mouse(pet.win, 'mouseMove', pet.coal());
  check('마우스를 올렸을 때만: 올리면 뜬다', !!(await pet.when(s => s.pop === 1)));
  menu('말풍선 숫자', '항상').click();
  menu('메뉴 막대 숫자', '숨기기').click();
  await until(() => seen.title === '');
  await wait(700);
  check(
    '메뉴 막대 숫자를 끄면 불이 타도 아이콘만 남는다',
    [seen.title, seen.tray.getBounds().width > 10, (await pet.state()).rate > 0],
    ['', true, true],
  );
  menu('메뉴 막대 숫자', '보이기').click();
  check('다시 켜면 속도가 뜬다', await until(() => RATE.test(seen.title)));

  // ─────────────────────────── 변신
  await pet.js('hearth.spirit.flow = hearth.settings.phoenix * 1.2');
  check('불사조의 기준을 넘으면 불사조', !!(await pet.when(s => s.beast === 'phoenix')));
  await pet.js('hearth.spirit.flow = hearth.settings.dragon * 1.1');
  check('용의 기준을 넘으면 용으로 바뀐다', !!(await pet.when(s => s.beast === 'dragon')));
});
