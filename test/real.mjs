// 만들어 둔 앱(npm run pack)을 켜고 진짜 마우스로 눌러 본다 (npm run test:real). 윈도우에서만 되고, 깃허브의 윈도우 컴퓨터가 돌린다.
// 화면 배율을 100%, 125%, 150%로 바꿔 가며 해 본다. 눈으로 볼 사진은 dist/shots에 남는다
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FLOOR, GH, GW } from '../app/art/kit.js';
import { DEFAULTS, DOTS } from '../app/settings.js';
import { LANGUAGES, speaker } from '../app/words.js';
import { at } from '../scripts/kit.mjs';
import { about } from '../scripts/pack/code.mjs';
import { add, answer, ask } from './fake.mjs';
import { KEY, click, drag, hand, letGo, openPaper, windowsOf } from './hand.mjs';
import { FLAGS, check, result, until, users, wait } from './kit.mjs';

const NAME = about.productName;
const PAPER = '다른 앱';
const exe = at('dist', NAME, `${NAME}.exe`);
const shots = at('dist/shots');
const shoot = name => hand('shoot', path.join(shots, `${name}.png`));

/** 두 픽셀까지는 같은 것으로 본다. 배율이 어중간하면 창의 자리가 조금 어긋난다 */
const near = (is, want) => (is.every((v, i) => Math.abs(v - want[i]) <= 2) ? want : is);

/** 켜 둔 앱 하나 */
class App {
  constructor(scale) {
    this.scale = scale;
    this.dot = Math.round(DOTS[DEFAULTS.size] * scale); // 모닥불의 점 하나가 화면에서 차지하는 픽셀 수
    this.home = fs.mkdtempSync(path.join(os.tmpdir(), 'fire-real-'));
    this.write(ask('어제 하던 일', Date.now() - 600e3));
    this.program = this.open();
  }

  /** 앱을 연다. 이미 켜져 있으면 켜진 앱을 부르고 스스로 꺼진다 */
  open() {
    return spawn(exe, [...FLAGS, `--force-device-scale-factor=${this.scale}`], {
      env: { ...process.env, FIRE_HOME: this.home },
      stdio: 'ignore',
    });
  }

  write(...lines) {
    add(path.join(this.home, '.claude/projects/p/s.jsonl'), ...lines);
  }

  async find(title) {
    return (await windowsOf(NAME)).find(win => win.title === title);
  }

  /** 숯이 있는 자리 */
  async coal() {
    const { left, top, width } = await this.find(NAME);
    return [Math.round(left + width / 2), top + (FLOOR - 2) * this.dot];
  }

  /** 메뉴가 열려 있는지. 메뉴를 열기 전의 창이 몇 개인지 알아야 한다 */
  async hasMenu(windows) {
    return (await windowsOf(NAME)).length > windows;
  }

  /** 이름이 name에 맞는 단추나 메뉴 항목의 한가운데. 작업 표시줄에서도 찾는다 */
  async button(name) {
    const place = await until(() => hand('button', name, NAME), 3000);
    if (!place) throw new Error(`'${name}'을 찾지 못했다`);
    return place.split('|').map(Number);
  }

  /** 열려 있는 메뉴에서 label로 시작하는 항목을 고른다. 작업 표시줄에서 뜬 메뉴에는 방향키가 가지 않아서 늘 마우스로 누른다 */
  async choose(label) {
    await click('left', await this.button(`^${label.replace(/[()]/g, '\\$&')}`));
  }

  /** 모닥불이 있는 자리를 지켜본다. 초당 [찍은 수, 달라진 수] */
  async watch(seconds) {
    const { left, top, width, height } = await this.find(NAME);
    const seen = await hand('watch', left, top, width, height, seconds * 1000);
    return seen.split('|').map(count => Math.round(count / seconds));
  }

  async quit() {
    const ended = once(this.program, 'exit');
    await click('right', await this.coal());
    await this.choose('종료');
    const [code] = await Promise.race([ended, wait(8000, ['꺼지지 않음'])]);
    check('메뉴의 종료로 앱이 꺼진다', code, 0);
    check('앱을 끄면 남는 프로그램이 없다', await until(() => !users(this.home)));
  }

  async clean() {
    this.program.kill();
    await until(() => !users(this.home)); // 쓰고 있는 파일은 지울 수 없다
    fs.rmSync(this.home, { recursive: true, force: true, maxRetries: 5 });
  }
}

/** 불이 타고, 누르고, 끌고, 창을 열고 닫는다 */
async function touch(app) {
  const { scale, dot } = app;
  const pet = await until(() => app.find(NAME), 20e3);
  check('모닥불이 뜬다', near([pet.width, pet.height], [GW * dot, GH * dot]), [GW * dot, GH * dot]);
  await wait(2000);
  app.write(ask('안녕'), answer('a', 9000, 'tool_use'));
  await wait(4000);
  await shoot(`${scale * 100}% 모닥불`);
  {
    const seconds = 3;
    const before = await hand('cpu', NAME);
    const [taken, changed] = await app.watch(seconds);
    const busy = Math.round((((await hand('cpu', NAME)) - before) / seconds) * 100);
    check(`불이 움직인다: 초당 ${changed}번 (${taken}번 찍음, 한 코어의 ${busy}%)`, changed >= 15);
  }

  await click('left', [pet.left + 10, pet.top + 10]);
  check('빈 곳을 누르면 뒤에 있는 앱이 눌린다', await hand('front'), PAPER);

  const { length } = await windowsOf(NAME);
  await click('right', await app.coal());
  await shoot(`${scale * 100}% 메뉴`);
  check('불을 우클릭하면 메뉴가 뜬다', await app.hasMenu(length));
  await click('left', [200, 300]);
  check('다른 곳을 누르면 메뉴가 닫힌다', [await app.hasMenu(length), await hand('front')], [false, PAPER]);
  await click('right', await app.coal());
  await hand('keys', '{ESC}');
  await wait(500);
  check('Esc를 눌러도 메뉴가 닫힌다', await app.hasMenu(length), false);

  const way = [-200, -40];
  await drag(await app.coal(), way);
  const moved = await app.find(NAME);
  check('끌면 따라온다', near([moved.left - pet.left, moved.top - pet.top], way), way);
  check('옮겨도 크기는 그대로다', near([moved.width, moved.height], [pet.width, pet.height]), [
    pet.width,
    pet.height,
  ]);

  await speeds(app, '토큰 속도 기준', `${scale * 100}% 토큰 속도 기준`);
}

/** '토큰 속도 기준' 창을 열어 찍고 닫는다. title은 메뉴와 창에 보이는 이름 */
async function speeds(app, title, picture) {
  await click('right', await app.coal());
  await app.choose(title);
  const win = await until(() => app.find(title));
  await wait(2500);
  await shoot(picture);
  check(`'${title}' 창이 화면 안에 열린다`, win && win.left >= 0 && win.top >= 0);
  await click('left', [win.left + win.width - 22 * app.scale, win.top + 18 * app.scale]);
  check('오른쪽 위의 단추로 닫힌다', await until(async () => !(await app.find(title))));
}

/** 작업 표시줄의 작은 모닥불로 숨기고, 앱을 다시 열어 불러낸다 */
async function bar(app) {
  await click('left', await app.button('Hidden Icons|숨겨진 아이콘'));
  const mini = await app.button(`${NAME}: 오늘`);
  await hand('move', ...mini);
  await wait(1500);
  await shoot('작업 표시줄');
  await click('left', mini);
  await shoot('작업 표시줄 메뉴');
  await app.choose('모닥불 숨기기');
  check('작업 표시줄의 작은 모닥불을 눌러 숨길 수 있다', await until(async () => !(await app.find(NAME))));
  const [code] = await once(app.open(), 'exit');
  check('숨긴 채로 앱을 다시 열면 나타난다', [code, !!(await until(() => app.find(NAME)))], [0, true]);
}

/** 로그인할 때 자동으로 켜기: 윈도우의 자동 실행 목록에 오르고 내린다. 이미 올라 있으면 건드리지 않는다 */
async function login(app) {
  const listed = async () => (await hand('login')).split('\t').filter(line => line.includes(`${NAME}.exe`));
  if ((await listed()).length) return;
  const flip = async () => {
    await click('right', await app.coal());
    await app.choose('로그인할 때');
    return listed();
  };
  check('로그인할 때 자동으로 켜기를 고르면 목록에 오른다', await flip(), [`"${exe}"`]);
  check('다시 고르면 내려온다', await flip(), []);
}

/** 데스크톱을 새로 만들어 옮겨 가도, 다른 앱이 화면을 가득 채워도 모닥불이 보인다 */
async function everywhere(app) {
  const seen = async name => {
    await shoot(name);
    return (await app.watch(2))[1] > 5;
  };
  await hand('press', KEY.win, KEY.ctrl, KEY.d);
  await wait(2000);
  const away = (await hand('front')) !== PAPER;
  check('다른 데스크톱에서도 보인다', [away, await seen('다른 데스크톱')], [true, true]);
  await hand('press', KEY.win, KEY.ctrl, KEY.f4); // 만든 데스크톱을 닫고 돌아온다
  await wait(2000);

  const tall = async () => (await windowsOf('pwsh')).find(win => win.title === PAPER).height;
  const was = await tall();
  await click('left', [200, 300]);
  await hand('keys', '{F11}');
  await wait(1000);
  check('전체 화면에서도 보인다', [(await tall()) > was, await seen('전체 화면')], [true, true]);
  await hand('keys', '{F11}');
  await wait(1000);
}

/** 컴퓨터가 바빠 앱이 한동안 답하지 못해도 곧바로 다시 누를 수 있다. 윈도우는 답이 늦는 앱에 마우스 소식을 끊는다고 한다 */
async function freeze(app) {
  const { pid } = app.program;
  await hand('pause', pid);
  for (let i = 0; i < 20; i++) await hand('move', 200 + i, 300); // 움직일 때마다 윈도우가 0.3초씩 답을 기다린다
  await hand('resume', pid);
  await wait(1000);
  const { length } = await windowsOf(NAME);
  await click('right', await app.coal());
  check('한동안 멈췄던 뒤에도 불을 누를 수 있다', await app.hasMenu(length));
  await hand('keys', '{ESC}');
  await wait(500);
}

/** 다른 세 말로 바꿔 가며 메뉴와 창을 찍는다. 알맞은 글꼴로 나오는지는 사진으로 본다 */
async function words(app) {
  let say = speaker('ko');
  const speak = async code => {
    await click('right', await app.coal());
    await app.choose(say('language'));
    await app.choose(LANGUAGES[code]);
    say = speaker(code);
  };
  for (const code of Object.keys(LANGUAGES).filter(other => other !== 'ko')) {
    await speak(code);
    await click('right', await app.coal());
    await shoot(`${code} 메뉴`);
    await hand('keys', '{ESC}');
    await wait(500);
    await speeds(app, say('speeds'), `${code} 토큰 속도 기준`);
  }
  await speak('ko');
}

const PASSES = [
  { scale: 1, steps: [touch, bar, login, everywhere, freeze, words] },
  { scale: 1.25, steps: [touch] },
  { scale: 1.5, steps: [touch] },
];

fs.rmSync(shots, { recursive: true, force: true });
fs.mkdirSync(shots, { recursive: true });
const paper = openPaper(PAPER);
await until(async () => (await hand('front')) === PAPER);
check('탐색기에 보이는 이름과 버전', await hand('about', exe), `${NAME}|${about.version}`);
await hand('icon', exe, path.join(shots, '아이콘.png'));
for (const { scale, steps } of PASSES) {
  console.log(`\n━━ 배율 ${scale * 100}%`);
  const app = new App(scale);
  try {
    for (const step of steps) await step(app);
    await app.quit();
  } catch (e) {
    result.bad++;
    console.log('실패 시험이 멈춤 →', e.stack);
    await shoot(`${scale * 100}% 멈췄을 때`);
  }
  await app.clean();
}
paper.kill();
letGo();
process.exit(result.bad ? 1 : 0);
