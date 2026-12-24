// 더블클릭으로 여는 앱을 dist/에 만든다. 맥에서 돌리면 맥용, 윈도우에서 돌리면 윈도우용이 나온다
//   npm run pack            만들고, 잠깐 켜서 제대로 뜨는지 본다
//   npm run pack -- 묶기    다른 사람에게 건넬 파일 하나로 묶는다 (맥. 윈도우용은 깃허브가 묶어 준다)
//   npm run pack -- 설치    응용 프로그램 폴더로 옮기고 새 앱으로 다시 켠다 (맥)
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { at } from './kit.mjs';
import { about } from './pack/code.mjs';

const { out, exe, build, wrap, install } = await import(
  process.platform === 'win32' ? './pack/windows.mjs' : './pack/mac.mjs'
);

async function tryOut() {
  // 빈 집을 주고 진짜로 띄운다. 화면 코드가 돌아야 감시기가 켜지므로, 감시기의 첫 신호가 오면 다 된 것이다.
  // Antigravity 폴더를 알아보는지(a 1)로 SQLite를 읽을 수 있는지도 본다
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'fire-pack-'));
  const start = Date.now();
  fs.mkdirSync(path.join(home, '.gemini/antigravity/conversations'), { recursive: true });
  const app = spawn(exe, { env: { ...process.env, FIRE_HOME: home, FIRE_DEBUG: '1' } });
  const ended = once(app, 'exit');
  let said = '';
  for (const stream of [app.stdout, app.stderr]) {
    stream.on('data', text => {
      said += text;
    });
  }
  const lit = () => /\bn\t0$/m.test(said) && /\br\ta\t1$/m.test(said);
  const running = () => app.exitCode === null && app.signalCode === null;
  while (!lit() && running() && Date.now() - start < 15e3) await wait(50);
  const seconds = ((Date.now() - start) / 1000).toFixed(1);
  app.kill();
  await ended;
  await wait(300);
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 5 });
  if (!lit()) throw new Error(`켜 보기: 실패\n${said}`);
  console.log(`켜 보기: 통과 (${seconds}초 만에 불이 붙음)`);
}

/** 파일이나 폴더의 크기. 바로가기가 가리키는 것은 두 번 세지 않는다 */
function bytes(file) {
  const stat = fs.lstatSync(file);
  if (!stat.isDirectory()) return stat.size;
  return fs.readdirSync(file).reduce((sum, name) => sum + bytes(path.join(file, name)), 0);
}

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(at('dist'), { recursive: true });
build();
console.log(`dist/${path.basename(out)} ${about.version}, ${Math.round(bytes(out) / 2 ** 20)}MB`);
await tryOut();
if (process.argv[2] === '묶기') {
  const file = wrap();
  console.log(`dist/${path.basename(file)} ${Math.round(bytes(file) / 2 ** 20)}MB로 묶었습니다`);
}
if (process.argv[2] === '설치') console.log(`${await install()}에 넣고 켰습니다`);
