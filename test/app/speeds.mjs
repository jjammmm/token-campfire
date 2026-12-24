// '토큰 속도 기준' 창: 메뉴에서 열고, 숫자를 적으면 화면 위의 모닥불이 따른다
import { DEFAULTS } from '../../app/settings.js';
import { check, until, wait } from '../kit.mjs';
import { inside, pick, run, seen, windowOf } from './kit.mjs';

const open = async () => {
  pick(seen.menu, '토큰 속도 기준').click();
  const win = await until(() => windowOf('speeds.html'));
  await until(() => win.isVisible());
  // 시험하는 동안에는 창이 앞으로 나서지 않으니, 앞에 있는 것처럼 여기게 한다
  win.webContents.debugger.attach();
  await win.webContents.debugger.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true });
  return win;
};

run(async pet => {
  const win = await open();
  const js = code => inside(win, code);
  const chosen = () =>
    pet.js(`(({ full, dragon, phoenix, beasts }) => [full, dragon, phoenix, beasts])(hearth.settings)`);
  const becomes = want => until(async () => JSON.stringify(await chosen()) === JSON.stringify(want));
  const values = () => js(`['full', 'dragon', 'phoenix'].map(id => document.getElementById(id).value)`);
  const note = () => js(`document.getElementById('note').textContent`);
  const type = async (id, text) => {
    await js(`document.getElementById('${id}').focus()`);
    await win.webContents.insertText(text);
  };
  const press = keyCode => {
    for (const kind of ['keyDown', 'char', 'keyUp']) win.webContents.sendInputEvent({ type: kind, keyCode });
  };
  const { full, dragon, phoenix } = DEFAULTS;

  check('시험하는 창이 쓰던 앱의 키보드 입력을 가로채지 않는다', win.isFocused(), false);
  {
    const [inner, bottom] = await js(
      `[innerHeight, document.querySelector('main').getBoundingClientRect().bottom]`,
    );
    check(`창에 빈틈없이 들어온다 (${bottom} / ${inner})`, Math.abs(inner - bottom) <= 2);
  }
  check(
    '지금 값이 보인다',
    await values(),
    [full, dragon, phoenix].map(n => n.toLocaleString('ko-KR')),
  );

  await type('full', '150');
  check('숫자를 적으면 화면 위의 모닥불이 따른다', await becomes([150, dragon, phoenix, true]));
  await type('phoenix', '1.2k');
  press('Return');
  check('1.2k처럼 적어도 된다', await becomes([150, dragon, 1200, true]));
  await type('dragon', '5');
  press('Return');
  check(
    '너무 작은 값은 가장 작은 값으로 맞추고 알려 준다',
    [await becomes([150, 10, 1200, true]), await note()],
    [true, '10에서 9,999 사이로 정할 수 있어요.'],
  );
  await type('dragon', '용');
  await js('document.activeElement.blur()');
  check('숫자가 아니면 원래 값으로 돌아온다', (await values())[1], '10');
  await js(`document.querySelector('[aria-label="용 속도 높이기"]').click()`);
  check('단추로 올린다', await becomes([150, 20, 1200, true]));
  await type('dragon', '3000');
  press('Return');
  await becomes([150, 3000, 1200, true]);
  check(
    '용이 나오지 않게 되면 알려 준다',
    await note(),
    '이 기준이면 불사조가 먼저 나와서 용은 나오지 않아요.',
  );
  await js(`document.getElementById('beasts').click()`);
  check(
    '변하지 않게 할 수 있다',
    [await becomes([150, 3000, 1200, false]), await js(`document.getElementById('phoenix').disabled`)],
    [true, true],
  );
  await js(`document.getElementById('reset').click()`);
  check('기본값으로 되돌린다', await becomes([full, dragon, phoenix, true]));

  await type('full', '260');
  press('Escape');
  check('Esc로 닫는다', await until(() => win.isDestroyed()));
  check('적던 값은 닫을 때 정해진다', await becomes([260, dragon, phoenix, true]));
  check('창을 닫아도 모닥불은 계속 탄다', pet.win.isVisible());
  const again = await open();
  check('다시 열면 그 값이 남아 있다', await inside(again, `document.getElementById('full').value`), '260');
  pick(seen.menu, '토큰 속도 기준').click();
  await wait(500);
  check('두 번 눌러도 창은 하나다', again.isDestroyed(), false);
});
