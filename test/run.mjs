// npm test: 시험들을 동시에 돌리고 묶어서 보여 준다
import { spawn } from 'node:child_process';
import path from 'node:path';
import { together } from './kit.mjs';

const here = file => path.join(import.meta.dirname, file);
const tool = file => here(path.join('../node_modules', file));
const PARTS = [
  ['감시기', here('watch.mjs')],
  ['숫자와 규칙', here('logic.mjs')],
  ['장면', here('scene.mjs')],
  ['불 넓이 비례', here('area.mjs')],
  ['소개 글', here('readme.mjs')],
  ['설치 화면', here('installer.mjs')],
  ['코드 검사', tool('eslint/bin/eslint.js'), '.'],
  ['코드 모양', tool('prettier/bin/prettier.cjs'), '--check', '.'],
];

const run = ([name, ...args]) =>
  new Promise(done => {
    const p = spawn(process.execPath, args, { cwd: here('..') });
    let out = '';
    for (const stream of [p.stdout, p.stderr]) {
      stream.on('data', text => {
        out += text;
      });
    }
    p.on('close', (code, signal) => {
      const good = code === 0; // 도중에 죽으면 code가 없다
      console.log(`━━ ${name}: ${good ? '통과' : `실패 (${signal ?? code})`}\n${out}`);
      done(good);
    });
  });

const good = await together(PARTS, run);
process.exit(good.every(Boolean) ? 0 : 1);
