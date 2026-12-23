// 실제 Electron 창으로 맥에서의 동작을 확인한다 (npm run test:app). test/app/의 시험들을 동시에 띄운다.
// 저마다 빈 집(가짜 기록 폴더)을 쓰고, 창은 투명도 0으로 띄워 화면을 가리지 않는다. 끝난 뒤 남은 프로그램이 없는지도 본다
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import electron from 'electron';

const PARTS = {
  window: '창과 메뉴',
  fire: '불과 변신',
  rest: '한도와 쉬는 불',
  google: 'Gemini CLI와 Antigravity',
  speeds: '토큰 속도 기준 창',
};

async function run([file, title]) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'fire-app-'));
  const app = spawn(electron, [path.join(import.meta.dirname, 'app', `${file}.mjs`)], {
    env: {
      ...process.env,
      FIRE_HOME: home,
      CODEX_HOME: '',
      CLAUDE_CONFIG_DIR: '',
      ELECTRON_FORCE_IS_PACKAGED: '1', // 더블클릭으로 여는 앱처럼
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
  const left = spawnSync('pgrep', ['-f', home]).stdout.toString().trim();
  console.log(
    `━━ ${title}\n${out}` +
      `${quit ? '통과' : '실패'} 메뉴의 종료로 앱이 꺼진다${quit ? '' : ` → ${code} ${signal ?? ''} ${errors}`}\n` +
      `${left ? '실패' : '통과'} 앱을 끄면 남는 프로그램이 없다\n`,
  );
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 5 });
  return quit && !left && !out.includes('실패');
}

const wanted = process.argv.slice(2);
const parts = Object.entries(PARTS).filter(([file]) => !wanted.length || wanted.includes(file));
const good = await Promise.all(parts.map(run));
process.exit(good.every(Boolean) ? 0 : 1);
