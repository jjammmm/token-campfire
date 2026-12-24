// 맥용 파일(dmg)을 열면 뜨는 설치 화면. 앱을 응용 프로그램 폴더로 끌어 놓으면 된다는 것을 그림으로 알린다.
// 배경은 icon/install.png다. 모양을 바꾸려면 그림 프로그램으로 고치고 npm run pack -- 묶기를 돌린다.
// 앱과 폴더의 아이콘, 이름은 맥이 그 위에 그린다. 이름은 늘 검은 글자라 그 자리는 밝아야 한다
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { at, grow, png, readDots } from '../kit.mjs';
import { dsStore } from './finder.mjs';

/** 바로가기의 이름. 맥이 컴퓨터의 언어로 바꿔 주지 않아서, 어느 말을 쓰든 알아보는 이름으로 둔다 */
export const FOLDER = 'Applications';
export const PICTURE = '.background.tiff';

// 모두 포인트. 배경 그림과 맞춘 자리라서, 그림에서 옮기면 여기서도 옮긴다
const WINDOW = { width: 680, height: 404 };
const ICON = 128;
const LINE = 156; // 앱과 폴더의 가운데 높이
const DOT = 2; // 배경의 점 하나. 앱 아이콘이 위의 크기일 때 그 점과 같은 크기다

/** 앱이 든 폴더(box)를 꾸민다. app은 앱 파일의 이름, volume은 디스크 이름 */
export function dress(box, { app, volume }) {
  fs.symlinkSync('/Applications', path.join(box, FOLDER));
  paint(path.join(box, PICTURE));
  const places = {
    [app]: [160, LINE],
    [FOLDER]: [520, LINE],
    [PICTURE]: [340, 2 * WINDOW.height], // 숨은 파일을 보이게 해 둔 맥에서도 창 밖에 있게
  };
  const store = dsStore({ volume, picture: PICTURE, ...WINDOW, icon: ICON, text: 13, places });
  fs.writeFileSync(path.join(box, '.DS_Store'), store);
}

/** 보통 화면과 두 배로 촘촘한 화면에서 모두 또렷하게, 두 크기를 한 파일에 담는다 */
function paint(file) {
  const { w, h, dots } = readDots(at('icon/install.png'));
  if (w !== 384 || h !== 216) throw new Error('install.png는 384×216이어야 합니다');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'install-'));
  const sizes = [DOT, DOT * 2].map(k => {
    const size = path.join(work, `${k}.png`);
    fs.writeFileSync(size, png(w * k, h * k, grow(dots, w, k), 4));
    return size;
  });
  execFileSync('tiffutil', ['-cathidpicheck', ...sizes, '-out', file], { stdio: 'pipe' });
  fs.rmSync(work, { recursive: true });
}
