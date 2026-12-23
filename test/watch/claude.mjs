// Claude Code의 기록: 시작과 끝, 토큰, 도구, 한도
import fs from 'node:fs';
import { add, answer, ask, count, done, event, notice, now, sec, use } from '../fake.mjs';
import { EARLIER, YESTERDAY, group } from './kit.mjs';

const tool = use('t');

// ─────────────────────────── 한도 안내에 적히는 시각

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 3pm, 3:45pm */
function clock(date) {
  const [h, m] = [date.getHours(), date.getMinutes()];
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
}

/** 며칠 몇 시간 뒤. 초는 버린다 */
function later({ days = 0, hours = 0 }) {
  const date = new Date(now() + (days * 24 + hours) * 3600e3);
  date.setSeconds(0, 0);
  return date;
}

const old = (until, t) => notice(`Claude AI usage limit reached|${until}`, t);
const reset = sec(now()) + 5000;

await Promise.all([
  group(
    'Claude: 시작과 끝, 토큰',
    ({ claude, codex }) => {
      add(
        codex,
        count(200, 100, { t: EARLIER }),
        count(200, 100, { t: EARLIER }),
        count(500, 250, { t: EARLIER }),
        event('task_complete', EARLIER),
      );
      add(
        claude,
        answer('OLD', 7777, 'end_turn', YESTERDAY), // 어제 것은 합계에서 빠져야 한다
        ask('고쳐줘', EARLIER),
        answer('A', 40, null, EARLIER),
        answer('A', 400, 'tool_use', EARLIER, tool),
        answer('B', 300, 'end_turn', EARLIER),
      );
    },
    async bench => {
      const { claude } = bench;
      bench.check('시작할 때 오늘 합계', bench.first('t'), '1050');
      bench.check('시작할 때 마지막으로 일한 시각', bench.first('n'), String(sec(EARLIER)));
      bench.check('한도가 남았으면 조용하다', bench.first('l'), null);
      await bench.write('요청 → 시작', claude, ask('다음 일'), 'g');
      await bench.write('같은 응답이 나뉘어 올 때 1', claude, answer('D', 8, null), 'u:8');
      await bench.write(
        '같은 응답이 나뉘어 올 때 2',
        claude,
        answer('D', 512, 'tool_use', now(), tool),
        'u:504 w',
      );
      await bench.write('도구 결과(큰 줄) → 다시 시작', claude, ask([done('t', 'x'.repeat(300000))]), 'g');

      const text = { type: 'text', text: '가'.repeat(900000) };
      const line = JSON.stringify(answer('L', 60, 'tool_use', now(), [text, ...tool]));
      const half = line.length >> 1;
      await bench.act('덜 써진 줄은 기다린다', () => fs.appendFileSync(claude, line.slice(0, half)), '', 900);
      await bench.act(
        '나뉘어 써진 2.7MB짜리 줄',
        () => fs.appendFileSync(claude, `${line.slice(half)}\n`),
        'u:60 w',
        900,
      );
      await bench.write('그 도구의 결과 → 다시 시작', claude, ask([done('t')]), 'g');
      await bench.write('슬래시 명령은 무시', claude, ask('<command-name>/model</command-name>'), '');
      await bench.write('답변 끝', claude, answer('E', 77, 'end_turn'), 'u:77 i');
    },
  ),

  group(
    'Claude: 도구 여러 개를 한꺼번에',
    ({ claude }) => add(claude, ask('부탁', EARLIER), answer('A', 10, 'end_turn', EARLIER)),
    async bench => {
      const { claude } = bench;
      const call = (id, tokens, ...ids) => answer(id, tokens, 'tool_use', now(), use(...ids));
      const stop = '[Request interrupted by user for tool use]';
      await bench.write('요청', claude, ask('셋을 같이 돌려줘'), 'g');
      await bench.write('도구 둘', claude, call('M', 90, 'a', 'b'), 'u:90 w');
      await bench.write('같은 응답의 셋째 도구', claude, call('M', 90, 'c'), '');
      await bench.write('하나가 끝나도 아직 도구 실행 중', claude, ask([done('b')]), '');
      await bench.write(
        '둘이 끝나도 마찬가지',
        claude,
        ask([done('a', '"[Request interrupted by user] 라는 글자가 든 결과')]),
        '',
      );
      await bench.write('셋 다 끝나면 다시 시작', claude, ask([done('c')]), 'g');
      await bench.write('다음 도구', claude, call('N', 40, 'd', 'e'), 'u:40 w');
      await bench.write('도중에 멈추면 끝', claude, ask([{ type: 'text', text: stop }]), 'i');
      await bench.write('멈춘 뒤 새 요청은 바로 시작', claude, ask('이어서 해줘'), 'g');
    },
  ),

  group(
    'Claude: 한도를 다 썼을 때',
    ({ claude }) => add(claude, answer('A', 10, 'end_turn', EARLIER)),
    async bench => {
      const { claude } = bench;
      const hit = (name, text, until) => bench.write(name, claude, notice(text), `l:c:${sec(until)}`);
      const session = later({ hours: 2 });
      const weekly = later({ days: 3, hours: 1 });
      const model = later({ days: 12 });
      const short = later({ hours: 4 });
      model.setMinutes(0);
      await hit(
        '5시간 한도',
        `You've hit your session limit · resets ${clock(session)} (Asia/Seoul)`,
        session,
      );
      await hit(
        '주간 한도(요일)',
        `You've hit your weekly limit · resets ${DAYS[weekly.getDay()]} ${clock(weekly)}`,
        weekly,
      );
      await hit(
        '모델 한도(날짜)',
        `You've hit your Opus limit · resets ${MONTHS[model.getMonth()]} ${model.getDate()}, ${clock(model)}`,
        model,
      );
      await bench.write('옛 형식(초)', claude, old(reset + 4000), `l:c:${reset + 4000}`);
      await hit('옛 형식(시각)', `5-hour limit reached ∙ resets ${clock(short)}`, short);
      const t = now();
      await bench.write(
        '시각이 없으면 5시간 뒤',
        claude,
        notice("You've hit your monthly spend limit", t),
        `l:c:${sec(t) + 5 * 3600}`,
      );
      await bench.write(
        '서버가 바쁜 것은 한도가 아니다',
        claude,
        notice('API Error: Server is temporarily limiting requests (not your usage limit)'),
        '',
      );
      await bench.write(
        '잦은 요청 거절도 한도가 아니다',
        claude,
        notice('API Error: Request rejected (429) · this may be a temporary capacity issue'),
        '',
      );
      const text = "You've hit your session limit · resets 3pm";
      await bench.write(
        'AI가 쓴 말은 한도로 보지 않는다',
        claude,
        answer('Q', 55, 'end_turn', now(), [{ type: 'text', text }]),
        'u:55',
      );
      await bench.write('사용자가 쓴 말도 마찬가지', claude, ask(text), 'g');
    },
  ),

  group(
    'Claude: 켤 때 아직 안 풀린 한도',
    ({ claude }) => add(claude, answer('A', 10, 'tool_use', EARLIER, tool), old(reset, EARLIER + 5e3)),
    async bench => bench.check('재로 시작한다', bench.first('l'), `c ${reset}`),
  ),

  group(
    'Claude: 켤 때 이미 풀린 한도',
    bench => {
      add(bench.claude, old(reset, EARLIER));
      add(bench.at('.claude/projects/p/b.jsonl'), answer('A', 10, 'end_turn', EARLIER + 60e3));
    },
    async bench => bench.check('그 뒤에 토큰을 썼으면 조용하다', bench.first('l'), null),
  ),

  group(
    'Claude: 며칠 전에 걸린 주간 한도',
    bench => {
      const t = now() - 2 * 864e5;
      const until = sec(now()) + 3 * 86400;
      const talk = Array.from({ length: 300 }, (_, i) => ask('x'.repeat(900), t - 9e6 + i * 1000));
      add(bench.claude, ...talk, answer('A', 10, 'end_turn', t - 5e3), old(until, t));
      fs.utimesSync(bench.claude, t / 1000, t / 1000);
      bench.want = { limit: `c ${until}`, worked: String(sec(t)) };
    },
    async bench => {
      bench.check('파일 끝만 읽고도 알아챈다', bench.first('l'), bench.want.limit);
      bench.check('마지막으로 일한 시각', bench.first('n'), bench.want.worked);
      bench.check('오늘 합계는 0', bench.first('t'), '0');
    },
  ),
]);
