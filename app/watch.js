// 토큰 불멍의 기록 감시기.
// Codex, Claude Code, Gemini CLI, Antigravity가 이 컴퓨터에 남기는 기록에서 "일하는 중인지", "출력 토큰 수", "한도가 풀리는 시각"만 뽑아 한 줄씩 내보낸다.
// 대화 내용, 파일 이름, 프로젝트 이름은 내보내지 않는다. 기록을 고치지도, 인터넷에 접속하지도 않는다.
//
// 내보내는 줄 (칸은 탭으로 나눈다. 도구는 x = Codex, c = Claude Code, g = Gemini CLI, a = Antigravity, 시각은 초)
//   r 도구 1|0          기록 폴더가 있는지
//   t 토큰 / t+ 토큰    오늘 쓴 합계 (켤 때 / 바뀌었을 때)
//   n 시각              마지막으로 일한 시각
//   g 번호 도구         글을 쓰기 시작했다
//   u 번호 도구 토큰    응답이 끝나 토큰 수가 나왔다
//   w 번호 도구         도구를 실행하는 중이다 (토큰을 쓰지 않는다)
//   i 번호 도구         끝났다
//   l 도구 시각         한도를 다 썼고, 이 시각에 풀린다
//   h                   살아 있다는 신호 (10초마다)
//
// 앱 안에서는 따로 도는 일꾼(worker)으로, 시험할 때는 `node app/watch.js 집폴더`로 돌린다.
import fs from 'node:fs';
import os from 'node:os';
import { pathToFileURL } from 'node:url';

const sqlite = await import('node:sqlite').catch(() => null); // Antigravity의 기록을 읽을 때만 쓴다

const home = process.argv[2] || os.homedir();
const google = `${home}/.gemini`;
const inside = (dir, sub, name = /./) => {
  try {
    return fs
      .readdirSync(dir)
      .filter(n => name.test(n))
      .map(n => `${dir}/${n}/${sub}`);
  } catch {
    return [];
  }
};
const folders = {
  // 도구마다 기록이 쌓이는 폴더. 쓰다 보면 새로 생기기도 해서 그때그때 다시 찾는다
  x: () => [`${process.env.CODEX_HOME || `${home}/.codex`}/sessions`],
  c: () => [`${process.env.CLAUDE_CONFIG_DIR || `${home}/.claude`}/projects`],
  g: () => [google, `${home}/.cache/.gemini`].flatMap(dir => inside(`${dir}/tmp`, 'chats')),
  a: () => (sqlite ? inside(google, 'conversations', /^antigravity(?!-backup)/) : []),
};
const TOOLS = Object.keys(folders);
const HOUR = 3600;
const DAY = 86400;
const FRESH = 120; // 이보다 오래된 줄은 '지금 일어난 일'로 알리지 않는다

const files = new Map(); // 따라 읽는 기록 파일들
const seen = new Map(); // 응답마다 이미 센 토큰 수
const lastUse = {}; // 도구마다 마지막으로 토큰을 쓴 시각
const limits = {}; // 도구마다 다 쓴 한도 { at 알게 된 시각, until 풀리는 시각 }
let booting = true; // 켤 때 옛 기록을 읽는 동안
let today = 0; // 오늘 쓴 토큰
let changed = false; // 그 합계가 바뀌었는지
let day = 0; // 오늘 0시
let work = 0; // 마지막으로 일한 시각
let count = 0; // 파일에 붙이는 번호

const say = (...v) => process.stdout.write(`${v.join('\t')}\n`);
const now = () => Math.floor(Date.now() / 1000);
const midnight = () => new Date().setHours(0, 0, 0, 0) / 1000;
const stamp = s => {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)/.exec(s);
  return m ? Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5], m[6]) / 1000 : 0;
};
const number = (s, key) => Number(new RegExp(`"${key}":(\\d+)`).exec(s)?.[1] ?? 0);
// 오래 기억할 글자는 베껴 둔다. 잘라 낸 그대로 두면 긴 줄 전체가 메모리에 남는다
const own = s => Buffer.from(s, 'latin1').toString('latin1');

// ─────────────────────────── 알아낸 것을 내보내기
function used(f, n, t) {
  // 토큰을 썼다. 방금 쓴 것은 바로 알리고, 오늘 쓴 옛것은 합계에만 더한다
  if (n <= 0 || (f.born && t < f.born - 2)) return; // 다른 세션에서 복사된 옛 기록은 세지 않는다
  work = Math.max(work, t);
  lastUse[f.tool] = Math.max(lastUse[f.tool] ?? 0, t);
  if (!booting && t >= now() - FRESH) say('u', f.id, f.tool, n);
  else if (t >= midnight()) {
    today += n;
    changed = true;
  }
}
function phase(f, p, t) {
  // 하는 일이 바뀌었다: g 쓰는 중, w 도구 실행 중, i 쉬는 중
  f.phase = p;
  f.at = t;
  work = Math.max(work, t);
  if (booting || t < now() - FRESH || p === f.said) return; // 마지막으로 알린 것과 다를 때만 알린다
  f.said = p;
  say(p, f.id, f.tool);
}
function limit(tool, t, until) {
  // 한도를 다 썼다
  if (until <= now() || limits[tool]?.at > t) return;
  limits[tool] = { at: t, until };
  if (!booting) blocked(tool);
}
function blocked(tool) {
  // 그 뒤에 토큰을 쓴 기록이 있으면 이미 풀린 것이다
  const l = limits[tool];
  if (l && l.until > now() && (lastUse[tool] ?? 0) <= l.at) say('l', tool, l.until);
}

// ─────────────────────────── Claude Code의 기록
function claude(f, line) {
  const i = line.lastIndexOf('"timestamp":"');
  if (i < 0) return;
  const t = stamp(line.substr(i + 13, 20));
  const u = line.lastIndexOf('"usage":{');
  if (u >= 0 && line.includes('"role":"assistant"')) {
    if (line.includes('"model":"<synthetic>"')) {
      // AI가 아니라 Claude Code가 직접 남긴 안내
      phase(f, 'i', t);
      spent(line, t);
      return;
    }
    const n = number(line.substr(u, 1500), 'output_tokens');
    const id = own(
      /"id":"(msg_[^"]+)"/.exec(line)?.[1] ?? /"requestId":"([^"]+)"/.exec(line)?.[1] ?? `${f.id}:${i}`,
    );
    if (f.reply !== id) {
      f.reply = id;
      f.running.clear();
    }
    for (const m of line.matchAll(/"type":"tool_use","id":"([^"]+)"/g)) f.running.add(own(m[1])); // 이 응답이 부른 도구들
    const more = n - (seen.get(id) ?? 0);
    if (more > 0) {
      // 응답 하나가 여러 줄로 나뉘어 와도 늘어난 만큼만 센다
      seen.set(id, n);
      used(f, more, t);
    }
    phase(f, afterReply(line), t);
  } else if (line.includes('"role":"user"')) {
    if (line.includes('"isMeta":true') || /"content":"<(?:command-|local-command|bash-)/.test(line)) return; // 슬래시 명령 같은 것은 AI에게 가지 않는다
    const stopped = /"(?:text|content)":"\[Request interrupted by user/.test(line);
    let result = false;
    for (const m of line.matchAll(/"tool_use_id":"([^"]+)"/g)) {
      f.running.delete(m[1]);
      result = true;
    }
    if (stopped || !result) f.running.clear();
    phase(f, stopped ? 'i' : f.running.size ? 'w' : 'g', t); // 도구를 여러 개 부르면 모두 끝나야 다시 쓰기 시작한다
  }
}
function afterReply(line) {
  // 응답이 끝난 까닭으로 다음에 할 일을 안다. 까닭이 없으면 아직 쓰는 중이다
  const end = /^.*"stop_reason":(?:"(\w+)"|null)/.exec(line)?.[1];
  if (end === undefined) return line.includes('"type":"tool_use"') ? 'w' : 'g';
  return { tool_use: 'w', pause_turn: 'g' }[end] ?? 'i';
}
function spent(line, t) {
  // 한도 안내: "You've hit your session limit · resets 3:45pm", 옛 형식 "…limit reached|초"
  const text = /"text":"((?:[^"\\]|\\.)*)"/.exec(line)?.[1];
  if (
    text === undefined ||
    /not your usage limit|temporarily/i.test(text) ||
    !/(?:hit|reached) your [\w' -]*limit|limit reached/i.test(text)
  )
    return;
  const second = /\|(\d{10})\b/.exec(text);
  const clock = /resets?(?: at| on)? ([^("\\]+)/i.exec(text);
  const until = second ? Number(second[1]) : clock ? next(clock[1], t) : 0;
  const known = until > t && until <= t + 40 * DAY;
  limit('c', t, known ? until : t + 5 * HOUR); // 시각을 모르면 5시간 뒤로 본다
}
function next(s, t) {
  // "3:45pm", "Mon 12:00am", "Oct 9, 5pm" → t 뒤로 처음 오는 그 시각
  const n = new Date(t * 1000);
  const c = /(\d\d?)(?::(\d\d))?\s*([ap])m/i.exec(s);
  const h = c ? (c[1] % 12) + (c[3].toLowerCase() === 'p' ? 12 : 0) : 0;
  const m = Number(c?.[2] ?? 0);
  const at = (year, month, date) => new Date(year, month, date, h, m).getTime() / 1000;
  const later = (a, b) => (a > t ? a : b);
  const on = d => at(n.getFullYear(), n.getMonth(), n.getDate() + d);
  const week = /\b(sun|mon|tue|wed|thu|fri|sat)/i.exec(s);
  if (week) {
    const d = ('sunmontuewedthufrisat'.indexOf(week[1].toLowerCase()) / 3 - n.getDay() + 7) % 7;
    return later(on(d), on(d + 7));
  }
  const date = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\.? (\d\d?)\b/i.exec(s);
  if (date) {
    const month = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(date[1].toLowerCase()) / 3;
    const y = n.getFullYear();
    return later(at(y, month, Number(date[2])), at(y + 1, month, Number(date[2])));
  }
  return c ? later(on(0), on(1)) : 0;
}

// ─────────────────────────── Codex의 기록
function codex(f, line) {
  const i = line.indexOf('"timestamp":"');
  if (i < 0) return;
  const t = stamp(line.substr(i + 13, 20));
  const call = () => /"call_id":"([^"]+)"/.exec(line)?.[1] ?? '';
  if (line.includes('"type":"session_meta"')) f.born ||= t;
  else if (line.includes('"type":"token_usage_record"')) {
    // 새 형식
    f.modern = true;
    const a = line.indexOf('"usage":{');
    if (a < 0) return;
    const id = /"response_id":"([^"]+)"/.exec(line)?.[1];
    if (id) {
      if (seen.has(id)) return;
      seen.set(own(id), 1);
    }
    used(f, number(line.substr(a, 500), 'output_tokens'), t);
    phase(f, 'w', t);
  } else if (line.includes('"type":"token_count"')) {
    // 옛 형식. 새 형식이 있으면 한도만 본다
    if (!f.modern) total(f, line, t);
    full(line, t);
  } else if (/"payload":\{"type":"(?:task_complete|turn_aborted)"/.test(line)) {
    f.running.clear();
    phase(f, 'i', t);
  } else if (/"payload":\{"type":"\w+_call"/.test(line)) {
    if (call()) f.running.add(own(call()));
  } else if (/"payload":\{"type":"\w+_output"/.test(line)) {
    f.running.delete(call());
    if (!f.running.size) phase(f, 'g', t);
  } else if (/"payload":\{"type":"(?:task_started|user_message)"/.test(line)) {
    f.running.clear();
    phase(f, 'g', t);
  }
}
function total(f, line, t) {
  const a = line.indexOf('"total_token_usage":{');
  const b = line.indexOf('"last_token_usage":{');
  if (a < 0 || b < 0) return;
  const sum = number(line.substr(a, 400), 'total_tokens');
  if (f.sum === sum) return;
  f.sum = sum; // 같은 합계가 다시 오면 중복이다
  used(f, number(line.substr(b, 400), 'output_tokens'), t);
  phase(f, 'w', t);
}
function full(line, t) {
  // Codex는 한도를 쓴 비율을 숫자로 남긴다. 100%면 다 쓴 것이다
  let until = 0;
  for (const [, w] of line.matchAll(/"(?:primary|secondary)":\{([^{}]*)\}/g)) {
    if (!(/"used_percent":([\d.]+)/.exec(w)?.[1] >= 100)) continue;
    const at = number(w, 'resets_at');
    const left = number(w, 'resets_in_seconds');
    until = Math.max(until, at || t + (left || 5 * HOUR));
  }
  if (until) limit('x', t, until);
}

// ─────────────────────────── Gemini CLI의 기록
function gemini(f, line) {
  let o;
  try {
    o = JSON.parse(line);
  } catch {
    return;
  }
  if (!o?.type) return;
  const calls = o.toolCalls ?? [];
  const t = Math.max(stamp(o.timestamp), ...calls.map(c => stamp(c.timestamp)));
  const text = [o.content ?? '']
    .flat()
    .map(c => c?.text ?? c)
    .join(' ');
  if (o.type === 'user') {
    // 요청이나 도구 결과를 보냈다. 켤 때 스스로 적는 줄은 뺀다
    if (!text.startsWith('<session_context>')) phase(f, 'g', t);
  } else if (o.type === 'gemini') {
    // 같은 응답이 도구를 부를 때와 끝낼 때 다시 적히니 늘어난 만큼만 센다
    const n = (o.tokens?.output ?? 0) + (o.tokens?.thoughts ?? 0);
    const id = o.id ?? f.id + o.timestamp;
    const more = n - (seen.get(id) ?? 0);
    if (more > 0) {
      seen.set(id, n);
      used(f, more, stamp(o.timestamp));
    }
    phase(f, calls.length ? 'w' : 'i', t);
  } else if (o.type === 'error') {
    phase(f, 'i', t);
    quota('g', text, t);
  } else if (/cancell?ed/i.test(text)) phase(f, 'i', t);
}
function quota(tool, text, t) {
  // 구글의 한도 안내: "quota will reset after 8h26m47s", "Resets in 53h16m34s", "Refreshes in 94 hours, 38 min"
  const m =
    /(?:quota|limit|capacity)[^]{0,300}?(?:reset|refresh)(?:e?s)? (?:after|in) ((?:[\d.]+ ?(?:ms|[dhms])[a-z]*[, ]*)+)/i.exec(
      text,
    );
  if (!m) return;
  const seconds = { ms: 0.001, s: 1, m: 60, h: HOUR, d: DAY };
  let s = 0;
  for (const [, n, unit] of m[1].matchAll(/([\d.]+) ?(ms|[dhms])/gi)) s += n * seconds[unit.toLowerCase()];
  if (s > 300) limit(tool, t, Math.ceil(t + s)); // 몇 분 안에 풀리는 것은 한도가 아니라 잠깐 쉬라는 뜻이다
}

// ─────────────────────────── Antigravity의 기록. 대화 하나가 SQLite 파일 하나이고, 칸마다 protobuf가 들어 있다
// AI가 일하는 단계가 아닌 것: 추천 답변, 기억, 안내, 규칙, 설정 같은 것
const QUIET = new Set([27, 29, 55, 86, 89, 90, 98, 99, 101, 116, 139, 141]);
function varint(b, at) {
  let v = 0;
  let k = 1;
  let c;
  do {
    c = b[at.i++];
    v += (c & 127) * k;
    k *= 128;
  } while (c > 127);
  return v;
}
function dig(b, ...path) {
  // protobuf에서 번호를 따라 들어간다. dig(b, 1, 4) = 1번 칸 안의 4번 칸
  for (const want of path) {
    if (!(b instanceof Uint8Array)) return undefined;
    const at = { i: 0 };
    let hit;
    while (at.i < b.length && hit === undefined) {
      const key = varint(b, at);
      const kind = key % 8; // 0 숫자, 1 여덟 바이트, 2 길이가 적힌 묶음, 5 네 바이트
      let v;
      if (kind === 0) v = varint(b, at);
      else if (kind === 2) {
        const n = varint(b, at);
        v = b.subarray(at.i, (at.i += n));
      } else if (kind === 1) at.i += 8;
      else if (kind === 5) at.i += 4;
      else return undefined;
      if (Math.floor(key / 8) === want) hit = v;
    }
    b = hit;
  }
  return b;
}
// 오류 칸의 안내문만 꺼낸다. 대화 칸은 읽지 않는다
const trouble = row =>
  [row?.error_details, dig(row?.step_payload, 24, 3)]
    .flatMap(e => [1, 2, 3].map(k => dig(e, k)))
    .map(v => (v instanceof Uint8Array ? Buffer.from(v).toString('latin1') : ''))
    .join(' ');
function antigravity(f, p, db) {
  const ask = (q, ...v) => {
    // 없는 표를 물으면 빈 답
    try {
      return db.prepare(q).iterate(...v);
    } catch {
      return [];
    }
  };
  const one = (q, ...v) => {
    for (const row of ask(q, ...v)) return row;
    return undefined;
  };
  const steps = readSteps(f, ask, one);
  const run = one('SELECT data FROM executor_metadata ORDER BY rowid DESC LIMIT 1')?.data;
  if (dig(run, 1) && dig(run, 3) >= steps.end) steps.doing = 'i'; // 일이 끝난 까닭과 마지막 단계가 적혀 있다
  countReplies(f, p, ask, one, steps.when);
  const { doing, at } = steps;
  if (!doing) return;
  if (doing !== 'g' && f.said === 'g' && !f.got && (f.late ||= now()) > now() - 2) {
    f.sign = ''; // 끝났다는 표시가 토큰 수보다 먼저 적히면 조금 기다린다
    return;
  }
  f.late = 0;
  if (doing === 'g' && f.phase !== 'g') f.got = false;
  phase(f, doing, at || (f.known ? now() : 0));
}
function readSteps(f, ask, one) {
  // 대화를 이루는 단계들을 차례로 보고 지금 하는 일(doing)을 안다. when은 단계마다의 시각
  const top = one('SELECT max(idx) n FROM steps')?.n ?? 0;
  const out = { doing: '', at: 0, end: 0, when: new Map() };
  let busy = false; // 도는 도구가 있는지
  for (const { idx, step_type: type, status, metadata } of ask(
    'SELECT idx, step_type, status, metadata FROM steps WHERE idx >= ? ORDER BY idx',
    f.known || f.off ? top - 40 : 0,
  )) {
    const t = Math.max(...[1, 7, 8, 22, 32].map(k => dig(metadata, k, 1) ?? 0)); // 1 만든 때, 7 다 쓴 때, 8 끝난 때, 22 마지막 조각, 32 시작한 때
    const moving = [1, 2, 9, 11].includes(status);
    out.when.set(idx, t);
    if (type === 17) {
      // 오류 안내
      out.doing = 'i';
      f.got = true;
      if (idx > f.error) {
        f.error = idx;
        quota('a', trouble(one('SELECT error_details, step_payload FROM steps WHERE idx = ?', idx)), t);
      }
    } else if (type === 14) {
      // 사용자의 요청. 11은 아직 차례를 기다리는 것
      if (status === 11) continue;
      out.doing = 'g';
      busy = false;
    } else if (type === 15) {
      // AI의 응답. 8은 쓰는 중
      out.doing = moving || status === 8 ? 'g' : 'i';
      busy = false;
    } else if (dig(metadata, 3) > 2 || QUIET.has(type)) {
      continue; // AI(2)가 아니라 사용자(3, 4)나 앱(5, 6)이 끼워 넣은 단계
    } else {
      // 도구. 모두 끝나면 다음 응답을 쓰기 시작한다. 6과 12는 멈춘 것
      busy ||= moving;
      const stopped = status === 6 || status === 12;
      out.doing = status === 8 ? 'g' : busy ? 'w' : stopped ? 'i' : 'g';
    }
    out.at = t;
    out.end = idx;
  }
  return out;
}
function countReplies(f, p, ask, one, when) {
  // 끝난 응답마다 한 줄: 1.4 = 쓴 토큰 (3 출력 전체, 9 생각, 10 답변, 11 응답 번호)
  const last = one('SELECT max(idx) n FROM gen_metadata')?.n ?? 0;
  if (last < f.gen)
    f.gen = 0; // 앞으로 되돌린 대화는 처음부터 다시 본다. 이미 센 응답은 다시 세지 않는다
  else if (f.off && !f.known) f.gen = last;
  for (const { idx, data } of ask('SELECT idx, data FROM gen_metadata WHERE idx >= ? ORDER BY idx', f.gen)) {
    const usage = dig(data, 1, 4);
    const n = dig(usage, 3) ?? (dig(usage, 9) ?? 0) + (dig(usage, 10) ?? 0);
    const name = dig(usage, 11);
    const id = name?.length ? Buffer.from(name).toString('latin1') : p.slice(p.lastIndexOf('/')) + idx;
    const more = n - (seen.get(id) ?? 0);
    f.gen = idx;
    if (more <= 0 || n >= 1e6) continue;
    const steps = dig(data, 2);
    const first = steps?.length ? varint(steps, { i: 0 }) : steps; // 이 응답이 만든 첫 단계
    const at = Math.max(dig(data, 1, 9, 4, 1) ?? 0, when.get(first) ?? 0);
    seen.set(id, n);
    f.got = true;
    used(f, more, at || (f.known ? now() : 0));
  }
}
function open(p, f) {
  // 다른 앱이 쓰는 파일이라 읽기만 한다. 그 앱이 닫아 둔 파일은 곁에 새 파일이 생기지 않게 연다
  const main = look(p);
  if (!main?.size || main.sign === f.sign) return;
  f.sign = main.sign;
  f.grew = now();
  let db;
  try {
    db = new sqlite.DatabaseSync(main.live ? p : new URL(`${pathToFileURL(p).href}?immutable=1`), {
      readOnly: true,
    });
    antigravity(f, p, db);
    f.known = true;
  } catch {
    f.sign = '';
  } finally {
    db?.close();
  }
}

// ─────────────────────────── 기록 파일을 찾아 늘어난 만큼 읽기
const READ = { x: codex, c: claude, g: gemini };
function look(p) {
  // 파일의 크기와 고친 시각. SQLite는 새로 쓴 것이 곁의 -wal 파일에 먼저 쌓인다
  const at = q => {
    try {
      return fs.statSync(q);
    } catch {
      return null;
    }
  };
  const s = at(p);
  const w = s && p.endsWith('.db') ? at(`${p}-wal`) : null;
  const live = w ? written(p) : '';
  return (
    s && {
      size: s.size,
      at: Math.max(s.mtimeMs, w?.mtimeMs ?? 0) / 1000,
      sign: `${s.mtimeMs} ${s.size} ${live}`,
      live: !!live,
    }
  );
}
function written(p) {
  // SQLite는 다 적고 나서 곁의 -shm 파일 머리말을 고친다. -wal 파일이 커진 것만 보고 읽으면 아직 덜 적힌 것을 놓친다.
  // 우리가 SQLite로 열어 둔 동안에는 부르지 않는다. 이 파일을 닫을 때 우리 쪽 잠금까지 풀린다
  try {
    const h = fs.openSync(`${p}-shm`, 'r');
    try {
      const b = Buffer.alloc(48);
      fs.readSync(h, b, 0, b.length, 0);
      return b.toString('latin1');
    } finally {
      fs.closeSync(h);
    }
  } catch {
    return '';
  }
}
function each(dir, end, see) {
  // 폴더 안의 아직 따라 읽지 않는 기록 파일들
  let list;
  try {
    list = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of list) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) each(p, end, see);
    else if (e.name.endsWith(end) && !files.has(p)) {
      const s = look(p);
      if (s) see(p, s.at, s.size);
    }
  }
}
const find = (tool, see) => {
  for (const dir of folders[tool]()) each(dir, tool === 'a' ? '.db' : '.jsonl', see);
};
const take = (p, tool, off) => {
  files.set(p, {
    id: ++count,
    tool,
    off,
    phase: 'i',
    said: 'i',
    at: 0,
    reply: '',
    running: new Set(),
    grew: now(),
    gen: 0,
    error: -1,
  });
};
const scan = since => {
  for (const tool of TOOLS)
    find(tool, (p, m) => {
      if (m >= since) take(p, tool, 0);
    });
};
function follow(p, f) {
  if (f.tool === 'a') return open(p, f);
  let size;
  let h;
  try {
    size = fs.statSync(p).size;
  } catch {
    return;
  }
  if (size < f.off) f.off = 0;
  if (size === f.off) return;
  f.grew = now();
  try {
    h = fs.openSync(p, 'r');
  } catch {
    return;
  }
  try {
    let parts = [];
    for (let at = f.off; at < size;) {
      // 1MB씩 읽는다. 아직 줄바꿈이 없는 끝부분은 다음에 다시 읽는다
      const want = Math.min(1 << 20, size - at);
      const b = Buffer.allocUnsafe(want);
      const n = fs.readSync(h, b, 0, want, at);
      if (!n) break;
      at += n;
      const got = b.subarray(0, n);
      let from = 0;
      for (let end; (end = got.indexOf(10, from)) >= 0; from = end + 1) {
        parts.push(got.subarray(from, end));
        const line = parts.length > 1 ? Buffer.concat(parts) : parts[0];
        parts = [];
        f.off += line.length + 1;
        try {
          READ[f.tool](f, line.toString('latin1'));
        } catch {
          // 모르는 모양의 줄은 건너뛴다
        }
      }
      if (from < n) parts.push(got.subarray(from));
    }
  } finally {
    fs.closeSync(h);
  }
}
function lineStart(p, off) {
  // off 바로 뒤에서 시작하는 줄의 자리
  try {
    const h = fs.openSync(p, 'r');
    const b = Buffer.allocUnsafe(1 << 20);
    try {
      for (;;) {
        const n = fs.readSync(h, b, 0, b.length, off);
        if (!n) return off;
        const i = b.subarray(0, n).indexOf(10);
        if (i >= 0) return off + i + 1;
        off += n;
      }
    } finally {
      fs.closeSync(h);
    }
  } catch {
    return off;
  }
}

for (const tool of TOOLS) say('r', tool, folders[tool]().some(dir => fs.existsSync(dir)) ? 1 : 0);
// 켤 때: 오늘 기록은 모두, 지난 여드레 기록은 가장 최근 것 여섯 개의 끝부분만 읽는다 (마지막으로 일한 때와 아직 안 풀린 한도를 알려고)
day = midnight();
for (const tool of TOOLS) {
  const old = [];
  find(tool, (p, m, size) => {
    if (m >= day) take(p, tool, 0);
    else if (m >= now() - 8 * DAY) old.push([m, p, size]);
  });
  for (const [, p, size] of old.sort((a, b) => b[0] - a[0]).slice(0, 6))
    take(p, tool, tool === 'a' ? 1 : size > 131072 ? lineStart(p, size - 131072) : 0);
}
for (const [p, f] of files) follow(p, f);
booting = changed = false;
say('t', today);
say('n', work);
TOOLS.forEach(blocked);
for (const f of files.values()) {
  if (f.phase !== 'g' || f.at < now() - 180) continue;
  f.said = 'g';
  say('g', f.id, f.tool);
}

// 그 뒤로는 0.4초마다 읽고, 3.2초마다 새 파일을 찾는다. 15분 넘게 조용한 파일도 3.2초마다만 본다
let turn = 0;
function tick() {
  const slow = ++turn % 8 === 0;
  if (slow) {
    scan(now() - 900);
    if (midnight() !== day) {
      day = midnight();
      today = 0;
      changed = true;
    }
  }
  for (const [p, f] of files) if (slow || f.grew > now() - 900) follow(p, f);
  if (changed) {
    say('t+', today);
    changed = false;
  }
  if (turn % 25 === 0) say('h');
  setTimeout(tick, 400);
}
setTimeout(tick, 400);
