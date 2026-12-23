// 토큰 불멍: 투명한 창, 메뉴 막대, 우클릭 메뉴, 기록 감시기를 맡는다. 그림과 계산은 app/에 있다.
const { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain, screen, session, shell } = require('electron');
const { Worker } = require('node:worker_threads'), path = require('node:path'), os = require('node:os');
let win, tray, watcher; const bar = { key: '', open: false, late: null }, home = process.env.FIRE_HOME || os.homedir(); // FIRE_HOME으로 가짜 기록 폴더를 줄 수 있다
if (process.env.FIRE_HOME) app.setPath('userData', path.join(home, 'data')); // 시험할 때는 설정도 따로 둔다
if (!app.requestSingleInstanceLock()) app.quit(); // 불이 두 개 뜨지 않게

function open() {
  win = new BrowserWindow({
    width: 290, height: 340, show: false, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false, alwaysOnTop: true,
    resizable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, type: 'panel', // panel: 불을 눌러도 쓰던 앱이 뒤로 밀리지 않는다
    webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false },
  });
  win.loadFile(path.join(__dirname, 'app/index.html'));
  let late; for (const e of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(e, () => { clearTimeout(late); late = setTimeout(() => win.webContents.send('displays'), 1500); }); // 모니터를 꽂거나 뺐을 때. 맥이 창을 옮기고 난 다음에 알린다
  if (process.env.FIRE_DEBUG) win.webContents.on('console-message', e => console.log('[화면]', e.message));
}
const area = () => screen.getDisplayMatching(win.getBounds()).workArea;
// 메뉴를 만든다. 누르면 화면 코드의 함수(from의 act번)가 불린다
const wire = (list, from) => list.map(({ act, submenu, ...i }) => ({ ...i, ...(submenu && { submenu: wire(submenu, from) }), ...(act !== undefined && { click: () => win.webContents.send('act', from, act) }) }));
function setBar(menu) { // 메뉴가 열려 있을 때 바꾸면 클릭이 사라지므로, 닫힌 다음에 바꾼다
  const key = JSON.stringify(menu); if (key === bar.key) return; if (bar.open) { bar.late = menu; return; }
  const m = Menu.buildFromTemplate(wire(menu, 'tray')); bar.key = key; bar.late = null; tray.setContextMenu(m);
  m.on('menu-will-show', () => { bar.open = true; }); m.on('menu-will-close', () => setTimeout(() => { bar.open = false; if (bar.late) setBar(bar.late); }, 300));
}
const calls = {
  getBounds: () => win.getBounds(),
  setBounds: b => { win.setBounds({ ...win.getBounds(), ...b }); },
  place: ({ width, height, margin = 0 }) => { const a = area(); win.setBounds({ x: a.x + a.width - width - margin, y: a.y + a.height - height - margin, width, height }); return { width, height }; },
  visible: () => win.isVisible(), show: () => win.showInactive(), hide: () => win.hide(), quit: () => app.quit(),
  ignore: (on, opt) => win.setIgnoreMouseEvents(on, opt),
  everywhere: () => win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true }),
  login: on => { // 로그인할 때 자동으로 켜기. 개발용으로 켠 Electron이 등록되지 않게, 더블클릭으로 여는 앱에서만 된다
    if (!app.isPackaged) return null; if (on !== undefined) { try { app.setLoginItemSettings({ openAtLogin: on }); } catch (e) { console.error(e); } bar.key = ''; }
    const { status } = app.getLoginItemSettings(); if (on && status === 'requires-approval') shell.openExternal('x-apple.systempreferences:com.apple.LoginItems-Settings.extension'); // 시스템 설정에서 꺼 둔 적이 있으면 거기서 켜야 한다
    return status === 'enabled';
  },
  home: () => home, displays: () => screen.getAllDisplays().map(({ id, bounds, workArea }) => ({ id, bounds, workArea })),
  popup: menu => { Menu.buildFromTemplate(wire(menu, 'popup')).popup({ window: win }); },
  tray: o => {
    const img = nativeImage.createEmpty(); img.addRepresentation({ scaleFactor: 2, width: 36, height: 36, dataURL: o.icon });
    tray ??= new Tray(img); tray.setImage(img); tray.setTitle(o.title ? ` ${o.title}` : '', { fontType: 'monospacedDigit' }); tray.setToolTip(o.toolTip); setBar(o.menu);
  },
  watch: () => { // 기록에서 토큰 수만 뽑는 감시기. 따로 도는 일꾼이라, 큰 기록을 읽는 동안에도 창과 메뉴가 멈추지 않는다
    watcher?.removeAllListeners(); watcher?.terminate();
    const me = watcher = new Worker(path.join(__dirname, 'app/watch.js'), { argv: [home], stdout: true });
    me.stdout.setEncoding('utf8'); me.stdout.on('data', d => { if (process.env.FIRE_DEBUG) process.stdout.write('[감시기] ' + d); win.webContents.send('watch', 'data', d); });
    me.on('error', e => { console.error('[감시기 오류]', e); win.webContents.send('watch', 'error', e.message); }); me.on('exit', c => win.webContents.send('watch', 'exit', c));
  },
};
ipcMain.handle('call', (_, name, args) => calls[name](...args));
app.whenReady().then(() => {
  session.defaultSession.webRequest.onBeforeRequest((d, go) => go({ cancel: !/^(file|data|blob|devtools):/.test(d.url) })); // 기록을 어디에도 보내지 않는다는 약속: 이 앱은 인터넷을 아예 쓰지 않는다
  app.dock?.hide(); open();
});
app.on('second-instance', () => win?.showInactive()); app.on('activate', () => { if (tray) win.showInactive(); }); // 숨겨 둔 채로 앱을 다시 열면 모닥불이 돌아온다
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => { watcher?.removeAllListeners(); watcher?.terminate(); });
