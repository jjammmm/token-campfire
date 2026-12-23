// 감시기 시험: 가짜 기록을 실시간으로 덧붙이고 나오는 신호를 확인한다. 묶음들은 서로 상관이 없어 동시에 돌린다
import { result } from './kit.mjs';
import { delays } from './watch/kit.mjs';

const PARTS = ['claude', 'codex', 'gemini', 'antigravity', 'together'];
await Promise.all(PARTS.map(part => import(`./watch/${part}.mjs`)));

const mean = delays.reduce((sum, ms) => sum + ms, 0) / delays.length;
console.log(`알아채기까지 평균 ${Math.round(mean)}ms, 최대 ${Math.max(...delays)}ms`);
process.exit(result.bad ? 1 : 0);
