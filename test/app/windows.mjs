// 윈도우에서만 다른 것 (system/windows.js): 화면 배율 125%, 작업 표시줄의 그림과 설명. 맥에서도 윈도우용 코드로 켜서 시험한다
import { Menu, screen } from 'electron';
import { DEFAULTS, DOTS } from '../../app/settings.js';
import { answer, ask } from '../fake.mjs';
import { check, until, wait } from '../kit.mjs';
import { app, barText, pick, run, seen, write } from './kit.mjs';

const menu = (...names) => pick(seen.menu, ...names);

run(async pet => {
  const { win } = pet;
  /** 점 하나가 화면의 몇 픽셀인지, 그림이 창 안에 다 들어오는지 */
  const dots = () =>
    pet.js(`(({ canvas }, box) => [
      box.width * devicePixelRatio / canvas.width,
      box.height * devicePixelRatio / canvas.height,
      box.width <= innerWidth && box.height <= innerHeight,
    ])(hearth.fire, hearth.fire.canvas.getBoundingClientRect())`);
  const exact = async step => {
    const size = Math.round(DOTS[step] * 1.25);
    const [x, y, fits] = await dots();
    return Math.abs(x - size) < 0.01 && Math.abs(y - size) < 0.01 && fits;
  };
  check('화면 배율이 125%다', screen.getPrimaryDisplay().scaleFactor, 1.25);
  check('점 하나가 화면의 픽셀에 딱 맞는다', await exact(DEFAULTS.size));

  const home = win.getBounds();
  const names = ['작게', '보통', '크게', '최대'];
  const sharp = [];
  for (const step of [0, 1, 2, 3, 0, 1]) {
    menu('크기', names[step]).click();
    await wait(250);
    sharp.push(await exact(step));
  }
  check('어느 크기에서나 점이 픽셀에 딱 맞고 그림이 잘리지 않는다', sharp.every(Boolean) || sharp);
  const now = win.getBounds();
  check(
    '크기를 여러 번 바꿔도 창이 조금씩 커지거나 밀리지 않는다',
    [now.width - home.width, now.height - home.height, Math.abs(now.x - home.x) <= 1],
    [0, 0, true],
  );

  // ─────────────────────────── 작업 표시줄
  check('앱의 메뉴가 창 안에 나오지 않는다', Menu.getApplicationMenu(), null);
  check('글자를 놓을 수 없으니 그 설정도 없다', !menu('메뉴 막대 숫자'));
  check('작은 모닥불은 16픽셀의 125%로 그린다', seen.image.getSize(), { width: 20, height: 20 });
  seen.tray.emit('click');
  check('왼쪽 단추로 눌러도 메뉴가 뜬다', seen.popups.length === 1 && seen.popups[0] === seen.menu);
  write(ask('안녕'), answer('a', 9000, 'tool_use'));
  await until(() => barText());
  const [speed, note] = seen.tip.split('\n');
  check(
    '마우스를 올리면 뜨는 설명에 속도와 앱 이름, 오늘 쓴 토큰이 있다',
    [/^[\d.]+k?\/s$/.test(speed) || speed, note],
    [true, `${app.name}: 오늘 9k 토큰`],
  );
});
