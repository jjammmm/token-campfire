// Electron 안에서 도는 시험들이 함께 쓰는 것: 맥 기능을 엿보도록 바꿔 놓고 main.js를 켠 뒤, 창과 메뉴를 다룬다
import fs from 'node:fs';
import path from 'node:path';
import { BrowserWindow, Menu, Tray, app, shell } from 'electron';
import { FLOOR, MX } from '../../app/art/kit.js';
import { add } from '../fake.mjs';
import { result, until, wait } from '../kit.mjs';

export { app };
export const home = process.env.FIRE_HOME;

// ─────────────────────────── 엿보기

/** main.js가 맥에 시킨 일들 */
export const seen = { tray: null, title: '', menu: null, popups: [], ignore: [], opened: [] };

/** 가짜 로그인 항목. 진짜는 건드리지 않는다. next는 켜 달라고 했을 때 될 상태 */
export const loginItem = { status: 'not-registered', next: 'enabled' };

function spy(type, method, note, pass = true) {
  const was = type.prototype[method];
  type.prototype[method] = function (...args) {
    note(this, ...args);
    return pass ? was.apply(this, args) : undefined;
  };
}
spy(Tray, 'setImage', tray => {
  seen.tray = tray;
});
spy(Tray, 'setTitle', (_, title) => {
  seen.title = title;
});
spy(Tray, 'setContextMenu', (_, menu) => {
  seen.menu = menu;
});
spy(Menu, 'popup', menu => seen.popups.push(menu), false);
spy(BrowserWindow, 'setIgnoreMouseEvents', (_, on) => seen.ignore.push(on));
for (const show of ['show', 'showInactive']) spy(BrowserWindow, show, win => win.setOpacity(0));
app.focus = () => {}; // 시험하는 동안 쓰던 앱을 가리지 않는다
app.getLoginItemSettings = () => ({ status: loginItem.status });
app.setLoginItemSettings = ({ openAtLogin }) => {
  loginItem.status = openAtLogin ? loginItem.next : 'not-registered';
};
shell.openExternal = async url => {
  seen.opened.push(url);
};

// ─────────────────────────── 창

/** 주소가 file로 끝나는 창 */
export const windowOf = file =>
  BrowserWindow.getAllWindows().find(win => win.webContents.getURL().endsWith(`/${file}`));

/** 창 안에서 코드를 돌리고 값을 받는다 */
export const inside = (win, code) => win.webContents.executeJavaScript(code);

export function mouse(win, type, [x, y], more = {}) {
  const b = win.getBounds();
  win.webContents.sendInputEvent({ type, x, y, globalX: b.x + x, globalY: b.y + y, ...more });
}

/** 창을 찍어 투명도를 읽는다. x, y는 0~1. 아직 그려지지 않았으면 기다린다 */
export const alphaOf = win =>
  until(async () => {
    const image = await win.webContents.capturePage();
    const { width, height } = image.getSize();
    const dots = image.toBitmap();
    const scale = Math.sqrt(dots.length / 4 / width / height);
    const W = width * scale;
    const H = height * scale;
    const drawn = dots.some((v, i) => i % 4 === 3 && v);
    return drawn && ((x, y) => dots[(Math.floor(y * H) * W + Math.floor(x * W)) * 4 + 3]);
  });

/** 화면 위의 모닥불 창과, 자주 묻는 것들 */
class Pet {
  constructor(win) {
    this.win = win;
  }

  js(code) {
    return inside(this.win, code);
  }

  state() {
    return this.js(`(({ fire, burner }) => ({
      mood: fire.mood, area: fire.area(), say: fire.say, pop: fire.pop,
      beast: fire.beast?.kind ?? null, level: fire.level, rate: burner.rate,
    }))(hearth)`);
  }

  /** 불의 상태가 ask에 맞을 때까지 기다려 그 상태를 돌려준다 */
  when(ask) {
    return until(async () => {
      const state = await this.state();
      return ask(state) && state;
    });
  }

  /** 숯이 있는 자리 (창 안의 픽셀) */
  coal() {
    const dot = this.win.getBounds().width / (MX * 2);
    return [Math.floor(MX * dot), Math.floor((FLOOR - 2) * dot)];
  }
}

// ─────────────────────────── 메뉴

/** 메뉴에서 이름이 names로 시작하는 항목을 따라 들어간다 */
export const pick = (menu, ...names) =>
  names.reduce((at, name) => (at?.submenu ?? at)?.items.find(item => item.label.startsWith(name)), menu);

// ─────────────────────────── 기록

/** Claude Code의 기록에 줄을 덧붙인다. 줄은 fake.mjs로 만든다 */
export const write = (...lines) => add(path.join(home, '.claude/projects/p/s.jsonl'), ...lines);

// ─────────────────────────── 시험 하나를 돌리고 메뉴로 끈다

/**
 * claude가 false이면 어떤 AI의 기록 폴더도 없는 맥에서 시작한다.
 * 부르는 쪽에서 await하지 않는다: Electron은 첫 파일이 끝까지 실행된 다음에야 준비(ready)된다
 */
export async function run(test, { claude = true } = {}) {
  if (claude) fs.mkdirSync(path.join(home, '.claude/projects/p'), { recursive: true });
  await import('../../main.js');
  await app.whenReady();
  try {
    const win = await until(() => windowOf('pet.html'));
    const pet = new Pet(win);
    await until(() => win.isVisible());
    await until(() => pet.js('!!window.hearth && hearth.fire.t > 0'));
    await until(() => seen.menu);
    await test(pet);
  } catch (e) {
    result.bad++;
    console.log('실패 시험이 멈춤 →', e.stack);
  }
  app.on('will-quit', () => fs.writeFileSync(path.join(home, 'quit'), ''));
  pick(seen.menu, '종료').click();
  await wait(5000);
  app.exit(1);
}
