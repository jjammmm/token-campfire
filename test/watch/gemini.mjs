// Gemini CLI의 기록: 시작과 끝, 토큰, 도구, 도우미, 한도
import { wait } from '../kit.mjs';
import { add, calls, gemini as line, iso, now, sec, tokens } from '../fake.mjs';
import { EARLIER, YESTERDAY, group } from './kit.mjs';

await Promise.all([
  group(
    'Gemini CLI: 시작과 끝, 토큰, 도구',
    ({ gemini }) =>
      add(
        gemini,
        { sessionId: 'abc', projectHash: 'p', startTime: iso(YESTERDAY), kind: 'main' },
        line('gemini', 'm0', '어제 것', tokens(5000), YESTERDAY),
        line('user', 'q1', [{ text: '고쳐줘' }], {}, EARLIER),
        line('gemini', 'm1', '네', tokens(100, 20), EARLIER),
        { $set: { lastUpdated: iso(EARLIER) } },
        line('gemini', 'm1', '네', { ...tokens(100, 20), ...calls(['success'], EARLIER) }, EARLIER),
        { $set: { messages: [line('gemini', 'm9', '묶음', tokens(9999), EARLIER)] } },
      ),
    async bench => {
      const { gemini } = bench;
      const reply = (...states) => ({ ...tokens(300, 200), ...(states.length && calls(states)) });
      bench.check('시작할 때 오늘 합계 (생각한 토큰도 센다)', bench.first('t'), '120');
      bench.check('시작할 때 마지막으로 일한 시각', bench.first('n'), String(sec(EARLIER)));
      await bench.write(
        '켤 때 스스로 적는 줄은 무시',
        gemini,
        line('user', 'env', [{ text: '<session_context>\n오늘은' }]),
        '',
      );
      await bench.write('요청 → 시작', gemini, line('user', 'q2', [{ text: '다음 일' }]), 'g');
      await bench.write('응답', gemini, line('gemini', 'm2', '해 볼게요', reply()), 'u:500 i');
      await bench.write(
        '도구를 부른다',
        gemini,
        line('gemini', 'm2', '해 볼게요', reply('scheduled', 'scheduled')),
        'w',
      );
      await bench.write(
        '도구가 끝나도 토큰을 다시 세지 않는다',
        gemini,
        line('gemini', 'm2', '해 볼게요', reply('success', 'error')),
        '',
      );
      await bench.write(
        '도구 결과를 보낸다 → 다시 시작',
        gemini,
        line('user', 'q3', [{ functionResponse: { id: 'c0' } }]),
        'g',
      );
      await bench.write(
        '정리용 줄은 무시',
        gemini,
        { $patch: { updates: [{ id: 'm2', content: 'x' }] } },
        '',
      );
      await bench.write('사용자가 멈추면 끝', gemini, line('info', 'x1', 'Request cancelled.'), 'i');
      await bench.write('멈춘 뒤 새 요청', gemini, line('user', 'q4', '다시'), 'g');
      const t = now();
      add(
        bench.at('.gemini/tmp/p/chats/abc-parent/helper.jsonl'),
        { sessionId: 'helper', kind: 'subagent' },
        line('user', 'h1', [{ text: '찾아줘' }]),
        line('gemini', 'h2', '찾았어요', tokens(210)),
      );
      await wait(4200);
      bench.check('실행 중 새로 생긴 도우미의 기록', bench.seen(t), 'g u:210 i');
    },
  ),

  group(
    'Gemini CLI: 한도를 다 썼을 때',
    ({ gemini }) => add(gemini, { sessionId: 'abc' }, line('gemini', 'm1', '네', tokens(10), EARLIER)),
    async bench => {
      const { gemini } = bench;
      const full = after =>
        `[API Error: You have exhausted your capacity on this model. Your quota will reset after ${after}.]`;
      const t = now();
      const until = sec(t) + 8 * 3600 + 26 * 60 + 47;
      await bench.write('요청', gemini, line('user', 'q1', [{ text: '부탁' }]), 'g');
      await bench.write(
        '한도를 다 썼다',
        gemini,
        line('error', 'x2', full('8h26m47s'), {}, t),
        `i l:g:${until}`,
      );
      await bench.write('잠깐 쉬라는 안내는 한도가 아니다', gemini, line('error', 'x3', full('47s')), '');
      await bench.write('아주 짧은 시간도 마찬가지', gemini, line('error', 'x4', full('479.41ms')), '');
      await bench.write(
        'AI가 쓴 말은 한도로 보지 않는다',
        gemini,
        line('gemini', 'm5', full('8h26m47s'), tokens(33)),
        'u:33',
      );
      await bench.write('모르는 모양의 줄은 건너뛴다', gemini, { type: 'gemini', toolCalls: 7, id: 5 }, '');
    },
  ),
]);
