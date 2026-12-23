// Gemini CLI와 Antigravity: 기록 폴더가 없던 컴퓨터에서 두 도구를 쓰기 시작한다
import path from 'node:path';
import { Talk, add, gemini, tokens } from '../fake.mjs';
import { check, until } from '../kit.mjs';
import { home, pick, run, seen } from './kit.mjs';

const session = path.join(home, '.gemini/tmp/p/chats/session-1.jsonl');

run(
  async pet => {
    const notice = `document.getElementById('notice')`;
    const lit = async (name, more) =>
      check(name, !!(await pet.when(s => s.mood === 'fire' && s.area > more)));
    const calm = async () => {
      await pet.js('hearth.burner.clear(); hearth.burner.rate = 0');
      await pet.when(s => s.area < 12);
    };
    check(
      '아무 기록도 없으면 알려 준다',
      await until(() => pet.js(`${notice}.hidden ? '' : ${notice}.textContent`)),
      '아직 AI가 일한 기록이 없어요',
    );
    const wide = await pet.js('innerWidth');
    pick(seen.menu, '크기', '작게').click();
    await until(async () => (await pet.js('innerWidth')) < wide);
    check(
      '가장 작은 크기에서도 글이 잘리거나 장작을 가리지 않는다',
      await pet.js(`((text, box) =>
        text.scrollWidth <= text.clientWidth && box.left >= 0 && box.right <= innerWidth &&
        box.top >= 0 && box.bottom <= innerHeight / 2
      )(${notice}, ${notice}.getBoundingClientRect())`),
    );
    pick(seen.menu, '크기', '보통').click();

    const talk = new Talk(path.join(home, '.gemini/antigravity/conversations/a.db'));
    talk.step(0, 14, 3);
    await lit('Antigravity에 요청하면 불이 붙는다', 12);
    check('알림이 사라진다', await until(() => pet.js(`${notice}.hidden`)));
    talk.all(t => t.step(1, 15, 3).spent(0, 1, 1000, 3000));
    await lit('Antigravity의 토큰이 오면 커진다', 350);
    await calm();

    add(session, { sessionId: 's' }, gemini('user', 'q', [{ text: '안녕' }]));
    await lit('Gemini CLI에 요청하면 불이 붙는다', 12);
    add(session, gemini('gemini', 'm', '네', tokens(3000, 1000)));
    await lit('Gemini CLI의 토큰이 오면 커진다', 350);
    check('오늘 쓴 토큰에 둘 다 들어간다', await until(() => seen.menu.items[0].label === '오늘 8k 토큰'));
    await calm();

    talk.all(t =>
      t.step(2, 14, 3).step(3, 17, 3, { source: 5, error: 'Individual quota reached. Resets in 2h0m0s.' }),
    );
    const ash = await pet.when(s => s.mood === 'ash');
    check('Antigravity의 한도를 다 쓰면 재가 된다', ash.say, '⌛2h 0m');
    add(session, gemini('user', 'q2', [{ text: '이어서' }]));
    await lit('그동안 다른 AI가 일하면 불이 탄다', 12);
    talk.close();
  },
  { claude: false },
);
