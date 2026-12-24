// 우클릭 메뉴와 메뉴 막대 메뉴의 항목. 화면에 띄우는 일은 main.js가 한다.
import { short } from './burn.js';
import { LANGUAGES } from './words.js';

const SIZES = ['small', 'medium', 'large', 'largest'];
const SCENES = ['big', 'dragon', 'phoenix', 'out', 'ash'];

/**
 * 메뉴 항목들. say는 고른 말로 적어 주는 함수, login은 로그인할 때 자동으로 켜는지(고를 수 없으면 null),
 * barText는 메뉴 막대에 글자를 놓을 수 있는지, version은 이 앱의 버전, act는 눌렀을 때 할 일들
 */
export function menuOf({ say, settings, today, shown, login, barText, version }, act) {
  const pick = (key, options) => ({
    label: say(key),
    submenu: options.map(([label, value]) => ({
      label,
      type: 'radio',
      checked: settings[key] === value,
      click: () => act.change(key, value),
    })),
  });
  const bar = pick('bar', [
    [say('on'), true],
    [say('off'), false],
  ]);
  const auto = {
    label: say('login'),
    type: 'checkbox',
    checked: login,
    click: () => act.login(!login),
  };
  return [
    { label: say('today', short(today)), enabled: false },
    { type: 'separator' },
    pick('pin', [
      [say('always'), true],
      [say('hover'), false],
    ]),
    pick('low', [
      [say('above'), false],
      [say('below'), true],
    ]),
    ...(barText ? [bar] : []),
    pick(
      'size',
      SIZES.map((name, step) => [say(name), step]),
    ),
    { label: `${say('speeds')}…`, click: act.speeds },
    {
      label: say('scene'),
      submenu: SCENES.map(kind => ({ label: say(kind), click: () => act.scene(kind) })),
    },
    { type: 'separator' },
    pick('language', [
      [say('auto'), 'auto'],
      ...Object.entries(LANGUAGES).map(([code, name]) => [name, code]),
    ]),
    ...(login === null ? [] : [auto]),
    { label: say('news', version), click: act.news },
    { label: say(shown ? 'hide' : 'show'), click: act.toggle },
    { label: say('quit'), click: act.quit },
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
