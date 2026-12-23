// Codex의 기록: 시작과 끝, 옛 형식과 새 형식의 토큰, 파일을 열어 둔 채로 적을 때, 도구, 한도
import fs from 'node:fs';
import { wait } from '../kit.mjs';
import { add, codex as line, count, event, now, sec } from '../fake.mjs';
import { EARLIER, group } from './kit.mjs';

const idle = ({ codex }) =>
  add(codex, line('session_meta', { id: 'a' }, EARLIER), event('task_complete', EARLIER));

await Promise.all([
  group(
    'Codex: 시작과 끝, 토큰',
    ({ codex }) =>
      add(
        codex,
        line('session_meta', { id: 'a' }, EARLIER),
        count(500, 250, { t: EARLIER }),
        event('task_complete', EARLIER),
      ),
    async bench => {
      const { codex } = bench;
      await bench.write('요청 → 시작', codex, event('task_started'), 'g');
      await bench.write('토큰', codex, count(900, 333), 'u:333 w');
      await bench.write('같은 합계가 또 오면 무시', codex, count(900, 333), '');
      await bench.write('끝', codex, event('task_complete'), 'i');
      const t = now();
      const usage = { input_tokens: 10, output_tokens: 210, total_tokens: 220 };
      add(
        bench.at('.codex/sessions/2026/12/22/rollout-b.jsonl'),
        line('session_meta', { id: 'b' }),
        count(50, 5000, { t: t - 500e3 }),
        event('user_message'),
        line('token_usage_record', { response_id: 'r1', usage }),
        count(60, 210),
      );
      await wait(4200);
      bench.check('실행 중 새로 생긴 새 형식 파일', bench.seen(t), 'g u:210 w');
    },
  ),

  group(
    'Codex: 오래된 대화를 이어서 할 때',
    ({ codex }) => {
      const longAgo = EARLIER - 30 * 864e5;
      add(codex, line('session_meta', { id: 'a' }, longAgo), count(500, 250, { t: longAgo }));
      fs.utimesSync(codex, sec(longAgo), sec(longAgo));
    },
    async bench => {
      // Codex는 파일을 닫지 않고 계속 적는다. 윈도우에서는 그동안 고친 시각이 늦게 바뀔 수 있다
      const file = fs.openSync(bench.codex, 'a');
      const write = (...lines) => fs.writeSync(file, lines.map(v => `${JSON.stringify(v)}\n`).join(''));
      const from = now();
      write(event('user_message'), count(900, 333));
      await wait(4200);
      bench.check('열어 둔 채로 적은 옛 파일을 찾아낸다', bench.seen(from), 'g u:333 w');
      await bench.act('그 뒤에 적는 것도 바로 안다', () => write(count(950, 44)), 'u:44');
      fs.closeSync(file);
    },
  ),

  group('Codex: 도구 여러 개를 한꺼번에', idle, async bench => {
    const { codex } = bench;
    const tool = (id, type = 'function_call') =>
      line('response_item', { type, status: 'completed', call_id: id });
    const output = id => tool(id, 'function_call_output');
    await bench.write('요청', codex, event('task_started'), 'g');
    add(codex, tool('p'), tool('q'));
    await bench.write('도구 둘', codex, count(70, 60), 'u:60 w');
    await bench.write('하나가 끝나도 실행 중', codex, output('q'), '');
    await bench.write('모두 끝나면 시작', codex, output('p'), 'g');
  }),

  group('Codex: 한도를 다 썼을 때', idle, async bench => {
    const { codex } = bench;
    const reset = sec(now()) + 7200;
    await bench.write('요청', codex, event('task_started'), 'g');
    await bench.write(
      '5시간 한도 100%',
      codex,
      count(900, 40, { used: [100, 60], reset }),
      `u:40 w l:x:${reset}`,
    );
    await bench.write(
      '주간 한도 100%',
      codex,
      count(950, 30, { used: [100, 100], reset }),
      `u:30 l:x:${reset + 9e4}`,
    );
  }),
]);
