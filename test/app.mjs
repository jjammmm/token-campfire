// 실제 Electron 창으로 앱의 동작을 확인한다 (npm run test:app). test/app/의 시험들을 동시에 띄운다.
// 저마다 빈 집(가짜 기록 폴더)을 쓰고, 창은 투명도 0으로 띄워 화면을 가리지 않는다. 끝난 뒤 남은 프로그램이 없는지도 본다
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import electron from 'electron';
import { FLAGS, together, until, users } from './kit.mjs';

const onMac = process.platform === 'darwin';
const PARTS = [
  { file: 'window', title: '창과 메뉴' },
  { file: 'fire', title: '불과 변신' },
  { file: 'rest', title: '한도와 쉬는 불' },
  { file: 'google', title: 'Gemini CLI와 Antigravity' },
  { file: 'speeds', title: '토큰 속도 기준 창' },
  { file: 'words', title: '네 말', flags: ['--lang=ja'] }, // 일본어를 쓰는 컴퓨터에서 켠다
  { file: 'mac', title: '맥에서만 다른 것', skip: !onMac },
  {
    file: 'windows',
    title: '윈도우에서만 다른 것',
    env: { FIRE_SYSTEM: 'win32' }, // 맥에서도 윈도우용 코드로 켠다
    flags: ['--force-device-scale-factor=1.25'],
  },
];

async function run({ file, title, env, flags = [] }) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'fire-app-'));
  const app = spawn(electron, [...FLAGS, ...flags, path.join(import.meta.dirname, 'app', `${file}.mjs`)], {
    env: {
      ...process.env,
      FIRE_HOME: home,
      CODEX_HOME: '',
      CLAUDE_CONFIG_DIR: '',
      ELECTRON_FORCE_IS_PACKAGED: '1', // 더블클릭으로 여는 앱처럼
      ...env,
    },
  });
  const late = setTimeout(() => app.kill('SIGKILL'), 50e3);
  let out = '';
  let errors = '';
  app.stdout.on('data', text => {
    out += text;
  });
  app.stderr.on('data', text => {
    errors += text;
  });
  const [code, signal] = await once(app, 'close');
  clearTimeout(late);
  const quit = code === 0 && fs.existsSync(path.join(home, 'quit'));
  const gone = await until(() => !users(home), 3000);
  console.log(
    `━━ ${title}\n${out}` +
      `${quit ? '통과' : '실패'} 메뉴의 종료로 앱이 꺼진다${quit ? '' : ` → ${code} ${signal ?? ''} ${errors}`}\n` +
      `${gone ? '통과' : '실패'} 앱을 끄면 남는 프로그램이 없다\n`,
  );
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 5 });
  return quit && gone && !out.includes('실패');
}

const wanted = process.argv.slice(2);
const parts = PARTS.filter(({ file, skip }) => !skip && (!wanted.length || wanted.includes(file)));
const good = await together(parts, run);
process.exit(good.every(Boolean) ? 0 : 1);
