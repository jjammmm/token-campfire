// 불의 세기마다 눈에 보이는 불꽃 넓이의 평균을 잰다. 여러 코어에 나눠 돌린다 (npm run fit, npm test가 쓴다)
import os from 'node:os'; import { createRequire } from 'node:module'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { canvas } from './shots.mjs';
function one({ L, seed, seconds }) { // 처음 6초는 불이 자리 잡는 시간이라 세지 않는다
  const { Campfire } = createRequire(import.meta.url)('../app/fire.js'), f = new Campfire(canvas(), seed); f.level = L; let sum = 0, n = 0, busy = 0;
  for (let i = 0; i < (seconds + 6) * 24; i++) { const t = performance.now(); f.step(1 / 24); if (i % 3 === 0) { f.draw(); if (i >= 144) { sum += f.area(); n++; } } busy += performance.now() - t; }
  return { L, area: sum / n, ms: busy / ((seconds + 6) * 24) };
}
export async function measure(levels, { seeds = 6, seconds = 40, from = 100 } = {}) { // [{ L, area }] 세기마다 평균
  const jobs = levels.flatMap((L, i) => Array.from({ length: seeds }, (_, s) => ({ L, seed: from + s * 17 + i, seconds }))), out = new Map(levels.map(L => [L, []]));
  await Promise.all(Array.from({ length: Math.min(jobs.length, Math.max(2, os.availableParallelism() - 2)) }, () => new Promise((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: 'measure' }), next = () => { const j = jobs.shift(); if (j) w.postMessage(j); else { w.terminate(); done(); } };
    w.on('message', r => { out.get(r.L).push(r); next(); }); w.on('error', fail); next(); })));
  const mean = (a, k) => a.reduce((s, r) => s + r[k], 0) / a.length; return levels.map(L => ({ L, area: mean(out.get(L), 'area'), ms: mean(out.get(L), 'ms') }));
}
if (!isMainThread && workerData === 'measure') parentPort.on('message', j => parentPort.postMessage(one(j)));
