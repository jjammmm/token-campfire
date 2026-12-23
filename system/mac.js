// 맥에서만 다른 일. windows.js와 똑같은 이름들을 내보내고, main.js가 맞는 쪽을 고른다.
import { Menu, app, shell } from 'electron';

/** 화면 위의 모닥불 창에 더하는 것 */
export const petWindow = {
  type: 'panel', // 불을 눌러도 쓰던 앱이 뒤로 밀리지 않는다
  enableLargerThanScreen: true, // 불을 가장 크게 하면 투명한 윗부분이 화면보다 높을 수 있다
};

/** '토큰 속도 기준' 창에 더하는 것 */
export const speedsWindow = { titleBarStyle: 'hiddenInset' };

/** 앱이 준비되면 할 일. closeWindow는 '토큰 속도 기준' 창 닫기 */
export function start(closeWindow) {
  app.dock.hide();
  // '토큰 속도 기준' 창을 쓸 때 화면 맨 위에 나오는 메뉴. 글자를 고치는 단축키가 여기서 나온다
  const edit = [
    ['undo', '실행 취소'],
    ['redo', '다시 실행'],
    ['cut', '오려두기'],
    ['copy', '복사하기'],
    ['paste', '붙여넣기'],
    ['selectAll', '전체 선택'],
  ];
  const close = { label: '창 닫기', accelerator: 'Cmd+W', click: closeWindow };
  const menu = Menu.buildFromTemplate([
    { label: app.name, submenu: [close] },
    { label: '편집', submenu: edit.map(([role, label]) => ({ role, label })) },
  ]);
  Menu.setApplicationMenu(menu);
}

/** 모닥불이 모든 데스크탑과 전체 화면 앱 위에서도 보이게 한다 */
export function everywhere(win) {
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
}

/** 독에 없는 앱이라, 나서지 않으면 새로 연 창이 쓰던 앱 뒤에 놓인다 */
export const comeForward = () => app.focus({ steal: true });

// ─────────────────────────── 메뉴 막대

export const barText = true; // 그림 옆에 글자를 놓을 수 있는지

/** 작은 모닥불의 크기: 18점을 레티나 화면에 맞게 두 배로 그린다 */
export const barIcon = () => ({ dots: 18, zoom: 2, scaleFactor: 2 });

/** 누르면 메뉴가 저절로 뜨니 할 일이 없다 */
export const dressTray = () => {};

/** 그림 옆의 글자와, 마우스를 올리면 뜨는 설명 */
export function caption(tray, text, note) {
  tray.setTitle(text && ` ${text}`, { fontType: 'monospacedDigit' });
  tray.setToolTip(note);
}

// ─────────────────────────── 로그인할 때 자동으로 켜기

/** 값을 주면 바꾸고, 지금 켜져 있는지 돌려준다 */
export function login(on) {
  if (on !== undefined) app.setLoginItemSettings({ openAtLogin: on });
  const { status } = app.getLoginItemSettings();
  if (on && status === 'requires-approval') {
    shell.openExternal('x-apple.systempreferences:com.apple.LoginItems-Settings.extension'); // 시스템 설정에서 꺼 둔 적이 있으면 거기서 켜야 한다
  }
  return status === 'enabled';
}
