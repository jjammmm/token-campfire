// 한도와 쉬는 불: 다 쓰면 재, 풀리면 불사조, 오래 쉬면 꺼진 불
import { answer, ask, notice } from '../fake.mjs';
import { check, until, wait } from '../kit.mjs';
import { barText, pick, run, seen, write } from './kit.mjs';

const calm = 'hearth.burner.clear(); hearth.burner.rate = 0';

run(async pet => {
  write(ask('안녕'), answer('a', 4000, 'tool_use'));
  await pet.when(s => s.area > 350);
  const reset = Math.floor(Date.now() / 1000) + 7200;
  write(answer('b', 30, 'end_turn'), notice(`Claude AI usage limit reached|${reset}`));
  await wait(1000);
  check('마지막 토큰까지 태우고 나서', (await pet.state()).mood, 'fire');
  await pet.js(calm);
  check('한도를 다 쓰면 재가 된다', !!(await pet.when(s => s.mood === 'ash')));
  check('재 위에 남은 시간이 뜬다', !!(await pet.when(s => /^⌛(2h 0|1h 59)m$/.test(s.say))));
  check('메뉴 막대에도 남은 시간', await until(() => /^(2h 0|1h 59)m$/.test(barText())));
  const was = await pet.js('hearth.spirit.flow');
  await wait(500);
  check(
    '재일 때도 평균은 내려가서 한도가 풀리자마자 용이 나오지 않는다',
    (await pet.js('hearth.spirit.flow')) < was,
  );
  write(ask('더 해줘'));
  await wait(1200);
  check('한도 중에 말을 걸어도 재 그대로', (await pet.state()).mood, 'ash');

  // 시계를 앞으로 돌린다
  await pet.js(`{ const real = Date.now; window.skip = 7201e3; Date.now = () => real() + skip; } 0`);
  check('풀리면 재에서 불사조가 난다', (await pet.when(s => s.beast)).beast, 'phoenix');
  await pet.js('skip += 5.01 * 3600e3');
  check('5시간 쉬면 꺼진다', (await pet.when(s => s.mood === 'out')).say, 'zzz');
  pick(seen.menu, '장면 미리 보기', '용').click();
  check(
    '꺼진 상태에서도 용을 미리 볼 수 있다',
    !!(await pet.when(s => s.beast === 'dragon' && s.mood === 'fire' && s.area > 25)),
  );
});
