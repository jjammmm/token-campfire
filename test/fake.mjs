// 시험에 쓰는 가짜 기록: 네 AI가 남기는 것과 같은 모양의 줄과 파일을 만든다. 때(t)를 주지 않으면 지금 적은 것이다
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const now = () => Date.now();
export const sec = t => Math.floor(t / 1000);
export const iso = t => new Date(t).toISOString();

/** 기록 파일 끝에 줄들을 덧붙인다. 파일이 없으면 만든다 */
export function add(file, ...lines) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, lines.map(line => `${JSON.stringify(line)}\n`).join(''));
}

// ─────────────────────────── Claude Code

const TRAP = '본문의 "usage":{"output_tokens":99999} 글자는 세지 않아야 한다';

/** 사용자의 말이나 도구 결과 */
export const ask = (content, t = now()) => ({
  type: 'user',
  message: { role: 'user', content },
  timestamp: iso(t),
});

/** 응답 하나. 같은 id로 여러 번 적힐 수 있다 */
export const answer = (id, tokens, stop, t = now(), content = [{ type: 'text', text: TRAP }]) => ({
  type: 'assistant',
  requestId: `req_${id}`,
  message: {
    id: `msg_${id}`,
    type: 'message',
    role: 'assistant',
    model: 'claude-opus-5-6',
    content,
    stop_reason: stop,
    usage: { input_tokens: 3, cache_read_input_tokens: 50000, output_tokens: tokens },
  },
  timestamp: iso(t),
});

/** Claude Code가 직접 남기는 안내 */
export const notice = (text, t = now()) => ({
  type: 'assistant',
  uuid: `n${t}`,
  timestamp: iso(t),
  message: {
    id: `n${t}`,
    model: '<synthetic>',
    role: 'assistant',
    stop_reason: 'stop_sequence',
    type: 'message',
    usage: { input_tokens: 0, output_tokens: 0 },
    content: [{ type: 'text', text }],
  },
  error: 'rate_limit',
  isApiErrorMessage: true,
});

/** 응답 안의 도구 부르기와, 요청 안의 도구 결과 */
export const use = (...ids) => ids.map(id => ({ type: 'tool_use', id, name: 'Bash', input: {} }));
export const done = (id, content = 'ok') => ({ type: 'tool_result', tool_use_id: id, content });

// ─────────────────────────── Codex

export const codex = (type, payload, t = now()) => ({ timestamp: iso(t), type, payload });
export const event = (type, t) => codex('event_msg', { type }, t);

/** 지금까지의 합계(sum)와 이번 출력(tokens). used는 5시간 한도와 주간 한도를 쓴 정도(%), reset은 풀리는 때(초) */
export const count = (sum, tokens, { t, used = [66, 24], reset = 0 } = {}) =>
  codex(
    'event_msg',
    {
      type: 'token_count',
      info: {
        total_token_usage: { input_tokens: sum, output_tokens: tokens, total_tokens: sum },
        last_token_usage: {
          input_tokens: 100,
          output_tokens: tokens,
          reasoning_output_tokens: 3,
          total_tokens: 100 + tokens,
        },
      },
      rate_limits: {
        limit_id: 'codex',
        limit_name: null,
        primary: { used_percent: used[0], window_minutes: 300, resets_at: reset },
        secondary: { used_percent: used[1], window_minutes: 10080, resets_at: reset + 9e4 },
        credits: { has_credits: false },
      },
    },
    t,
  );

// ─────────────────────────── Gemini CLI: 한 줄이 말 하나다. 같은 응답이 도구를 부를 때와 끝낼 때 다시 적힌다

export const gemini = (type, id, content, more = {}, t = now()) => ({
  id,
  timestamp: iso(t),
  type,
  content,
  ...more,
});
export const tokens = (output, thoughts = 0) => ({
  tokens: { input: 9000, output, cached: 8000, thoughts, tool: 0, total: 9000 + output + thoughts },
});
export const calls = (states, t = now()) => ({
  toolCalls: states.map((status, i) => ({
    id: `c${i}`,
    name: 'run_shell_command',
    args: { command: 'ls' },
    status,
    timestamp: iso(t),
    result:
      status === 'scheduled'
        ? undefined
        : [{ functionResponse: { id: `c${i}`, response: { output: 'x'.repeat(5000) } } }],
  })),
});

// ─────────────────────────── Antigravity: 대화 하나가 SQLite 파일 하나다. 표의 모양과 칸 번호는 앱 안의 형식 설명서에서 확인했다

const BLOBS = ['metadata', 'error_details', 'permissions', 'task_details', 'render_info', 'step_payload'];
const TABLES = `
  PRAGMA journal_mode = WAL;
  CREATE TABLE steps (
    idx integer, step_type integer NOT NULL DEFAULT 0, status integer NOT NULL DEFAULT 0,
    has_subtrajectory numeric NOT NULL DEFAULT false, ${BLOBS.map(name => `${name} blob`).join(', ')},
    step_format integer NOT NULL DEFAULT 0, PRIMARY KEY (idx)
  );
  CREATE TABLE gen_metadata (idx integer, data blob, size integer NOT NULL DEFAULT 0, PRIMARY KEY (idx));
  CREATE TABLE executor_metadata (idx integer, data blob, size integer NOT NULL DEFAULT 0, PRIMARY KEY (idx));
`;

function varint(n) {
  const bytes = [];
  for (; n > 127; n = Math.floor(n / 128)) bytes.push((n % 128) + 128);
  return Buffer.from([...bytes, n]);
}

/** { 칸 번호: 값 }을 protobuf로 */
function protobuf(fields) {
  const parts = Object.entries(fields)
    .filter(([, value]) => value !== undefined)
    .flatMap(([key, value]) => {
      if (typeof value === 'number') return [varint(key * 8), varint(value)];
      const body = typeof value === 'string' || Buffer.isBuffer(value) ? Buffer.from(value) : protobuf(value);
      return [varint(key * 8 + 2), varint(body.length), body];
    });
  return Buffer.concat(parts);
}

export class Talk {
  constructor(file) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    this.file = file;
    this.db = new DatabaseSync(file);
    this.db.exec(TABLES);
  }

  close() {
    this.db.close();
    if (this.shm) fs.closeSync(this.shm); // 먼저 닫으면 SQLite의 잠금까지 풀려 이 프로그램이 죽는다
  }

  /** 여러 가지를 한꺼번에 적는다 */
  all(work) {
    this.db.exec('BEGIN IMMEDIATE');
    work(this);
    this.db.exec('COMMIT');
    return this;
  }

  /**
   * 한꺼번에 적되, 다 적었다는 표시(-shm 파일의 머리말)는 아직 붙이지 않는다. 돌려준 함수를 부르면 붙는다.
   * 진짜 SQLite도 내용을 디스크에 다 옮긴 뒤에야 표시를 붙여서, 그 사이에는 새 내용이 보이지 않는다
   */
  unfinished(work) {
    this.shm ??= fs.openSync(`${this.file}-shm`, 'r+');
    const read = () => {
      const head = Buffer.alloc(96);
      fs.readSync(this.shm, head, 0, head.length, 0);
      return head;
    };
    const write = head => fs.writeSync(this.shm, head, 0, head.length, 0);
    const before = read();
    this.all(work);
    const after = read();
    write(before);
    return () => write(after);
  }

  put(table, row) {
    const names = Object.keys(row);
    const holes = names.map(() => '?').join(', ');
    this.db
      .prepare(`INSERT OR REPLACE INTO ${table} (${names.join(', ')}) VALUES (${holes})`)
      .run(...Object.values(row));
    return this;
  }

  /** 대화의 한 단계. type 14 요청, 15 응답, 17 오류, 나머지는 도구. status 2 실행 중, 3 끝, 8 쓰는 중, 9 허락 기다림 */
  step(idx, type, status, { t = now(), source = type === 14 ? 4 : 2, error } = {}) {
    const when = { 1: sec(t), 2: 5e8 };
    const inside = idx % 2; // 오류 안내는 두 자리 가운데 한 곳에 적힌다
    return this.put('steps', {
      idx,
      step_type: type,
      status,
      metadata: protobuf({
        1: when,
        3: source,
        4: { 1: 'call', 2: 'tool', 3: '{"quota will reset after 9h":1}' },
        7: when,
        8: status === 3 ? when : undefined,
      }),
      error_details: error && inside ? protobuf({ 1: error, 7: 429 }) : null,
      step_payload: error
        ? protobuf({ 1: type, 24: { 3: { 1: inside ? '' : error, 7: 429 } } })
        : protobuf({ 1: type, 20: { 1: '대화 내용: quota reached. Resets in 9h' } }),
    });
  }

  /** step 단계의 응답에 쓴 토큰 */
  spent(idx, step, think, reply, { t, id = `${path.basename(this.file)}-r${idx}` } = {}) {
    return this.put('gen_metadata', {
      idx,
      data: protobuf({
        1: {
          1: '긴 안내문 '.repeat(2000),
          4: { 1: 1016, 2: 40000, 3: think + reply, 5: 30000, 9: think, 10: reply, 11: id || undefined },
          9: t ? { 4: { 1: sec(t) } } : { 10: { 1: 7 } },
        },
        2: Buffer.from([step]),
        4: 'run',
      }),
    });
  }

  /** 끝났다는 표시. why 4가 보통의 끝, last는 마지막 단계 */
  end(idx, why, last) {
    return this.put('executor_metadata', { idx, data: protobuf({ 1: why, 2: 1, 3: last, 9: 'run' }) });
  }
}
