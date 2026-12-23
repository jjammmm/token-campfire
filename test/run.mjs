// npm test: 세 가지 시험을 동시에 돌리고 묶어서 보여 준다
import { spawn } from 'node:child_process'; let bad = 0;
await Promise.all([['감시기', 'watch.mjs'], ['숫자와 장면', 'logic.mjs'], ['불 넓이 비례', 'area.mjs']].map(([name, file]) => new Promise(done => { let out = ''; const p = spawn(process.execPath, [new URL(file, import.meta.url).pathname]); p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; }); p.on('close', c => { if (c) bad = 1; console.log(`━━ ${name}: ${c ? '실패' : '통과'}\n${out}`); done(); }); })));
process.exit(bad);
