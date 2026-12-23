// npm test: 시험들을 동시에 돌리고 묶어서 보여 준다
import { spawn } from 'node:child_process';
import path from 'node:path';

const here = file => path.join(import.meta.dirname, file);
const tool = name => path.join(import.meta.dirname, '../node_modules/.bin', name);
const PARTS = [
  ['감시기', process.execPath, here('watch.mjs')],
  ['숫자와 규칙', process.execPath, here('logic.mjs')],
  ['장면', process.execPath, here('scene.mjs')],
  ['불 넓이 비례', process.execPath, here('area.mjs')],
  ['코드 검사', tool('eslint'), '.'],
  ['코드 모양', tool('prettier'), '--check', '.'],
];

const run = ([name, command, ...args]) =>
  new Promise(done => {
    const p = spawn(command, args, { cwd: path.join(import.meta.dirname, '..') });
    let out = '';
    for (const stream of [p.stdout, p.stderr]) {
      stream.on('data', text => {
        out += text;
      });
    }
    p.on('close', code => {
      console.log(`━━ ${name}: ${code ? '실패' : '통과'}\n${out}`);
      done(code);
    });
  });

const codes = await Promise.all(PARTS.map(run));
process.exit(codes.some(Boolean) ? 1 : 0);
