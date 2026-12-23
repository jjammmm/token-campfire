// 임시 점검: 조건을 하나씩 바꿔 가며 앱을 켜서 속도를 잰다
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import electron from 'electron';

console.log(os.cpus()[0].model, os.availableParallelism(), '코어', Math.round(os.totalmem() / 2 ** 30), 'GB');
const fire = path.join(import.meta.dirname, '../../app/art/fire.js');
const code = fs.readFileSync(fire, 'utf8');
for (const VARIANT of process.argv.slice(2)) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'fire-probe-'));
  if (VARIANT.includes('cpu'))
    fs.writeFileSync(
      fire,
      code.replace("getContext('2d')", "getContext('2d', { willReadFrequently: true })"),
    );
  const app = spawn(electron, [path.join(import.meta.dirname, 'app.mjs')], {
    env: {
      ...process.env,
      VARIANT,
      FIRE_HOME: home,
      CODEX_HOME: '',
      CLAUDE_CONFIG_DIR: '',
      ...(VARIANT.includes('mac') && { FIRE_SYSTEM: 'darwin' }),
    },
    stdio: ['ignore', 'inherit', 'ignore'],
  });
  const late = setTimeout(() => app.kill(), 40e3);
  const [exit] = await once(app, 'close');
  clearTimeout(late);
  if (exit) console.log('  끝난 번호', exit);
  fs.writeFileSync(fire, code);
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 5 });
}
