// 만들어 둔 앱(npm run pack)을 켜고 진짜 마우스로 눌러 본다 (npm run test:real). 윈도우에서만 되고, 깃허브의 윈도우 컴퓨터가 돌린다.
// 마우스를 움직이고 화면을 찍는 일은 hand.ps1이 한다. 눈으로 볼 사진은 dist/shots에 남는다
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { FLOOR } from '../app/art/kit.js';
import { menuOf } from '../app/menu.js';
import { DEFAULTS } from '../app/settings.js';
import { at } from '../scripts/kit.mjs';
import { about } from '../scripts/pack/code.mjs';
import { add, answer, ask } from './fake.mjs';
import { check, result, until, users, wait } from './kit.mjs';

const NAME = about.productName;
const exe = at('dist', NAME, `${NAME}.exe`);
const shots = at('dist/shots');
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'fire-real-'));
const write = (...lines) => add(path.join(home, '.claude/projects/p/s.jsonl'), ...lines);

// ─────────────────────────── 손과 눈

const shell = args => spawn('pwsh', ['-NoProfile', ...args], { stdio: ['pipe', 'pipe', 'inherit'] });
const helper = shell(['-File', path.join(import.meta.dirname, 'hand.ps1')]);
const answers = readline.createInterface({ input: helper.stdout })[Symbol.asyncIterator]();

/** 한 가지를 시키고 답을 받는다 */
async function hand(...order) {
  helper.stdin.write(`${order.join('\t')}\n`);
  return (await answers.next()).value;
}
const shoot = name => hand('shoot', path.join(shots, `${name}.png`));

async function click(button, [x, y]) {
  await hand('move', x, y);
  await wait(150);
  await hand('down', button);
  await wait(80);
  await hand('up', button);
  await wait(700);
}

/** 앱의 보이는 창들. 메뉴도 창 하나로 센다 */
const windows = async () =>
  (await hand('windows', NAME))
    .split('\t')
    .filter(Boolean)
    .map(line => {
      const [title, ...box] = line.split('|');
      const [left, top, right, bottom] = box.map(Number);
      return { title, left, top, right, bottom };
    });
const find = async title => (await windows()).find(win => win.title === title);

/** 창이 차지하는 자리: 왼쪽, 위, 너비, 높이 */
const boxOf = ({ left, top, right, bottom }) => [left, top, right - left, bottom - top];

/** 숯이 있는 자리 */
const coal = ({ left, right, top }) => [Math.round((left + right) / 2), top + (FLOOR - 2) * DEFAULTS.dot];

/** 우클릭 메뉴에서 이름이 label로 시작하는 항목을 키보드로 고른다 */
async function choose(label) {
  const look = { settings: DEFAULTS, today: 0, shown: true, login: false, barText: false };
  const items = menuOf(look, {}).filter(item => item.type !== 'separator' && item.enabled !== false);
  await click('right', coal(await find(NAME)));
  await hand('keys', `{DOWN ${items.findIndex(item => item.label.startsWith(label)) + 1}}{ENTER}`);
}

// ─────────────────────────── 시험

/** 모닥불 뒤에 놓을 하얀 창 */
const BEHIND = `Add-Type -AssemblyName System.Windows.Forms
([Windows.Forms.Form]@{ Text = '다른 앱'; WindowState = 'Maximized'; BackColor = 'White' }).ShowDialog()`;

async function test(app) {
  check('탐색기에 보이는 이름과 버전', await hand('about', exe), `${NAME}|${about.version}`);
  await hand('icon', exe, path.join(shots, '0 아이콘.png'));

  const pet = await until(() => find(NAME), 20e3);
  check('모닥불이 뜬다', !!pet);
  await wait(2000);
  write(ask('안녕'), answer('a', 9000, 'tool_use'));
  await wait(4000);
  await shoot('1 모닥불');
  {
    const [seen, changed] = (await hand('watch', ...boxOf(pet), 3000)).split('|').map(Number);
    const each = count => Math.round(count / 3);
    check(`불이 움직인다: 화면이 초당 ${each(changed)}번 바뀐다 (${each(seen)}번 찍음)`, each(changed) >= 12);
  }

  await click('left', [pet.left + 10, pet.top + 10]);
  check('빈 곳을 누르면 뒤에 있는 앱이 눌린다', await hand('front'), '다른 앱');

  const { length } = await windows();
  const open = async () => (await windows()).length > length;
  await click('right', coal(pet));
  await shoot('2 메뉴');
  check('불을 우클릭하면 메뉴가 뜬다', await open());
  await click('left', [200, 300]);
  check('다른 곳을 누르면 메뉴가 닫힌다', [await open(), await hand('front')], [false, '다른 앱']);
  await click('right', coal(pet));
  await hand('keys', '{ESC}');
  await wait(500);
  check('Esc를 눌러도 메뉴가 닫힌다', await open(), false);

  const [x, y] = coal(pet);
  await hand('move', x, y);
  await wait(200);
  await hand('down', 'left');
  for (let i = 1; i <= 20; i++) {
    await hand('move', x - i * 10, y - i * 5);
    await wait(16);
  }
  await hand('up', 'left');
  await wait(500);
  const moved = await find(NAME);
  await shoot('3 옮긴 모닥불');
  check('끌면 따라온다', [moved.left - pet.left, moved.top - pet.top], [-200, -100]);
  check('옮겨도 크기는 그대로다', moved.right - moved.left, pet.right - pet.left);

  await choose('토큰 속도 기준');
  check('토큰 속도 기준 창이 열린다', !!(await until(() => find('토큰 속도 기준'))));
  await wait(2500);
  await shoot('4 토큰 속도 기준');
  await hand('keys', '%{F4}');
  check('Alt+F4로 닫힌다', await until(async () => !(await find('토큰 속도 기준'))));

  const ended = once(app, 'exit');
  await choose('종료');
  const [code] = await Promise.race([ended, wait(8000, ['꺼지지 않음'])]);
  check('메뉴의 종료로 앱이 꺼진다', code, 0);
  check('앱을 끄면 남는 프로그램이 없다', await until(() => !users(home)));
}

fs.rmSync(shots, { recursive: true, force: true });
fs.mkdirSync(shots, { recursive: true });
write(ask('어제 하던 일', Date.now() - 600e3));
const behind = shell(['-Command', BEHIND]);
await wait(4000);
const app = spawn(exe, { env: { ...process.env, FIRE_HOME: home }, stdio: 'ignore' });
try {
  await test(app);
} catch (e) {
  result.bad++;
  console.log('실패 시험이 멈춤 →', e.stack);
  await shoot('멈췄을 때');
}
for (const program of [app, behind, helper]) program.kill();
await wait(500);
fs.rmSync(home, { recursive: true, force: true, maxRetries: 5 });
process.exit(result.bad ? 1 : 0);
