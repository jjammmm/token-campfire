// 우클릭 메뉴와 메뉴 막대 메뉴의 항목. 화면에 띄우는 일은 main.js가 한다.
import { short } from './burn.js';

const SCENES = [
  ['가장 큰 불', 'big'],
  ['용', 'dragon'],
  ['불사조', 'phoenix'],
  ['5시간 쉬어서 꺼진 불', 'out'],
  ['한도를 다 써서 남은 재', 'ash'],
];

/**
 * 메뉴 항목들. login은 로그인할 때 자동으로 켜는지(고를 수 없으면 null), barText는 메뉴 막대에 글자를 놓을 수 있는지,
 * version은 이 앱의 버전, act는 눌렀을 때 할 일들
 */
export function menuOf({ settings, today, shown, login, barText, version }, act) {
  const pick = (label, key, options) => ({
    label,
    submenu: options.map(([text, value]) => ({
      label: text,
      type: 'radio',
      checked: settings[key] === value,
      click: () => act.change(key, value),
    })),
  });
  const bar = pick('메뉴 막대 숫자', 'bar', [
    ['보이기', true],
    ['숨기기', false],
  ]);
  const auto = {
    label: '로그인할 때 자동으로 켜기',
    type: 'checkbox',
    checked: login,
    click: () => act.login(!login),
  };
  return [
    { label: `오늘 ${short(today)} 토큰`, enabled: false },
    { type: 'separator' },
    pick('말풍선 숫자', 'pin', [
      ['항상 보기', true],
      ['마우스를 올렸을 때만', false],
    ]),
    pick('말풍선 위치', 'low', [
      ['모닥불 위', false],
      ['모닥불 아래', true],
    ]),
    ...(barText ? [bar] : []),
    pick(
      '크기',
      'size',
      ['작게', '보통', '크게', '최대'].map((label, step) => [label, step]),
    ),
    { label: '토큰 속도 기준…', click: act.speeds },
    {
      label: '장면 미리 보기',
      submenu: SCENES.map(([label, kind]) => ({ label, click: () => act.scene(kind) })),
    },
    { type: 'separator' },
    ...(login === null ? [] : [auto]),
    { label: `새 버전 확인 (지금 ${version})`, click: act.news },
    { label: shown ? '모닥불 숨기기' : '모닥불 보이기', click: act.toggle },
    { label: '종료', click: act.quit },
  ];
}

const clicks = new Map();

/** 함수는 main.js로 보낼 수 없으니 이름(id)만 붙여 보낸다. 누르면 그 이름이 press로 돌아온다 */
export const pack = (items, path = '') =>
  items.map(({ click, submenu, ...item }) => {
    const id = `${path}/${item.label ?? ''}`;
    if (click) clicks.set(id, click);
    return { ...item, ...(click && { id }), ...(submenu && { submenu: pack(submenu, id) }) };
  });
export const press = id => clicks.get(id)?.();
