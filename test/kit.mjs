// 시험들이 함께 쓰는 것: 확인하고 한 줄로 적기, 기다리기
import { setTimeout as wait } from 'node:timers/promises';

export { wait };
export const result = { bad: 0 };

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
