// 네 AI를 함께 볼 때
import { Talk, add, ask, codex as record, event, gemini as say } from '../fake.mjs';
import { EARLIER, group } from './kit.mjs';

await Promise.all([
  group(
    '답을 못 받은 옛 요청이 남아 있을 때',
    bench => {
      add(bench.claude, ask('부탁', EARLIER));
      add(bench.codex, record('session_meta', { id: 'a' }, EARLIER), event('task_started', EARLIER));
      add(bench.gemini, say('user', 'q1', '부탁', {}, EARLIER));
      bench.talk = new Talk(bench.at('.gemini/antigravity/conversations/a.db'));
      bench.talk.step(0, 14, 3, { t: EARLIER });
    },
    async bench => {
      await bench.write('Claude의 새 요청에 불이 붙는다', bench.claude, ask('다시 부탁'), 'g');
      await bench.write('Codex도', bench.codex, event('task_started'), 'g');
      await bench.write('Gemini CLI도', bench.gemini, say('user', 'q2', '다시'), 'g');
      await bench.act('Antigravity도', () => bench.talk.step(1, 14, 3), 'g');
      bench.talk.close();
    },
  ),

  group(
    '기록이 없는 컴퓨터',
    () => {},
    async bench => {
      const found = bench.signals.filter(([, kind]) => kind === 'r').map(([, , ai, on]) => ai + on);
      bench.check('마지막으로 일한 시각이 없다', bench.first('n'), '0');
      bench.check('오늘 합계는 0', bench.first('t'), '0');
      bench.check('어떤 도구의 기록이 있는지', found.join(' '), 'x1 c1 g0 a0');
    },
  ),
]);
