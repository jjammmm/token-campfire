// 창과 메뉴: 투명한 창, 클릭 통과, 끌기, 크기와 말풍선 위치, 로그인 항목, 숨기기
import { screen } from 'electron';
import { FLOOR, FOOT, GH, GW } from '../../app/art/kit.js';
import { DEFAULTS } from '../../app/settings.js';
import { check, until, wait } from '../kit.mjs';
import { alphaOf, app, loginItem, mouse, pick, run, seen } from './kit.mjs';

const { dot } = DEFAULTS;
const [W, H] = [GW * dot, GH * dot]; // 처음 창 크기
const menu = (...names) => pick(seen.menu, ...names);

run(async pet => {
  const { win } = pet;
  const size = () => win.getContentSize();
  const bottom = () => win.getBounds().y + win.getBounds().height;

  check(
    '창: 늘 위, 모든 데스크탑, 독에는 안 보임',
    [win.isAlwaysOnTop(), win.isVisibleOnAllWorkspaces(), app.dock.isVisible(), win.hasShadow()],
    [true, true, false, false],
  );
  check('창 크기(보통)', size(), [W, H]);
  {
    const alpha = await alphaOf(win);
    const corners = [alpha(0.01, 0.01), alpha(0.98, 0.01), alpha(0.01, 0.97), alpha(0.98, 0.97)];
    check('배경은 투명하고 불만 그려진다', [...corners, alpha(0.5, (FLOOR - 2) / GH)], [0, 0, 0, 0, 255]);
  }

  // ─────────────────────────── 마우스
  check('처음에는 클릭이 뒤로 지나간다', seen.ignore.at(-1));
  mouse(win, 'mouseMove', pet.coal());
  check('불 위에서는 클릭을 받는다', await until(() => seen.ignore.at(-1) === false));
  mouse(win, 'mouseMove', [6, 6]);
  check('빈 곳에서는 다시 지나간다', await until(() => seen.ignore.at(-1) === true));

  async function drag(dx, dy) {
    const was = win.getBounds();
    const [x, y] = pet.coal();
    const at = k => ({ globalX: was.x + x + dx * k, globalY: was.y + y + dy * k });
    const button = { button: 'left', clickCount: 1 };
    mouse(win, 'mouseMove', [x, y]);
    mouse(win, 'mouseDown', [x, y], { ...button, ...at(0) });
    await wait(250);
    for (let i = 1; i <= 10; i++) {
      // 끄는 동안 창이 따라오니 창 안의 좌표는 그대로다
      const move = { modifiers: ['leftButtonDown'], movementX: dx / 10, movementY: dy / 10 };
      mouse(win, 'mouseMove', [x, y], { button: 'left', ...move, ...at(i / 10) });
      await wait(30);
    }
    await wait(150);
    mouse(win, 'mouseUp', [x, y], { ...button, ...at(1) });
    await wait(250);
    const now = win.getBounds();
    return [now.x - was.x, now.y - was.y];
  }
  const spot = () => pet.js(`JSON.parse(localStorage['fire.spot'])`);
  check('끌면 옮겨진다', await drag(-120, -80), [-120, -80]);
  check('옮긴 자리를 기억한다', await spot(), { x: win.getBounds().x, y: bottom(), w: W });
  {
    const was = win.getBounds();
    win.setBounds({ ...was, x: was.x - 200, y: was.y - 150 });
    screen.emit('display-added');
    const back = () => win.getBounds().x === was.x && win.getBounds().y === was.y;
    check('모니터가 바뀌면 기억한 자리로 돌아온다', await until(back));
  }

  // ─────────────────────────── 우클릭 메뉴와 크기
  const right = { button: 'right', clickCount: 1 };
  mouse(win, 'mouseDown', pet.coal(), right);
  mouse(win, 'mouseUp', pet.coal(), right);
  const popup = await until(() => seen.popups[0]);
  const labels = ['말풍선 숫자', '말풍선 위치', '메뉴 막대 숫자', '크기', '토큰 속도 기준', '장면 미리 보기'];
  check('우클릭하면 맥 메뉴가 뜬다', labels.map(label => !!pick(popup, label)).every(Boolean));
  {
    const was = win.getBounds();
    pick(popup, '크기', '크게').click();
    const big = await until(() => size()[0] === GW * 7 && win.getBounds());
    check(
      '크기를 바꾸면 바닥이 제자리에 있다',
      [big.width, big.height, big.y + big.height, big.x + big.width / 2],
      [GW * 7, GH * 7, was.y + was.height, was.x + was.width / 2],
    );
  }
  check('메뉴 막대 메뉴에도 반영된다', await until(() => menu('크기', '크게').checked));
  menu('크기', '작게').click();
  check('메뉴 막대에서도 바꿀 수 있다', await until(() => size()[0] === GW * 4 && size()), [GW * 4, GH * 4]);
  menu('크기', '최대').click();
  await until(() => size()[0] === GW * 10);
  check('가장 큰 크기에서도 잘리지 않는다', size(), [GW * 10, GH * 10]);
  menu('크기', '보통').click();
  await until(() => size()[0] === W);

  // ─────────────────────────── 말풍선 위치
  {
    const LOW = H + FOOT * dot;
    const was = win.getBounds();
    const moved = height =>
      until(() => {
        const b = win.getBounds();
        return b.height === height && [b.x - was.x, b.y - was.y, b.width];
      });
    menu('말풍선 위치', '모닥불 아래').click();
    check('말풍선을 아래로 옮기면 창이 아래로만 늘고 모닥불은 그대로다', await moved(LOW), [0, 0, W]);
    await wait(400);
    const alpha = await alphaOf(win);
    const rows = [5, FLOOR - 2, GH + 5]; // 하늘, 숯, 말풍선
    check(
      '말풍선이 모닥불 밑에만 있다',
      rows.map(row => alpha(0.5, (row + 0.5) / (GH + FOOT))),
      [0, 255, 255],
    );
    check(
      '끌어도 모닥불의 자리를 기억한다',
      [await drag(-30, -20), (await spot()).y],
      [[-30, -20], was.y - 20 + H],
    );
    menu('말풍선 위치', '모닥불 위').click();
    check('다시 위로 옮겨도 모닥불은 그대로다', await moved(H), [-30, -20, W]);

    const area = screen.getDisplayMatching(win.getBounds()).workArea;
    const end = area.y + area.height;
    const bottomAt = height => until(() => win.getBounds().height === height && bottom());
    win.setBounds({ ...win.getBounds(), y: end - H });
    menu('말풍선 위치', '모닥불 아래').click();
    check('화면 맨 아래에서는 말풍선이 보이게 올라온다', await bottomAt(LOW), end);
    menu('말풍선 위치', '모닥불 위').click();
    check('위로 되돌리면 모닥불도 제자리로 내려온다', await bottomAt(H), end);
  }

  // ─────────────────────────── 로그인할 때 자동으로 켜기
  const auto = () => menu('로그인할 때');
  const toggle = async (status, on) => {
    auto().click();
    const changed = await until(() => loginItem.status === status);
    await wait(300);
    return !!changed && auto().checked === on;
  };
  check('처음에는 자동으로 켜지지 않는다', [auto().type, auto().checked], ['checkbox', false]);
  check('로그인할 때 자동으로 켜기를 고를 수 있다', await toggle('enabled', true));
  check('다시 끌 수 있다', await toggle('not-registered', false));
  loginItem.next = 'requires-approval';
  check(
    '시스템 설정에서 막아 두었으면 그 화면을 연다',
    [await toggle('requires-approval', false), seen.opened],
    [true, ['x-apple.systempreferences:com.apple.LoginItems-Settings.extension']],
  );

  // ─────────────────────────── 숨기기
  check('메뉴 막대에 아이콘이 있다', seen.tray.getBounds().width > 10);
  menu('모닥불 숨기기').click();
  check('숨길 수 있다', await until(() => !win.isVisible() && !!menu('모닥불 보이기')));
  app.emit('second-instance');
  const burning = `(async () => {
    const { t } = hearth.fire;
    await new Promise(done => setTimeout(done, 400));
    return hearth.fire.t > t;
  })()`;
  check(
    '숨긴 채로 앱을 다시 켜면 나타나서 계속 탄다',
    await until(async () => win.isVisible() && !!menu('모닥불 숨기기') && pet.js(burning)),
  );
  menu('모닥불 숨기기').click();
  await until(() => !win.isVisible() && !!menu('모닥불 보이기'));
  app.emit('activate');
  check(
    '숨긴 채로 앱을 다시 더블클릭해도 나타난다',
    await until(() => win.isVisible() && !!menu('모닥불 숨기기')),
  );

  const fetched = await pet.js(`fetch('https://example.com').then(() => '보냄', () => '막힘')`);
  check('인터넷을 쓰지 않는다', fetched, '막힘');
});
