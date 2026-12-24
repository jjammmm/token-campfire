// 소개 글이 말마다 어긋나지 않는지, 앱과 다른 말을 하지 않는지 본다. 우리말 글(README.md)을 고치면 나머지도 함께 고친다
import fs from 'node:fs';
import path from 'node:path';
import { menuOf } from '../app/menu.js';
import { DEFAULTS, SPEEDS } from '../app/settings.js';
import { LANGUAGES, speaker } from '../app/words.js';
import about from '../package.json' with { type: 'json' };
import { FOLDER } from '../scripts/pack/installer.mjs';
import { check, result } from './kit.mjs';

const root = path.join(import.meta.dirname, '..');
const names = fs.readdirSync(root).filter(name => /^README.*\.md$/.test(name));
const texts = names.map(name => fs.readFileSync(path.join(root, name), 'utf8'));
const codes = names.map(name => /^README\.(.+)\.md$/.exec(name)?.[1] ?? 'ko'); // 어느 말로 적은 글인지

const find = (text, pattern) => [...text.matchAll(pattern)].map(([whole, part]) => part ?? whole);
const kinds = list => [...new Set(list)].sort();

/** 어느 말로 적어도 같아야 하는 것들 */
const SAME = {
  '제목의 차례': text => find(text, /^(#+) /gm).join(' '),
  '표의 줄과 칸': text => find(text, /^\|.*\|$/gm).map(line => line.split('|').length - 2),
  '목록의 길이': text => find(text, /^(?:-|\d+\.) /gm).length,
  그림: text => find(text, /<img src="([^"]+)"/g),
  '이어진 주소': text => kinds(find(text, /\]\(([^#)][^)]*)\)/g)),
  '터미널에 적을 것': text => find(text, /^```[^]*?^```/gm),
  '글자 그대로 적은 것': text => kinds(find(text, /`([^`\n]+)`/g)),
  '두 자리 이상인 숫자': text => kinds(find(text, /\d[\d.,]*\d/g)),
};

/** 깃허브가 제목에 붙이는 이름. 글 안에서 제목으로 이을 때 쓴다 */
const slug = title =>
  title
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N} _-]/gu, '')
    .replaceAll(' ', '-');

/** 앱에서 온 것들: 그 말의 메뉴에 나오는 이름, 굵게 적은 처음 값, 필요한 Node.js, 설치 화면의 폴더 */
function appIn(code) {
  const state = { settings: DEFAULTS, today: 0, shown: true, login: false, barText: true, version: '' };
  const items = menuOf({ ...state, say: speaker(code) }, {})
    .flatMap(item => [item, ...(item.submenu ?? [])])
    .filter(({ label, enabled }) => label && enabled !== false);
  return [
    ...items.map(({ label }) => label.replace(/…$| ?[(（].*[)）]$/, '')),
    ...items.filter(({ type, checked }) => type === 'radio' && checked).map(({ label }) => `**${label}`),
    ...SPEEDS.map(key => `**${DEFAULTS[key].toLocaleString('ko-KR')}/s**`),
    about.engines.node.replace('>=', ''),
    FOLDER,
  ];
}

check('앱이 할 줄 아는 말마다 소개 글이 있다', codes.toSorted(), Object.keys(LANGUAGES).toSorted());

const korean = texts[names.indexOf('README.md')];
names.forEach((name, i) => {
  const text = texts[i];
  for (const [what, of] of Object.entries(SAME)) {
    if (text !== korean) check(`${name}: 우리말 글과 같은 ${what}`, of(text), of(korean));
  }
  check(
    `${name}: 메뉴 이름과 처음 값이 앱과 같다`,
    appIn(codes[i]).filter(word => !text.includes(word)),
    [],
  );
  check(
    `${name}: 맨 위에서 다른 말로 갈 수 있다`,
    find(text.split('\n')[0], /href="([^"]+)"/g).sort(),
    names.filter(other => other !== name).sort(),
  );
  const titles = find(text, /^#+ (.+)$/gm).map(slug);
  const lost = [
    ...find(text, /\]\(#([^)]+)\)/g).filter(title => !titles.includes(title)),
    ...[...SAME.그림(text), ...SAME['이어진 주소'](text)].filter(
      to => !to.startsWith('https://') && !fs.existsSync(path.join(root, to)),
    ),
  ];
  check(`${name}: 이어진 제목과 파일이 모두 있다`, lost, []);
});

process.exit(result.bad ? 1 : 0);
