// 감시기 시험: 가짜 기록 폴더에 Codex, Claude Code, Gemini CLI, Antigravity 형식의 기록을 실시간으로 덧붙이고, 나오는 신호를 확인한다. 서로 상관없는 묶음은 동시에 돌린다
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { createHash } from 'node:crypto';
import { now, iso, sec, add, cx, count, ai, note, me, use, done, tool, gm, tk, calls, Talk } from './fake.mjs';
const env = { ...process.env }; delete env.CODEX_HOME; delete env.CLAUDE_CONFIG_DIR;
const wait = ms => new Promise(r => setTimeout(r, ms)), late = []; let bad = 0;
const T = Math.max(now() - 300e3, new Date().setHours(0, 0, 1, 0));
async function group(title, prepare, body) { // 묶음마다 가짜 집과 감시기를 하나씩 쓴다
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'fire-')), X = path.join(home, '.codex/sessions/2026/12/22'), C = path.join(home, '.claude/projects/p'), said = [`[${title}]`]; fs.mkdirSync(X, { recursive: true }); fs.mkdirSync(C, { recursive: true });
  const gem = (...v) => path.join(home, '.gemini', ...v), file = { A: path.join(X, 'rollout-a.jsonl'), B: path.join(X, 'rollout-b.jsonl'), S: path.join(C, 's1.jsonl'), S2: path.join(C, 's2.jsonl'), gem }; prepare(file);
  const p = spawn(process.execPath, [new URL('../app/watch.js', import.meta.url).pathname, home], { env }), got = []; let buf = ''; p.stderr.on('data', d => { bad++; said.push('오류: ' + d); });
  p.stdout.on('data', d => { buf += d; for (let i; (i = buf.indexOf('\n')) >= 0; buf = buf.slice(i + 1)) got.push([now(), ...buf.slice(0, i).split('\t')]); }); await wait(1500);
  const seen = t => got.filter(g => g[0] >= t && g[1] !== 'h').map(g => g[1] === 'u' ? 'u:' + g[4] : g[1] === 'l' ? `l:${g[2]}:${g[3]}` : g[1]).join(' '), first = k => got.find(g => g[1] === k)?.slice(2).join(' '), has = () => got.filter(g => g[1] === 'r').map(g => g[2] + g[3]).join(' ');
  const check = (name, is, want) => { const ok = is === want; if (!ok) bad++; said.push(`${ok ? '통과' : '실패'} ${name}${ok ? '' : ` → ${is || '(없음)'} / 기대 ${want || '(없음)'}`}`); };
  const step = async (name, f, line, want, ms = 800) => { const t = now(); if (f === null) line(); else add(f, line); await wait(ms); const g = got.find(g => g[0] >= t && g[1] !== 'h'); if (g) late.push(g[0] - t); check(name, seen(t), want); };
  await body({ ...file, step, check, seen, first, has }); p.kill(); fs.rmSync(home, { recursive: true }); console.log(said.join('\n'));
}
const clock = d => `${d.getHours() % 12 || 12}${d.getMinutes() ? ':' + String(d.getMinutes()).padStart(2, '0') : ''}${d.getHours() < 12 ? 'am' : 'pm'}`, DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], soon = (h, day = 0) => { const d = new Date(now() + h * 3600e3 + day * 864e5); d.setSeconds(0, 0); return d; }, later = sec(now()) + 5000;
await Promise.all([
  group('토큰과 시작·끝', ({ A, S }) => { const old = new Date().setHours(0, 0, 0, 0) - 3600e3; // 어제 것은 합계에서 빠져야 한다
    add(A, cx(T, 'session_meta', { id: 'a' }), cx(T, 'event_msg', count(200, 100)), cx(T, 'event_msg', count(200, 100)), cx(T, 'event_msg', count(500, 250)), cx(T, 'event_msg', { type: 'task_complete' }));
    add(S, ai(old, 'OLD', 7777, 'end_turn'), me(T, '고쳐줘'), ai(T, 'A', 40, null), ai(T, 'A', 400, 'tool_use', tool), ai(T, 'B', 300, 'end_turn')); },
  async ({ S, step, check, seen, first }) => {
    check('시작할 때 오늘 합계', first('t'), '1050'); check('시작할 때 마지막으로 일한 시각', first('n'), String(sec(T))); check('한도가 남았으면 조용하다', first('l'), undefined);
    await step('Claude 요청 → 시작', S, me(now(), '다음 일'), 'g');
    await step('같은 응답이 나뉘어 올 때 1', S, ai(now(), 'D', 8, null), 'u:8');
    await step('같은 응답이 나뉘어 올 때 2', S, ai(now(), 'D', 512, 'tool_use', tool), 'u:504 w');
    await step('도구 결과(큰 줄) → 다시 시작', S, me(now(), [done('t', 'x'.repeat(300000))]), 'g');
    { const l = JSON.stringify(ai(now(), 'L', 60, 'tool_use', [{ type: 'text', text: '가'.repeat(900000) }, ...tool])), cut = l.length >> 1, t = now(); fs.appendFileSync(S, l.slice(0, cut)); await wait(900); check('덜 써진 줄은 기다린다', seen(t), ''); fs.appendFileSync(S, l.slice(cut) + '\n'); await wait(900); check('나뉘어 써진 2.7MB짜리 줄', seen(t), 'u:60 w'); }
    await step('그 도구의 결과 → 다시 시작', S, me(now(), [done('t')]), 'g');
    await step('슬래시 명령은 무시', S, me(now(), '<command-name>/model</command-name>'), '');
    await step('Claude 답변 끝', S, ai(now(), 'E', 77, 'end_turn'), 'u:77 i'); }),
  group('Codex의 토큰과 시작·끝', ({ A }) => add(A, cx(T, 'session_meta', { id: 'a' }), cx(T, 'event_msg', count(500, 250)), cx(T, 'event_msg', { type: 'task_complete' })), async ({ A, B, step, check, seen }) => {
    await step('Codex 요청 → 시작', A, cx(now(), 'event_msg', { type: 'task_started' }), 'g');
    await step('Codex 토큰', A, cx(now(), 'event_msg', count(900, 333)), 'u:333 w');
    await step('Codex 중복 합계는 무시', A, cx(now(), 'event_msg', count(900, 333)), '');
    await step('Codex 끝', A, cx(now(), 'event_msg', { type: 'task_complete' }), 'i');
    const t = now(); add(B, cx(t, 'session_meta', { id: 'b' }), cx(t - 500e3, 'event_msg', count(50, 5000)), cx(t, 'event_msg', { type: 'user_message' }), cx(t, 'token_usage_record', { response_id: 'r1', usage: { input_tokens: 10, output_tokens: 210, total_tokens: 220 } }), cx(t, 'event_msg', count(60, 210)));
    await wait(4200); check('실행 중 새로 생긴 Codex 새 형식 파일', seen(t), 'g u:210 w'); }),
  group('도구 여러 개를 한꺼번에', ({ S, A }) => { add(S, me(T, '부탁'), ai(T, 'A', 10, 'end_turn')); add(A, cx(T, 'session_meta', { id: 'a' }), cx(T, 'event_msg', { type: 'task_complete' })); }, async ({ S, A, step }) => {
    const call = (id, k) => cx(now(), 'response_item', { type: 'function_call' + k, status: 'completed', call_id: id });
    await step('요청', S, me(now(), '셋을 같이 돌려줘'), 'g'); await step('도구 둘', S, ai(now(), 'M', 90, 'tool_use', use('a', 'b')), 'u:90 w'); await step('같은 응답의 셋째 도구', S, ai(now(), 'M', 90, 'tool_use', use('c')), '');
    await step('하나가 끝나도 아직 도구 실행 중', S, me(now(), [done('b')]), ''); await step('둘이 끝나도 마찬가지', S, me(now(), [done('a', '"[Request interrupted by user] 라는 글자가 든 결과')]), ''); await step('셋 다 끝나면 다시 시작', S, me(now(), [done('c')]), 'g');
    await step('다음 도구', S, ai(now(), 'N', 40, 'tool_use', use('d', 'e')), 'u:40 w'); await step('도중에 멈추면 끝', S, me(now(), [{ type: 'text', text: '[Request interrupted by user for tool use]' }]), 'i'); await step('멈춘 뒤 새 요청은 바로 시작', S, me(now(), '이어서 해줘'), 'g');
    await step('Codex 요청', A, cx(now(), 'event_msg', { type: 'task_started' }), 'g'); add(A, call('p', ''), call('q', '')); await step('Codex 도구 둘', A, cx(now(), 'event_msg', count(70, 60)), 'u:60 w'); await step('Codex 하나가 끝나도 실행 중', A, call('q', '_output'), ''); await step('Codex 모두 끝나면 시작', A, call('p', '_output'), 'g'); }),
  group('한도를 다 썼을 때', ({ S, A }) => { add(S, ai(T, 'A', 10, 'end_turn')); add(A, cx(T, 'session_meta', { id: 'a' }), cx(T, 'event_msg', { type: 'task_complete' })); }, async ({ S, A, step }) => {
    let d = soon(2); await step('5시간 한도', S, note(now(), `You've hit your session limit · resets ${clock(d)} (Asia/Seoul)`), `l:c:${sec(d)}`);
    d = soon(1, 3); await step('주간 한도(요일)', S, note(now(), `You've hit your weekly limit · resets ${DAY[d.getDay()]} ${clock(d)}`), `l:c:${sec(d)}`);
    d = soon(0, 12); d.setMinutes(0); await step('모델 한도(날짜)', S, note(now(), `You've hit your Opus limit · resets ${MON[d.getMonth()]} ${d.getDate()}, ${clock(d)}`), `l:c:${sec(d)}`);
    d = sec(now()) + 9000; await step('옛 형식(초)', S, note(now(), `Claude AI usage limit reached|${d}`), `l:c:${d}`);
    d = soon(4); await step('옛 형식(시각)', S, note(now(), `5-hour limit reached ∙ resets ${clock(d)}`), `l:c:${sec(d)}`);
    d = Math.floor(now() / 1000) * 1000; await step('시각이 없으면 5시간 뒤', S, note(d, "You've hit your monthly spend limit"), `l:c:${sec(d) + 18000}`);
    await step('서버가 바쁜 것은 한도가 아니다', S, note(now(), 'API Error: Server is temporarily limiting requests (not your usage limit)'), '');
    await step('잦은 요청 거절도 한도가 아니다', S, note(now(), 'API Error: Request rejected (429) · this may be a temporary capacity issue'), '');
    await step('AI가 쓴 말은 한도로 보지 않는다', S, ai(now(), 'Q', 55, 'end_turn', [{ type: 'text', text: "You've hit your session limit · resets 3pm" }]), 'u:55');
    await step('사용자가 쓴 말도 마찬가지', S, me(now(), "You've hit your session limit · resets 3pm"), 'g');
    d = sec(now()) + 7200; await step('Codex 5시간 한도 100%', A, cx(now(), 'event_msg', count(900, 40, [100, 60], d)), `u:40 w l:x:${d}`);
    await step('Codex 주간 한도 100%', A, cx(now(), 'event_msg', count(950, 30, [100, 100], d)), `u:30 l:x:${d + 9e4}`); }),
  group('켤 때 아직 안 풀린 한도', ({ S }) => add(S, ai(T, 'A', 10, 'tool_use', tool), note(T + 5e3, `Claude AI usage limit reached|${later}`)), async ({ check, first }) => check('재로 시작한다', first('l'), `c ${later}`)),
  group('켤 때 이미 풀린 한도', ({ S, S2 }) => { add(S, note(T, `Claude AI usage limit reached|${later}`)); add(S2, ai(T + 60e3, 'A', 10, 'end_turn')); }, async ({ check, first }) => check('그 뒤에 토큰을 썼으면 조용하다', first('l'), undefined)),
  group('며칠 전에 걸린 주간 한도', ({ S }) => { const t = now() - 2 * 864e5, u = sec(now()) + 3 * 86400; add(S, ...Array.from({ length: 300 }, (_, i) => me(t - 9e6 + i * 1000, 'x'.repeat(900))), ai(t - 5e3, 'A', 10, 'end_turn'), note(t, `Claude AI usage limit reached|${u}`)); fs.utimesSync(S, t / 1000, t / 1000); fs.writeFileSync(S + '.want', `c ${u}|${sec(t)}`); },
    async ({ S, check, first }) => { const [l, n] = fs.readFileSync(S + '.want', 'utf8').split('|'); check('파일 끝만 읽고도 알아챈다', first('l'), l); check('마지막으로 일한 시각', first('n'), n); check('오늘 합계는 0', first('t'), '0'); }),
  group('Gemini CLI', f => { const G = f.G = f.gem('tmp/my-project/chats/session-2026-12-23T09-00-abc.jsonl'), old = new Date().setHours(0, 0, 0, 0) - 3600e3; fs.mkdirSync(path.dirname(G), { recursive: true });
    add(G, { sessionId: 'abc', projectHash: 'p', startTime: iso(old), kind: 'main' }, gm(old, 'gemini', 'm0', '어제 것', { tokens: tk(5000) }), gm(T, 'user', 'q1', [{ text: '고쳐줘' }]), gm(T, 'gemini', 'm1', '네', { tokens: tk(100, 20) }), { $set: { lastUpdated: iso(T) } }, gm(T, 'gemini', 'm1', '네', { tokens: tk(100, 20), ...calls(T, 'success') }), { $set: { messages: [gm(T, 'gemini', 'm9', '묶음', { tokens: tk(9999) })] } }); },
  async ({ G, step, check, seen, first }) => {
    check('시작할 때 오늘 합계 (생각한 토큰도 센다)', first('t'), '120'); check('시작할 때 마지막으로 일한 시각', first('n'), String(sec(T)));
    await step('켤 때 스스로 적는 줄은 무시', G, gm(now(), 'user', 'env', [{ text: '<session_context>\n오늘은' }]), ''); await step('요청 → 시작', G, gm(now(), 'user', 'q2', [{ text: '다음 일' }]), 'g');
    await step('응답', G, gm(now(), 'gemini', 'm2', '해 볼게요', { tokens: tk(300, 200) }), 'u:500 i'); await step('도구를 부른다', G, gm(now(), 'gemini', 'm2', '해 볼게요', { tokens: tk(300, 200), ...calls(now(), 'scheduled', 'scheduled') }), 'w');
    await step('도구가 끝나도 토큰을 다시 세지 않는다', G, gm(now(), 'gemini', 'm2', '해 볼게요', { tokens: tk(300, 200), ...calls(now(), 'success', 'error') }), ''); await step('도구 결과를 보낸다 → 다시 시작', G, gm(now(), 'user', 'q3', [{ functionResponse: { id: 'c0' } }]), 'g');
    await step('정리용 줄은 무시', G, { $patch: { updates: [{ id: 'm2', content: 'x' }] } }, ''); await step('사용자가 멈추면 끝', G, gm(now(), 'info', 'x1', 'Request cancelled.'), 'i'); await step('멈춘 뒤 새 요청', G, gm(now(), 'user', 'q4', '다시'), 'g');
    const t = now(), sub = path.join(path.dirname(G), 'abc-parent/helper.jsonl'); fs.mkdirSync(path.dirname(sub)); add(sub, { sessionId: 'helper', kind: 'subagent' }, gm(t, 'user', 'h1', [{ text: '찾아줘' }]), gm(t, 'gemini', 'h2', '찾았어요', { tokens: tk(210) })); await wait(4200); check('실행 중 새로 생긴 도우미의 기록', seen(t), 'g u:210 i'); }),
  group('Gemini CLI의 한도', f => { const G = f.G = f.gem('tmp/p/chats/session-1.jsonl'); fs.mkdirSync(path.dirname(G), { recursive: true }); add(G, { sessionId: 'abc' }, gm(T, 'gemini', 'm1', '네', { tokens: tk(10) })); }, async ({ G, step }) => {
    await step('요청', G, gm(now(), 'user', 'q1', [{ text: '부탁' }]), 'g');
    const d = Math.floor(now() / 1000) * 1000; await step('한도를 다 썼다', G, gm(d, 'error', 'x2', '[API Error: You have exhausted your capacity on this model. Your quota will reset after 8h26m47s.]'), `i l:g:${sec(d) + 8 * 3600 + 26 * 60 + 47}`);
    await step('잠깐 쉬라는 안내는 한도가 아니다', G, gm(now(), 'error', 'x3', '[API Error: You have exhausted your capacity on this model. Your quota will reset after 47s.]'), ''); await step('아주 짧은 시간도 마찬가지', G, gm(now(), 'error', 'x4', 'Your quota will reset after 479.41ms.'), '');
    await step('AI가 쓴 말은 한도로 보지 않는다', G, gm(now(), 'gemini', 'm5', 'Your quota will reset after 8h26m47s.', { tokens: tk(33) }), 'u:33'); await step('모르는 모양의 줄은 건너뛴다', G, { type: 'gemini', toolCalls: 7, id: 5 }, ''); }),
  group('Antigravity', f => { const day = 86400e3; f.t = new Talk(f.gem('antigravity/conversations/aaa.db')); f.t.all(t => t.step(0, 14, 3, T - day * 9).step(1, 15, 3, T - day * 9).gen(0, 1, 500, 4000, T - day * 9).step(2, 14, 3, T).step(3, 15, 3, T).step(4, 21, 3, T).gen(1, 3, 100, 23).step(5, 15, 3, T).gen(2, 5, 0, 77, T).run(0, 4, 1).run(1, 4, 5));
    f.old = new Talk(f.gem('antigravity/conversations/old.db')); f.old.all(t => t.step(0, 14, 3, T - day * 200).step(1, 15, 3, T - day * 200).gen(0, 1, 9, 9000)); const backup = new Talk(f.gem('antigravity-backup/conversations/zzz.db')); backup.step(0, 15, 3, T).gen(0, 0, 0, 8000); backup.db.close(); },
  async ({ t: a, old, step, check, first }) => {
    check('시작할 때 오늘 합계 (오늘 옮겨 적힌 옛 대화와 백업은 뺀다)', first('t'), '200'); check('시작할 때 마지막으로 일한 시각', first('n'), String(sec(T)));
    await step('요청 → 시작', null, () => a.step(6, 14, 3), 'g'); await step('앱이 끼워 넣은 단계와 쓰는 중인 응답', null, () => a.all(t => t.step(7, 98, 3, now(), 5).step(8, 15, 8)), '');
    await step('응답이 끝나고 도구 둘을 부른다', null, () => a.all(t => t.step(8, 15, 3).gen(3, 8, 600, 40).step(9, 21, 2).step(10, 8, 9)), 'u:640 w'); await step('하나가 끝나도 아직 도구 실행 중', null, () => a.step(9, 21, 3), ''); await step('둘 다 끝나면 다시 시작', null, () => a.step(10, 8, 3), 'g');
    await step('토큰 수가 조금 늦게 적히면 기다린다', null, () => a.step(11, 15, 3), ''); await step('토큰 수가 오면 끝', null, () => a.gen(4, 11, 0, 300), 'u:300 i'); await step('응답 번호가 없어도 센다', null, () => a.all(t => t.step(12, 14, 3).step(13, 15, 3).gen(5, 13, 0, 55, 0, '')), 'u:55'); a.db.close(); old.db.close(); }),
  group('Antigravity IDE 2.10에서 본 진짜 순서', f => { f.t = new Talk(f.gem('antigravity/conversations/real.db')); }, async ({ t: a, step }) => {
    await step('요청', null, () => a.step(0, 14, 3), 'g'); await step('답을 쓰는 중', null, () => a.step(1, 15, 8), ''); await step('답이 끝나면 토큰 수와 끝이 함께 적힌다', null, () => a.all(t => t.step(1, 15, 3).gen(0, 1, 121, 154).run(0, 4, 1)), 'u:275 i');
    await step('끝난 뒤 설정을 바꾸거나 고친 곳을 확인해도 불이 켜지지 않는다', null, () => a.all(t => t.step(2, 141, 3, now(), 4).step(3, 83, 3, now(), 4).step(4, 139, 3)), ''); a.db.close(); }),
  group('Antigravity에서 멈추거나 한도에 걸릴 때', f => { f.t = new Talk(f.gem('antigravity-cli/conversations/ccc.db')); f.t.all(t => t.step(13, 15, 3, T).gen(5, 13, 0, 55, T)); }, async ({ t: a, step }) => {
    await step('새 요청', null, () => a.step(14, 14, 3), 'g'); await step('사용자가 멈추면 끝', null, () => a.run(2, 2, 14), 'i', 3400); await step('다음 요청', null, () => a.step(15, 14, 3), 'g'); await step('차례를 기다리는 요청은 그대로', null, () => a.step(16, 14, 11), '');
    const d = Math.floor(now() / 1000) * 1000; await step('한도를 다 썼다', null, () => a.step(17, 17, 3, d, 5, 'Individual quota reached. Please upgrade your subscription to increase your limits. Resets in 53h16m34s.'), `l:a:${sec(d) + 53 * 3600 + 16 * 60 + 34} i`);
    await step('다른 문구', null, () => a.step(18, 17, 3, d + 1000, 5, 'Model quota reached. Refreshes in 94 hours, 38 min.'), `l:a:${sec(d) + 1 + 94 * 3600 + 38 * 60}`); await step('서버 오류는 한도가 아니다', null, () => a.step(19, 17, 3, now(), 5, 'The model is overloaded. Try again in 9h.'), ''); a.db.close(); }),
  group('Antigravity의 파일', f => { f.t = new Talk(f.gem('antigravity/conversations/aaa.db')); f.t.all(t => t.step(5, 15, 3, T).gen(2, 5, 0, 77, T)); }, async ({ t: a, gem, step, check, seen }) => { const dir = gem('antigravity/conversations'), ls = () => fs.readdirSync(dir).sort().join(' '), sum = () => createHash('md5').update(fs.readFileSync(a.file)).digest('hex');
    await step('이어서 쓴 대화', null, () => a.all(t => { for (let i = 6; i < 60; i++) t.step(i, 21, 3, T); t.step(60, 15, 3).gen(9, 60, 0, 90); }), 'u:90');
    await step('앞으로 되돌린 대화', null, () => a.all(t => { t.db.exec('DELETE FROM steps WHERE idx > 5; DELETE FROM gen_metadata WHERE idx > 2'); t.step(6, 14, 3).step(7, 15, 3).gen(3, 7, 0, 410, 0, 'new-reply'); }), 'u:410');
    let was; await step('앱이 파일을 닫는다', null, () => { a.db.close(); was = sum(); }, ''); check('곁에 새 파일을 만들지 않는다', ls(), 'aaa.db'); check('기록을 고치지 않는다', sum(), was);
    const t = now(), b = gem('antigravity-ide/conversations/bbb.db'); fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a.file, path.join(path.dirname(b), 'aaa.db')); fs.writeFileSync(b, ''); await wait(3600); check('같은 대화가 두 곳에 있어도 한 번만 센다', seen(t), ''); check('빈 파일은 열지 않는다', fs.readdirSync(path.dirname(b)).sort().join(' '), 'aaa.db bbb.db');
    fs.rmSync(b); const n = new Talk(b); n.all(x => x.step(0, 14, 3).step(1, 15, 3).gen(0, 1, 11, 200)); const from = now(); await wait(4200); check('실행 중 새로 생긴 대화', seen(from - 50).replace(/^g /, ''), 'u:211'); n.db.close(); }),
  group('답을 못 받은 옛 요청이 남아 있을 때', f => { add(f.S, me(T, '부탁')); add(f.A, cx(T, 'session_meta', { id: 'a' }), cx(T, 'event_msg', { type: 'task_started' })); f.G = f.gem('tmp/p/chats/session-1.jsonl'); fs.mkdirSync(path.dirname(f.G), { recursive: true }); add(f.G, gm(T, 'user', 'q1', '부탁')); f.t = new Talk(f.gem('antigravity/conversations/a.db')); f.t.step(0, 14, 3, T); },
  async ({ S, A, G, t: a, step }) => {
    await step('Claude의 새 요청에 불이 붙는다', S, me(now(), '다시 부탁'), 'g'); await step('Codex도', A, cx(now(), 'event_msg', { type: 'task_started' }), 'g'); await step('Gemini CLI도', G, gm(now(), 'user', 'q2', '다시'), 'g'); await step('Antigravity도', null, () => a.step(1, 14, 3), 'g'); a.db.close(); }),
  group('기록이 없는 맥', () => {}, async ({ check, first, has }) => { check('마지막으로 일한 시각이 없다', first('n'), '0'); check('오늘 합계는 0', first('t'), '0'); check('어떤 도구의 기록이 있는지', has(), 'x1 c1 g0 a0'); }),
]);
console.log(`알아채기까지 평균 ${Math.round(late.reduce((a, b) => a + b) / late.length)}ms, 최대 ${Math.max(...late)}ms`); process.exit(bad ? 1 : 0);
