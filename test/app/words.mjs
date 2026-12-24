// 네 말: 처음에는 컴퓨터의 언어를 따르고, 메뉴에서 고르면 메뉴와 두 창이 그 말로 바뀐다. 어느 말에서도 글이 잘리지 않는다
import { LANGUAGES, speaker } from '../../app/words.js';
import { check, until } from '../kit.mjs';
import { app, inside, openSpeeds, pick, run, seen } from './kit.mjs';

const MINE = 'ja'; // 이 시험에서 컴퓨터가 쓰는 말 (test/app.mjs)
const labels = menu =>
  menu.items.flatMap(({ label, submenu }) => [label, ...(submenu ? labels(submenu) : [])]);

/** 창에 남은 우리말. 화면을 읽어 주는 기능에 알리는 말까지 본다 */
const KOREAN = `[document.body.innerText, ...[...document.querySelectorAll('[aria-label], [aria-valuetext]')]
  .flatMap(el => [el.ariaLabel, el.ariaValueText])].filter(text => /[가-힣]/.test(text))`;

/** '토큰 속도 기준' 창에서 비어 있거나, 한 줄에 들어가지 않거나, 창 밖으로 나간 글 */
const LOST = `[...document.querySelectorAll('body [data-say], #speeds label, #speeds small, #note')].filter(el => {
  const range = document.createRange();
  range.selectNodeContents(el);
  const lines = [...range.getClientRects()];
  return new Set(lines.map(line => line.top)).size !== 1 || lines.some(line => line.bottom > innerHeight);
}).map(el => el.textContent)`;

/** 모닥불 창의 안내 글이 위쪽 절반에 다 들어오는지. 아래쪽 절반에는 장작이 있다 */
const FITS = `(el => {
  const { left, right, top, bottom } = el.getBoundingClientRect();
  return el.scrollWidth <= el.clientWidth && left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight / 2;
})(document.getElementById('notice'))`;

run(
  async pet => {
    let say = speaker(MINE); // 지금 화면에 보이는 말
    const langOf = win => inside(win, 'document.documentElement.lang');
    const quit = () => !!pick(seen.menu, say('quit'));
    check('처음에는 컴퓨터의 언어를 따른다', [await langOf(pet.win), quit()], [MINE, true]);

    pick(seen.menu, say('size'), say('small')).click(); // 안내 글이 들어갈 자리가 가장 좁은 크기
    const speeds = await openSpeeds(say('speeds'));
    const js = code => inside(speeds, code);

    /** 메뉴에서 언어를 고르고, 메뉴와 열어 둔 창까지 그 말로 바뀌는지 본다 */
    const choose = async (name, code) => {
      pick(seen.menu, say('language'), name).click();
      say = speaker(code);
      const changed = async () => (await langOf(speeds)) === code && speeds.getTitle() === say('speeds');
      return !!(await until(async () => quit() && changed()));
    };
    /** 용이 나오는 속도를 적고, 창에 뜬 안내 글과 다 보이지 않는 글을 돌려준다 */
    const type = async speed => {
      await js(`document.getElementById('dragon').focus()`);
      await speeds.webContents.insertText(speed);
      return js(`document.activeElement.blur(); [document.getElementById('note').textContent, ${LOST}]`);
    };
    /** 모닥불 창에 안내 글을 띄우고 다 보이는지 본다 */
    const notice = async word => {
      await pet.js(`hearth.notice = '${word}'; 0`);
      const shown = () => pet.js(`document.getElementById('notice').textContent`);
      return !!(await until(async () => (await shown()) === say(word))) && pet.js(FITS);
    };

    for (const [code, name] of Object.entries(LANGUAGES)) {
      check(
        `${name}: 메뉴에서 고르면 메뉴와 설명, 열어 둔 창이 바뀐다`,
        [await choose(name, code), seen.tip],
        [true, `${app.name}: ${say('today', 0)}`],
      );
      if (code !== 'ko') {
        const korean = labels(seen.menu).filter(label => /[가-힣]/.test(label));
        check(
          `${name}: 메뉴와 두 창에 우리말이 남지 않는다`,
          [korean, await pet.js(KOREAN), await js(KOREAN)],
          [[LANGUAGES.ko], [], []],
        );
      }
      check(
        `${name}: '토큰 속도 기준' 창의 글이 저마다 한 줄에 다 보인다`,
        [await type('3000'), await type('5')],
        [
          [say('hidden'), []],
          [say('range', 10, '9,999'), []],
        ],
      );
      const fits = [await notice('empty'), await notice('unread')];
      check(`${name}: 가장 작은 크기에서도 안내 글이 다 보인다`, fits, [true, true]);
    }
    check('컴퓨터와 같게 되돌린다', await choose(say('auto'), MINE));
  },
  { claude: false },
);
