// 토큰멍: 창 둘, 기록 감시기, 화면 코드가 시키는 일을 맡는다.
// 맥과 윈도우에서 다른 일은 system/에, 그림과 계산, 화면 코드는 app/에 있다.
import os from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { BrowserWindow, app, ipcMain, screen, session, shell } from 'electron';
import { speaker } from './app/words.js';
import about from './package.json' with { type: 'json' };
import { Bar, buildMenu } from './system/bar.js';
import * as mac from './system/mac.js';
import * as windows from './system/windows.js';

const here = (...parts) => path.join(import.meta.dirname, ...parts);
const home = process.env.FIRE_HOME || os.homedir(); // FIRE_HOME으로 가짜 기록 폴더를 줄 수 있다
const debug = Boolean(process.env.FIRE_DEBUG);
const system = (process.env.FIRE_SYSTEM ?? process.platform) === 'win32' ? windows : mac; // FIRE_SYSTEM=win32로 윈도우용 코드를 맥에서 시험한다
let pet = null; // 화면 위의 모닥불
let placed = null; // 그 창을 놓은 자리와 크기. said는 놓은 직후 창이 답한 자리다
let speeds = null; // '토큰 속도 기준' 창
let watcher = null; // 기록 감시기

if (process.env.FIRE_HOME) app.setPath('userData', path.join(home, 'data')); // 시험할 때는 설정도 따로 둔다
if (!app.requestSingleInstanceLock()) app.quit(); // 불이 두 개 뜨지 않게

const tell = (...message) => {
  if (!pet.isDestroyed()) pet.webContents.send(...message);
};
const press = id => tell('menu', id); // 메뉴 항목을 누르면 그 이름(id)이 화면 코드의 press로 돌아간다
const bar = new Bar(system, press);
const areaOfPet = () => screen.getDisplayMatching(pet.getBounds()).workArea;
const areaOfCursor = () => screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;

// ─────────────────────────── 창

function openPet() {
  pet = new BrowserWindow({
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    alwaysOnTop: true,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    ...system.petWindow,
    webPreferences: { preload: here('preload.cjs'), backgroundThrottling: false },
  });
  system.everywhere(pet);
  if (debug) pet.webContents.on('console-message', e => console.log('[화면]', e.message));
  pet.loadFile(here('app/pet.html'));
}

/** 모닥불 창을 놓는다. 크기를 주지 않으면 그대로 둔다 */
function place({ x, y, width = placed.width, height = placed.height }) {
  pet.setBounds({ x: Math.round(x), y: Math.round(y), width, height });
  placed = { x, y, width, height, said: pet.getBounds() };
}

/**
 * 모닥불 창의 자리와 크기. 윈도우에서 배율이 125%처럼 어중간하면 창이 시킨 것과 조금 다르게 답하고,
 * 그 값으로 다시 놓을 때마다 밀리거나 커진다. 그래서 우리가 놓은 뒤로 움직이지 않았으면 시킨 값으로 답한다
 */
function whereIsPet() {
  const { x, y } = pet.getBounds();
  const { said, ...asked } = placed;
  return x === said.x && y === said.y ? asked : { ...asked, x, y };
}

/** '토큰 속도 기준' 창. 메뉴를 누른 화면의 가운데에 연다 */
function openSpeeds() {
  if (!speeds) {
    const area = areaOfCursor();
    const width = 564;
    const height = Math.min(556, area.height); // 화면이 더 낮으면 창 안에서 굴려 본다
    speeds = new BrowserWindow({
      width,
      height,
      x: Math.round(area.x + (area.width - width) / 2),
      y: Math.round(area.y + (area.height - height) / 2),
      backgroundColor: '#0a191d',
      show: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      ...system.speedsWindow,
    });
    speeds.on('closed', () => {
      speeds = null;
    });
    speeds.once('ready-to-show', showSpeeds);
    speeds.loadFile(here('app/speeds.html'));
  } else showSpeeds();
}

function showSpeeds() {
  speeds.show();
  system.comeForward();
}

function watchDisplays() {
  // 모니터를 꽂거나 뺐을 때. 운영체제가 창을 옮기고 난 다음에 알린다
  let late;
  const later = () => {
    clearTimeout(late);
    late = setTimeout(tell, 1500, 'displays');
  };
  for (const change of ['display-added', 'display-removed', 'display-metrics-changed']) {
    screen.on(change, later);
  }
}

// ─────────────────────────── 기록 감시기: 따로 도는 일꾼이라, 큰 기록을 읽는 동안에도 창과 메뉴가 멈추지 않는다

function watch() {
  stopWatching();
  const worker = new Worker(here('app/watch.js'), { argv: [home], stdout: true });
  watcher = worker;
  worker.stdout.setEncoding('utf8');
  worker.stdout.on('data', text => {
    if (debug) process.stdout.write(`[감시기] ${text}`);
    tell('watch', 'data', text);
  });
  worker.on('error', e => {
    console.error('[감시기 오류]', e);
    tell('watch', 'error', e.message);
  });
  worker.on('exit', code => tell('watch', 'exit', code));
}

function stopWatching() {
  watcher?.removeAllListeners();
  watcher?.terminate();
}

// ─────────────────────────── 화면 코드가 부르는 일 (preload.cjs)

const calls = {
  bounds: whereIsPet,
  setBounds: place,
  corner({ width, height }) {
    const a = areaOfPet();
    place({ x: a.x + a.width - width - 24, y: a.y + a.height - height - 24, width, height });
  },
  displays: () => screen.getAllDisplays().map(({ bounds, workArea }) => ({ bounds, workArea })),
  visible: () => pet.isVisible(),
  show: () => pet.showInactive(),
  hide: () => pet.hide(),
  ignore: on => pet.setIgnoreMouseEvents(on, { forward: true }),
  popup: items => buildMenu(items, press).popup({ window: pet }),
  barText: () => system.barText,
  speak: language => system.speak(speaker(language), () => speeds?.close()),
  bar: look => bar.show(look),
  speeds: openSpeeds,
  version: () => about.version,
  /** 새 버전이 나왔는지는 브라우저로 내려받기 페이지를 열어 본다. 앱은 인터넷을 쓰지 않는다 */
  news: () => shell.openExternal(`${about.homepage}/releases/latest`),
  /** 로그인할 때 자동으로 켜기. 값을 주면 바꾸고, 지금 켜져 있는지 돌려준다 */
  login(on) {
    if (!app.isPackaged) return null; // 개발용으로 켠 Electron이 등록되지 않게, 더블클릭으로 여는 앱에서만 된다
    if (on !== undefined) bar.forget(); // 바꾸지 못했어도 체크 표시를 다시 그린다
    return system.login(on);
  },
  watch,
  quit: () => app.quit(),
};
ipcMain.handle('call', (_, name, ...args) => calls[name](...args));

// ─────────────────────────── 시작과 끝

app.whenReady().then(() => {
  // 기록을 어디에도 보내지 않는다는 약속: 이 앱은 인터넷을 아예 쓰지 않는다
  session.defaultSession.webRequest.onBeforeRequest(({ url }, go) =>
    go({ cancel: !/^(file|data|blob|devtools):/.test(url) }),
  );
  system.start();
  openPet();
  watchDisplays();
});
// 숨겨 둔 채로 앱을 다시 열면 모닥불이 돌아온다
app.on('second-instance', () => pet?.showInactive());
app.on('activate', () => {
  if (bar.tray) pet.showInactive();
});
app.on('window-all-closed', () => app.quit());
app.on('will-quit', stopWatching);
