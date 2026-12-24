// 숫자 표기, 태우는 속도, 변신 기준, 꺼짐과 재, 설정, 네 말, 메뉴를 시험한다. 그림은 그리지 않는다
import { widthOf } from '../app/art/bubble.js';
import { GW } from '../app/art/kit.js';
import { Burner, Keeper, Spirit, left, levelOf, perSec, rateOf, short } from '../app/burn.js';
import { menuOf, pack, press } from '../app/menu.js';
import { DEFAULTS, DOTS, SPEED_MAX, SPEED_MIN, Settings, nudge, readSpeed } from '../app/settings.js';
import { LANGUAGES, WORDS, languageOf, speaker } from '../app/words.js';
import { check, result } from './kit.mjs';

const HOUR = 3600e3;

// ─────────────────────────── 숫자 표기
check(
  '토큰 수 표기',
  [0, 15, 999, 1000, 1400, 9960, 14234, 142000, 999600, 1.4e6, 2.5e9, 7.1e12].map(short),
  ['0', '15', '999', '1k', '1.4k', '10k', '14.2k', '142k', '1M', '1.4M', '2.5B', '7.1T'],
);
check('초당 표기', [perSec(15), perSec(1400)], ['15/s', '1.4k/s']);
check('남은 시간', [8040e3, 60e3, 1, 4e8].map(left), ['2h 14m', '1m', '1m', '4d 15h']);
check(
  '말풍선이 그림 안에 들어간다',
  ['999k/s', '99.9M/s', '⌛23h 59m', '⌛29d 23h', 'zzz'].every(s => widthOf(s) + 8 <= GW),
);

// ─────────────────────────── 태우는 속도와 불의 세기
{
  const speeds = [10, 60, 120, DEFAULTS.full];
  const back = speeds.map(rate => Math.round(rateOf(levelOf(rate, DEFAULTS.full), DEFAULTS.full)));
  check('세기와 속도를 오갈 수 있다', back, speeds);
  check(
    '가장 큰 불이 되는 속도를 넘으면 더 커지지 않는다',
    levelOf(1e9, 100) === levelOf(1e9, 9000) && levelOf(1e9, 100) < levelOf(100, 100) + 0.2,
  );
}
{
  const b = new Burner();
  let t = 0;
  const run = seconds => {
    for (let i = 0; i < seconds * 10; i++) b.tick(0.1, (t += 100));
  };
  b.start(1, t);
  run(5);
  const mid = b.rate;
  b.used(1, 1000, t);
  b.stop(1);
  run(2);
  const peak = b.rate;
  run(40);
  check(
    '응답 중에 타고, 토큰이 오면 커지고, 끝나면 잦아든다',
    [mid > 30, peak > mid, b.rate],
    [true, true, 0],
  );
}

// ─────────────────────────── 변신
{
  const NEED = { dragon: 500, phoenix: 1000 };
  // 계획: [초당 토큰, 몇 초 동안, 기준] …  → 일어난 일 [무엇, 몇 초에]
  const run = (...plan) => {
    const spirit = new Spirit();
    const got = [];
    let t = 0;
    for (const [rate, seconds, need = NEED] of plan) {
      for (let i = 0; i < seconds * 4; i++) {
        t += 0.25;
        const change = spirit.tick(0.25, rate, need);
        if (change) got.push([change, t]);
      }
    }
    return got;
  };
  const names = (...plan) => run(...plan).map(([name]) => name);
  check('기준 아래에서는 변하지 않는다', names([450, 300]), []);
  check('용의 기준을 넘으면 용, 줄면 불로 돌아온다', names([900, 20], [0, 40]), ['dragon', 'leave']);
  check('불사조의 기준에 못 미치면 불사조는 나오지 않는다', names([950, 400]).includes('phoenix'), false);
  check('불사조의 기준을 넘으면 용이 불사조로 바뀐다', names([1500, 40]), ['dragon', 'phoenix']);
  {
    const [[, dragon], [, phoenix]] = run([5000, 12]);
    check('갑자기 넘어도 용이 다 오른 다음에 바뀐다', phoenix - dragon >= 5 && phoenix - dragon < 6);
  }
  check('같은 것은 쉬었다가 나온다', names([700, 120]), ['dragon', 'leave']);
  check('용이 쉬는 동안에도 불사조는 나온다', names([700, 52], [3000, 10]), ['dragon', 'leave', 'phoenix']);
  check('불사조가 다녀가면 둘 다 쉰다', names([3000, 100]), ['dragon', 'phoenix', 'leave']);
  check(
    '끄면 변하지 않고, 나와 있던 것은 떠난다',
    [names([5000, 60, null]), names([900, 20], [900, 1, null])],
    [[], ['dragon', 'leave']],
  );
  check(
    '기준을 낮추면 더 일찍 변한다',
    [names([2000, 10]), names([2000, 10, { dragon: 100, phoenix: 600 }])],
    [['dragon'], ['dragon', 'phoenix']],
  );
  check(
    '불사조의 기준이 용보다 높지 않으면 불사조만 나온다',
    [names([700, 30, { dragon: 500, phoenix: 300 }]), names([700, 30, { dragon: 300, phoenix: 300 }])],
    [['phoenix'], ['phoenix']],
  );
}

// ─────────────────────────── 꺼짐과 재
{
  const keeper = new Keeper(0);
  const at = (hours, burning = false) => keeper.mood(hours * HOUR, burning);
  check('5시간 전에는 숯불, 5시간이 지나면 꺼짐', [at(4.9), at(5.1)], ['fire', 'out']);
  keeper.work(5.2 * HOUR);
  check('다시 일하면 살아난다', at(5.2), 'fire');
  keeper.limit('c', 8 * HOUR);
  check('한도를 다 쓰면 재', at(6), 'ash');
  check('다른 AI가 일하면 탄다', at(6, true), 'fire');
  keeper.used('x', 6.1 * HOUR);
  check('다른 AI가 토큰을 써도 한도는 그대로', at(6.2), 'ash');
  check(
    '풀리는 순간 다시 피어난다',
    [at(8.001), keeper.reborn, at(12), at(13.1)],
    ['fire', true, 'fire', 'out'],
  );
}
{
  const keeper = new Keeper(0);
  keeper.limit('c', 3 * HOUR);
  const was = keeper.mood(HOUR, false);
  keeper.used('c', HOUR);
  check('같은 AI가 토큰을 쓰면 한도가 풀린 것', [was, keeper.mood(HOUR, false)], ['ash', 'fire']);
}
{
  const keeper = new Keeper(9 * HOUR); // 9시에 앱을 켰다
  const fresh = keeper.mood(9 * HOUR, false);
  keeper.recall(2 * HOUR);
  const old = keeper.mood(9 * HOUR, false);
  keeper.work(9 * HOUR);
  keeper.recall(2 * HOUR); // 감시기를 다시 켜면 옛 기록이 한 번 더 온다
  check(
    '앱을 켰을 때는 기록에 남은 마지막 때를 따른다',
    [fresh, old, keeper.mood(9 * HOUR, false)],
    ['fire', 'out', 'fire'],
  );
}

// ─────────────────────────── 설정
const store = (saved = {}) => {
  const all = new Map(Object.entries(saved).map(([key, value]) => [`fire.${key}`, JSON.stringify(value)]));
  return { getItem: key => all.get(key) ?? null, setItem: (key, value) => all.set(key, value), all };
};
{
  const settings = new Settings(store());
  check(
    '처음 값으로 시작한다',
    Object.keys(DEFAULTS).map(key => settings[key]),
    Object.values(DEFAULTS),
  );
  const { all, ...shared } = store({ full: 100, pin: 0, low: 1, size: 2 });
  const mine = new Settings(shared);
  check(
    '저장한 값을 이어 쓴다',
    [mine.full, mine.pin, mine.low, mine.dot, mine.dragon],
    [100, false, true, DOTS[2], DEFAULTS.dragon],
  );
  const other = new Settings(shared);
  other.change('phoenix', 320);
  check(
    '다른 창에서 바꾸면 따라간다',
    [mine.follow('fire.phoenix'), mine.phoenix, mine.follow('fire.spot'), mine.follow(null)],
    ['phoenix', 320, null, null],
  );
  other.change('full', 3);
  other.change('dragon', 1e9);
  check('속도는 정해진 범위 안으로 맞춘다', [other.full, other.dragon], [SPEED_MIN, SPEED_MAX]);
  all.set('fire.full', '{깨진 값');
  all.set('fire.size', DOTS.length);
  all.set('fire.language', '"fr"');
  const broken = new Settings(shared);
  check(
    '이상한 값은 처음 값으로 돌린다',
    [broken.full, broken.size, broken.language],
    [DEFAULTS.full, DEFAULTS.size, DEFAULTS.language],
  );
  const need = [mine.need];
  mine.change('beasts', false);
  need.push(mine.need);
  check('변하지 않게 하면 기준이 없다', need, [{ dragon: DEFAULTS.dragon, phoenix: 320 }, null]);
}

{
  const typed = ['400', '1,200', '1.5k', ' 1.2K/s ', '８００', '', '천', '-5', '1e3'];
  check('손으로 적은 속도를 읽는다', typed.map(readSpeed), [
    ...[400, 1200, 1500, 1200, 800],
    ...[null, null, null, null],
  ]);
  const up = [80, 100, 420, 1000, 1250].map(speed => nudge(speed, 1));
  const down = [100, 420, 1000, 1250].map(speed => nudge(speed, -1));
  check(
    '단추는 딱 떨어지는 값으로 옮긴다',
    [up, down],
    [
      [90, 150, 450, 1100, 1300],
      [90, 400, 950, 1200],
    ],
  );
}

// ─────────────────────────── 네 말
{
  const codes = Object.keys(LANGUAGES);
  const slots = text => text.split('{}').length;
  const uneven = Object.entries(WORDS).filter(
    ([, texts]) =>
      texts.length !== codes.length || !texts.every(Boolean) || new Set(texts.map(slots)).size > 1,
  );
  check('낱말마다 네 말이 있고, 숫자가 들어갈 자리의 수가 같다', uneven, []);
  // 그 말에 나올 수 없는 글자. 다른 말과 자리가 바뀌거나 옮기지 않은 것을 찾는다
  const FOREIGN = {
    ko: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u,
    en: /[^ -~]/,
    ja: /\p{Script=Hangul}/u,
    'zh-CN': /[\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]/u,
  };
  const mixed = Object.values(WORDS).flatMap(texts =>
    texts.filter((text, i) => FOREIGN[codes[i]].test(text)),
  );
  check('저마다 제 글자로 적혀 있다', mixed, []);
  check('{} 자리에 값이 차례로 들어간다', speaker('ko')('range', 10, 20), '10에서 20 사이로 정할 수 있어요.');

  const spoken = tags => languageOf('auto', tags);
  check(
    '컴퓨터의 언어를 따른다',
    [['ko-KR'], ['en-GB'], ['ja-JP'], ['zh-Hans-CN'], ['zh-CN'], ['zh']].map(spoken),
    ['ko', 'en', 'ja', 'zh-CN', 'zh-CN', 'zh-CN'],
  );
  check(
    '할 줄 모르는 말이면 그다음으로 고른 말, 그것도 없으면 영어',
    [['fr-FR', 'ko-KR'], ['fr-FR'], ['zh-Hant-TW'], ['zh-TW'], ['kok-IN'], []].map(spoken),
    ['ko', 'en', 'en', 'en', 'en', 'en'],
  );
  check('메뉴에서 고른 말이 먼저다', languageOf('ja', ['ko-KR']), 'ja');
}

// ─────────────────────────── 메뉴
{
  const done = [];
  const act = { change: (key, value) => done.push([key, value]), scene: kind => done.push(kind) };
  const settings = new Settings(store());
  const state = { say: speaker('ko'), settings, today: 14234, shown: true, login: null };
  const items = pack(menuOf(state, act));
  const find = (list, label) => list.find(item => item.label === label);
  check('오늘 쓴 토큰을 보여 준다', items[0].label, '오늘 14.2k 토큰');
  check('메뉴에는 함수가 들어 있지 않다', JSON.parse(JSON.stringify(items)), items);
  const size = find(items, '크기').submenu;
  check('크기 메뉴의 단계마다 크기가 있다', size.length, DOTS.length);
  check(
    '지금 고른 것에 표시한다',
    size.map(item => item.checked),
    [false, true, false, false],
  );
  press(find(size, '크게').id);
  press(find(find(items, '장면 미리 보기').submenu, '용').id);
  press(find(find(items, '언어 (Language)').submenu, '日本語').id);
  press('없는 이름');
  check('누르면 그 일을 한다', done, [['size', 2], 'dragon', ['language', 'ja']]);
  check(
    '자동으로 켜기는 고를 수 있을 때만 나온다',
    [null, true].map(login => !!find(menuOf({ ...state, login }, act), '로그인할 때 자동으로 켜기')),
    [false, true],
  );
  check(
    '메뉴 막대 숫자는 글자를 놓을 수 있을 때만 나온다',
    [false, true].map(barText => !!find(menuOf({ ...state, barText }, act), '메뉴 막대 숫자')),
    [false, true],
  );
  const idsOf = list => list.flatMap(({ id, submenu }) => (submenu ? idsOf(submenu) : (id ?? [])));
  const twice = Object.keys(LANGUAGES).flatMap(code => {
    const ids = idsOf(pack(menuOf({ ...state, say: speaker(code), login: false, barText: true }, act)));
    return ids.filter((id, i) => ids.indexOf(id) !== i);
  });
  check('어느 말에서나 이름이 겹치는 항목이 없다', twice, []); // 이름으로 누른 것을 알아보니, 겹치면 엉뚱한 일을 한다
}

process.exit(result.bad ? 1 : 0);
