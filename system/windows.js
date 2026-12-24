// 윈도우에서만 다른 일. mac.js와 똑같은 이름들을 내보내고, main.js가 맞는 쪽을 고른다.
import { Menu, app, screen } from 'electron';

/** 화면 위의 모닥불 창에 더하는 것: 작업 표시줄과 Alt+Tab에 나오지 않고, 어느 데스크톱에서나 보이는 창 */
export const petWindow = { type: 'toolbar' };

/** '토큰 속도 기준' 창에 더하는 것: 제목 줄 없이 밤하늘 위에 닫기 단추만 놓는다 */
export const speedsWindow = {
  titleBarStyle: 'hidden',
  titleBarOverlay: { color: '#00000000', symbolColor: 'white', height: 38 },
};

/** 앱이 준비되면 할 일: 윈도우에서는 앱의 메뉴가 창 안에 나오니 없앤다 */
export const start = () => Menu.setApplicationMenu(null);

/** 앱의 메뉴를 없앴으니 말이 바뀌어도 할 일이 없다 */
export const speak = () => {};

/** 창의 종류(petWindow)만으로 되니 할 일이 없다 */
export const everywhere = () => {};
export const comeForward = () => {};

// ─────────────────────────── 작업 표시줄

export const barText = false; // 그림 옆에 글자를 놓을 수 있는지

/** 작은 모닥불의 크기. 배율이 100%일 때 16픽셀이고, 픽셀 수가 딱 맞아야 흐려지지 않는다 */
export function barIcon() {
  const size = Math.round(16 * screen.getPrimaryDisplay().scaleFactor);
  const zoom = Math.max(1, Math.floor(size / 16));
  return { dots: Math.floor(size / zoom), zoom, scaleFactor: 1 };
}

/** 오른쪽 단추로만 뜨는 메뉴를 왼쪽 단추로도 띄운다 */
export const dressTray = tray => tray.on('click', () => tray.popUpContextMenu());

/** 글자를 놓을 자리가 없으니, 마우스를 올리면 뜨는 설명에 함께 적는다 */
export const caption = (tray, text, note) => tray.setToolTip([text, note].filter(Boolean).join('\n'));

// ─────────────────────────── 로그인할 때 자동으로 켜기

/** 값을 주면 바꾸고, 지금 켜져 있는지 돌려준다. 작업 관리자에서 꺼 둔 것도 꺼진 것으로 본다 */
export function login(on) {
  if (on !== undefined) app.setLoginItemSettings({ openAtLogin: on });
  return app.getLoginItemSettings().executableWillLaunchAtLogin;
}
