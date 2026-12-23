// 불의 세기마다 눈에 보이는 불꽃 넓이의 평균을 잰다. 여러 코어에 나눠 돌린다 (npm run fit과 npm test가 쓴다)
import os from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { Campfire } from '../app/art/fire.js';
import { canvas } from './kit.mjs';

const SETTLE = 6; // 불이 자리 잡는 처음 몇 초는 세지 않는다

function one({ level, seed, seconds }) {
  const fire = new Campfire(canvas(), seed);
  const frames = (seconds + SETTLE) * 24;
  let sum = 0;
  let count = 0;
  const start = process.threadCpuUsage(); // 다른 프로그램에 밀려 기다린 시간은 세지 않는다
  fire.level = level;
  for (let i = 0; i < frames; i++) {
    fire.step(1 / 24);
    if (i % 3 === 0) {
      fire.draw();
      if (i >= SETTLE * 24) {
        sum += fire.area();
        count++;
      }
    }
  }
  const { user, system } = process.threadCpuUsage(start);
  return { level, area: sum / count, ms: (user + system) / 1000 / frames };
}

/** 세기마다 { level, area 평균 넓이, ms 한 장 계산에 걸린 시간 } */
export async function measure(levels, { seeds = 6, seconds = 40, from = 100 } = {}) {
  const jobs = levels.flatMap((level, i) =>
    Array.from({ length: seeds }, (_, s) => ({ level, seed: from + s * 17 + i, seconds })),
  );
  const results = [];
  const crew = Math.min(jobs.length, Math.max(2, os.availableParallelism() - 2));
  const work = () =>
    new Promise((done, fail) => {
      const worker = new Worker(new URL(import.meta.url));
      const next = () => {
        const job = jobs.shift();
        if (job) worker.postMessage(job);
        else worker.terminate().then(done);
      };
      worker.on('message', result => {
        results.push(result);
        next();
      });
      worker.on('error', fail);
      next();
    });
  await Promise.all(Array.from({ length: crew }, work));
  return levels.map(level => {
    const own = results.filter(r => r.level === level);
    const mean = key => own.reduce((sum, r) => sum + r[key], 0) / own.length;
    return { level, area: mean('area'), ms: mean('ms') };
  });
}

if (!isMainThread) parentPort.on('message', job => parentPort.postMessage(one(job)));
