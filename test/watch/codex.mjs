// Codex의 기록: 시작과 끝, 옛 형식과 새 형식의 토큰, 도구, 한도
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
