// 맥에서만 다른 것 (system/mac.js): 모든 데스크탑, 독, 메뉴 막대의 숫자, 편집 단축키, 시스템 설정, 다시 더블클릭
import { Menu } from 'electron';
import { answer, ask } from '../fake.mjs';
import { check, until, wait } from '../kit.mjs';
import { app, barText, loginItem, pick, run, seen, toggleLogin, write } from './kit.mjs';

const menu = (...names) => pick(seen.menu, ...names);

run(async pet => {
  const { win } = pet;
  check(
    '모든 데스크탑에서 보이고 독에는 나타나지 않는다',
    [win.isVisibleOnAllWorkspaces(), app.dock.isVisible()],
    [true, false],
  );
  const shortcuts = pick(Menu.getApplicationMenu(), '편집').submenu.items.map(item => item.role);
  check('글자를 고치는 단축키가 있다', shortcuts, ['undo', 'redo', 'cut', 'copy', 'paste', 'selectall']);

  await pet.when(s => s.mood === 'out'); // 감시기가 켜진 다음에 적어야 지금 일어난 일로 본다
  write(ask('안녕'), answer('a', 9000, 'tool_use'));
  await until(() => barText());
  menu('메뉴 막대 숫자', '숨기기').click();
  await until(() => barText() === '');
  await wait(700);
  check(
    '메뉴 막대 숫자를 끄면 불이 타도 아이콘만 남는다',
    [barText(), seen.tray.getBounds().width > 10, (await pet.state()).rate > 0],
    ['', true, true],
  );
  menu('메뉴 막대 숫자', '보이기').click();
  check('다시 켜면 속도가 뜬다', await until(() => /\/s$/.test(barText())));

  loginItem.next = 'requires-approval';
  check(
    '자동으로 켜기를 시스템 설정에서 막아 두었으면 그 화면을 연다',
    [await toggleLogin('requires-approval', false), seen.opened],
    [true, ['x-apple.systempreferences:com.apple.LoginItems-Settings.extension']],
  );

  menu('모닥불 숨기기').click();
  await until(() => !win.isVisible() && !!menu('모닥불 보이기'));
  app.emit('activate');
  check(
    '숨긴 채로 앱을 다시 더블클릭하면 나타난다',
    await until(() => win.isVisible() && !!menu('모닥불 숨기기')),
  );
});
