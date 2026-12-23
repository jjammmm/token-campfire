// app/index.html은 아티팩트용 claude.use('desktop') API로 짜여 있다. 같은 모양을 Electron으로 흉내 내서 화면 코드를 그대로 쓴다.
const { contextBridge, ipcRenderer } = require('electron');
const call = (name, ...args) => ipcRenderer.invoke('call', name, args);
const all = { 'full-access': 'granted', overlay: 'granted', 'menu-bar': 'granted' };
let acts = { tray: [], popup: [] }, hear = {}; // 메뉴를 누르면 부를 함수들. 메뉴 막대와 우클릭 메뉴를 따로 둔다
const flat = (list, to) => list.map(({ click, submenu, ...i }) => ({ ...i, ...(submenu && { submenu: flat(submenu, to) }), ...(click && { act: to.push(click) - 1 }) }));
const menu = (name, list) => flat(list, acts[name] = []);
ipcRenderer.on('act', (_, name, i) => acts[name][i]?.());
ipcRenderer.on('watch', (_, kind, value) => hear[kind]?.(value));
const desktop = {
  fs: {}, quit: () => call('quit'),
  permissions: { state: async () => all, request: async () => all, manage: async () => {} },
  window: {
    setOptions: async options => ({ applied: 'now', reloading: false, options }), getOptions: async () => ({ options: {}, applied: { transparent: true } }),
    getBounds: () => call('getBounds'), setBounds: b => call('setBounds', b), place: o => call('place', o), show: () => call('show'), hide: () => call('hide'), isVisible: () => call('visible'),
    setIgnoreMouseEvents: (on, opt) => call('ignore', on, opt), setVisibleOnAllWorkspaces: () => call('everywhere').then(() => call('show')),
  },
  os: { homedir: () => call('home'), platform: async () => process.platform }, screen: { getAllDisplays: () => call('displays'), onChange: f => { ipcRenderer.on('displays', () => f()); } },
  menu: { popup: list => call('popup', menu('popup', list)) },
  tray: { set: o => call('tray', { icon: o.icon, title: o.title, toolTip: o.toolTip, menu: menu('tray', o.menu) }) },
  app: { dock: { setIcon: async () => ({ written: false }) } }, login: on => call('login', on), // 로그인할 때 자동으로 켜기: 값을 주면 바꾸고, 지금 켜져 있는지 돌려준다 (못 쓰면 null)
  childProcess: { spawn: () => { hear = {}; call('watch'); return { stdout: { on: (_, f) => { hear.data = f; } }, stderr: { on() {} }, on: (kind, f) => { hear[kind] = f; } }; } },
};
contextBridge.exposeInMainWorld('claude', { desk: true, use: async name => name === 'desktop' ? desktop : null }); // desk: 이 폴더의 Electron 앱
