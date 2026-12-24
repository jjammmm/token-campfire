// 시험들이 함께 쓰는 것: 확인하고 한 줄로 적기, 기다리기, 나란히 돌리기, 남은 프로그램 찾기
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

export { wait };
export const result = { bad: 0 };

/** 어느 컴퓨터에서나 똑같이 시험하게 하는 깃발들: 움직임을 줄여 두었어도(깃허브의 윈도우가 그렇다) 보통의 불로, 무슨 말을 쓰든 우리말로 켠다 */
export const FLAGS = ['--force-prefers-no-reduced-motion', '--lang=ko'];

/** is가 want와 같은지 보고 결과를 한 줄로 적는다 */
export function check(name, is, want = true, print = console.log) {
  const [got, hope] = [is, want].map(value => JSON.stringify(value));
  if (got !== hope) result.bad++;
  print(got === hope ? `통과 ${name}` : `실패 ${name} → ${got} / 기대 ${hope}`);
}

/** ask()가 참이 될 때까지 기다려 그 값을 돌려준다. 끝내 아니면 false */
export async function until(ask, ms = 8000) {
  for (const start = Date.now(); Date.now() - start < ms; await wait(50)) {
    const got = await ask();
    if (got) return got;
  }
  return false;
}

/**
 * 일마다 run을 부르고 결과를 모은다. 하나가 끝나면 다음 것을 한다.
 * 코어가 적은 컴퓨터에서 한꺼번에 돌리면 서로 느려져 시험이 틀어지니, 코어 둘에 하나씩만 돌린다
 */
export async function together(jobs, run) {
  const left = [...jobs];
  const results = [];
  const lane = async () => {
    while (left.length) results.push(await run(left.shift()));
  };
  const lanes = Math.max(1, Math.floor(os.availableParallelism() / 2));
  await Promise.all(Array.from({ length: lanes }, lane));
  return results;
}

/** 그 집 폴더의 자료를 쓰고 있는 프로그램들의 번호. 없으면 빈 글자 */
export function users(home) {
  const name = path.basename(home);
  const windows = `Get-CimInstance Win32_Process |
    Where-Object { $_.CommandLine -like '*${name}*' -and $_.ProcessId -ne $PID } | ForEach-Object ProcessId`;
  const [command, ...args] =
    process.platform === 'win32' ? ['powershell', '-NoProfile', '-Command', windows] : ['pgrep', '-f', name];
  return spawnSync(command, args).stdout.toString().trim();
}
