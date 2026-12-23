// 토큰 불멍: 창, 메뉴 막대, 메뉴, 로그인 항목, 기록 감시기를 맡는다. 그림과 계산, 화면 코드는 app/에 있다.
import os from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { BrowserWindow, Menu, Tray, app, ipcMain, nativeImage, screen, session, shell } from 'electron';

const here = (...parts) => path.join(import.meta.dirname, ...parts);
const home = process.env.FIRE_HOME || os.homedir(); // FIRE_HOME으로 가짜 기록 폴더를 줄 수 있다
const debug = Boolean(process.env.FIRE_DEBUG);
let pet = null; // 화면 위의 모닥불
let speeds = null; // '토큰 속도 기준' 창
let tray = null; // 메뉴 막대
let watcher = null; // 기록 감시기

if (process.env.FIRE_HOME) app.setPath('userData', path.join(home, 'data')); // 시험할 때는 설정도 따로 둔다
if (!app.requestSingleInstanceLock()) app.quit(); // 불이 두 개 뜨지 않게

const tell = (...message) => {
  if (!pet.isDestroyed()) pet.webContents.send(...message);
};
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
    enableLargerThanScreen: true, // 불을 가장 크게 하면 투명한 윗부분이 화면보다 높을 수 있다
    skipTaskbar: true,
    type: 'panel', // 불을 눌러도 쓰던 앱이 뒤로 밀리지 않는다
    webPreferences: { preload: here('preload.cjs'), backgroundThrottling: false },
  });
  pet.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  if (debug) pet.webContents.on('console-message', e => console.log('[화면]', e.message));
  pet.loadFile(here('app/pet.html'));
}

/** '토큰 속도 기준' 창. 메뉴를 누른 화면의 가운데에 연다 */
function openSpeeds() {
  if (!speeds) {
    const area = areaOfCursor();
    const [width, height] = [564, 556];
    speeds = new BrowserWindow({
      width,
      height,
      x: Math.round(area.x + (area.width - width) / 2),
      y: Math.round(area.y + (area.height - height) / 2),
      title: '토큰 속도 기준',
      titleBarStyle: 'hiddenInset',
      backgroundColor: '#0a191d',
      show: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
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
  app.focus({ steal: true }); // 독에 없는 앱이라, 나서지 않으면 쓰던 앱 뒤에 열린다
}

function watchDisplays() {
  // 모니터를 꽂거나 뺐을 때. 맥이 창을 옮기고 난 다음에 알린다
  let late;
  const later = () => {
    clearTimeout(late);
    late = setTimeout(tell, 1500, 'displays');
  };
  for (const change of ['display-added', 'display-removed', 'display-metrics-changed']) {
    screen.on(change, later);
  }
}

// ─────────────────────────── 메뉴

// 항목을 누르면 그 이름(id)이 화면 코드의 press로 돌아간다
const clickable = items =>
  items.map(({ submenu, ...item }) => ({
    ...item,
    ...(submenu && { submenu: clickable(submenu) }),
    ...(item.id && { click: () => tell('menu', item.id) }),
  }));

const bar = { key: '', open: false, next: null };

/** 메뉴 막대의 메뉴를 바꾼다. 열려 있을 때 바꾸면 클릭이 사라지므로, 닫힌 다음에 바꾼다 */
function setBarMenu(items) {
  const key = JSON.stringify(items);
  if (key === bar.key) return;
  if (bar.open) {
    bar.next = items;
    return;
  }
  bar.key = key;
  bar.next = null;
  const menu = Menu.buildFromTemplate(clickable(items));
  menu.on('menu-will-show', () => {
    bar.open = true;
  });
  menu.on('menu-will-close', () => setTimeout(closed, 300));
  tray.setContextMenu(menu);
}

function closed() {
  bar.open = false;
  if (bar.next) setBarMenu(bar.next);
}

/** '토큰 속도 기준' 창을 쓸 때 화면 맨 위에 나오는 메뉴. 글자를 고치는 단축키가 여기서 나온다 */
function setAppMenu() {
  const edit = [
    ['undo', '실행 취소'],
    ['redo', '다시 실행'],
    ['cut', '오려두기'],
    ['copy', '복사하기'],
    ['paste', '붙여넣기'],
    ['selectAll', '전체 선택'],
  ];
  const close = { label: '창 닫기', accelerator: 'Cmd+W', click: () => speeds?.close() };
  const menu = Menu.buildFromTemplate([
    { label: app.name, submenu: [close] },
    { label: '편집', submenu: edit.map(([role, label]) => ({ role, label })) },
  ]);
  Menu.setApplicationMenu(menu);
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

// ─────────────────────────── 로그인할 때 자동으로 켜기

/** 값을 주면 바꾸고, 지금 켜져 있는지 돌려준다. 개발용으로 켠 Electron이 등록되지 않게, 더블클릭으로 여는 앱에서만 된다 */
function login(on) {
  if (!app.isPackaged) return null;
  if (on !== undefined) {
    app.setLoginItemSettings({ openAtLogin: on });
    bar.key = ''; // 바꾸지 못했어도 체크 표시를 다시 그린다
  }
  const { status } = app.getLoginItemSettings();
  if (on && status === 'requires-approval') {
    shell.openExternal('x-apple.systempreferences:com.apple.LoginItems-Settings.extension'); // 시스템 설정에서 꺼 둔 적이 있으면 거기서 켜야 한다
  }
  return status === 'enabled';
}

// ─────────────────────────── 화면 코드가 부르는 일 (preload.cjs)

const calls = {
  bounds: () => pet.getBounds(),
  setBounds: bounds => pet.setBounds({ ...pet.getBounds(), ...bounds }),
  corner({ width, height }) {
    const a = areaOfPet();
    pet.setBounds({ x: a.x + a.width - width - 24, y: a.y + a.height - height - 24, width, height });
  },
  displays: () => screen.getAllDisplays().map(({ bounds, workArea }) => ({ bounds, workArea })),
  visible: () => pet.isVisible(),
  show: () => pet.showInactive(),
  hide: () => pet.hide(),
  ignore: on => pet.setIgnoreMouseEvents(on, { forward: true }),
  popup: items => Menu.buildFromTemplate(clickable(items)).popup({ window: pet }),
  tray({ icon, title, toolTip, menu }) {
    const image = nativeImage.createEmpty();
    image.addRepresentation({ scaleFactor: 2, width: 36, height: 36, dataURL: icon });
    tray ??= new Tray(image);
    tray.setImage(image);
    tray.setTitle(title && ` ${title}`, { fontType: 'monospacedDigit' });
    tray.setToolTip(toolTip);
    setBarMenu(menu);
  },
  speeds: openSpeeds,
  login,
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
  app.dock?.hide();
  setAppMenu();
  openPet();
  watchDisplays();
});
// 숨겨 둔 채로 앱을 다시 열면 모닥불이 돌아온다
app.on('second-instance', () => pet?.showInactive());
app.on('activate', () => {
  if (tray) pet.showInactive();
});
app.on('window-all-closed', () => app.quit());
app.on('will-quit', stopWatching);
