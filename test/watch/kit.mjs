// 감시기 시험들이 함께 쓰는 것: 묶음마다 가짜 집과 감시기를 하나씩 두고, 기록을 덧붙이며 나오는 신호를 본다
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { check, result, wait } from '../kit.mjs';
import { add, now } from '../fake.mjs';

const WATCHER = path.join(import.meta.dirname, '../../app/watch.js');
const env = { ...process.env, CODEX_HOME: '', CLAUDE_CONFIG_DIR: '' }; // 진짜 기록 폴더는 보지 않는다
const midnight = new Date().setHours(0, 0, 0, 0);

export const EARLIER = Math.max(now() - 300e3, midnight + 1000); // 감시기를 켜기 전, 오늘
export const YESTERDAY = midnight - 3600e3;
export const delays = []; // 적고 나서 알아채기까지 걸린 시간들

/** 신호 한 줄을 짧게: g, w, i는 그대로, u는 토큰 수, l은 AI와 풀리는 때까지 */
const brief = ([kind, ...rest]) => {
  if (kind === 'u') return `u:${rest[2]}`;
  if (kind === 'l') return `l:${rest[0]}:${rest[1]}`;
  return kind;
};

class Bench {
  constructor() {
    this.home = fs.mkdtempSync(path.join(os.tmpdir(), '불 멍-')); // 사용자 폴더 이름에 한글이나 빈칸이 있는 컴퓨터도 많다
    this.claude = this.at('.claude/projects/p/a.jsonl');
    this.codex = this.at('.codex/sessions/2026/12/22/rollout-a.jsonl');
    this.gemini = this.at('.gemini/tmp/p/chats/session-a.jsonl');
    for (const file of [this.claude, this.codex]) fs.mkdirSync(path.dirname(file), { recursive: true });
    this.signals = []; // [때, 신호, …]
    this.said = [];
  }

  at(file) {
    return path.join(this.home, file);
  }

  async start() {
    this.watcher = spawn(process.execPath, [WATCHER, this.home], { env });
    this.watcher.stderr.on('data', text => {
      result.bad++;
      this.said.push(`실패 감시기 오류: ${text}`);
    });
    let rest = '';
    this.watcher.stdout.on('data', text => {
      const lines = (rest + text).split('\n');
      rest = lines.pop();
      for (const line of lines) this.signals.push([now(), ...line.split('\t')]);
    });
    await wait(1500);
  }

  async stop() {
    this.watcher.kill();
    await once(this.watcher, 'exit'); // 윈도우에서는 열려 있는 파일을 지울 수 없다
    fs.rmSync(this.home, { recursive: true, maxRetries: 5 });
  }

  check(name, is, want) {
    check(name, is, want, line => this.said.push(line));
  }

  /** 그때부터 나온 신호들. 살아 있다는 신호(h)는 뺀다 */
  since(t) {
    return this.signals.filter(([at, kind]) => at >= t && kind !== 'h');
  }

  seen(t) {
    return this.since(t)
      .map(([, ...signal]) => brief(signal))
      .join(' ');
  }

  /** 처음 나온 kind 신호의 내용. 없으면 null */
  first(kind) {
    const signal = this.signals.find(([, name]) => name === kind);
    return signal ? signal.slice(2).join(' ') : null;
  }

  /** 일을 하고, 그 뒤에 나온 신호가 want와 같은지 본다 */
  async act(name, work, want, ms = 800) {
    const t = now();
    work();
    await wait(ms);
    const [signal] = this.since(t);
    if (signal) delays.push(signal[0] - t);
    this.check(name, this.seen(t), want);
  }

  /** 파일에 한 줄 적는다 */
  write(name, file, line, want) {
    return this.act(name, () => add(file, line), want);
  }
}

/** before는 감시기를 켜기 전에 있던 기록, live는 켠 뒤에 일어나는 일 */
export async function group(title, before, live) {
  const bench = new Bench();
  before(bench);
  await bench.start();
  await live(bench);
  await bench.stop();
  console.log([`[${title}]`, ...bench.said].join('\n'));
}
