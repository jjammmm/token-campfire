// 앱 안에 넣는 것: 코드와 앱 소개. 맥과 윈도우가 같다
import fs from 'node:fs';
import path from 'node:path';
import 'electron'; // 아직 받아 두지 않았으면 여기서 내려받는다
import { at } from '../kit.mjs';

// 이것뿐이다. 시험, 스크립트, 메모는 넣지 않는다
const CODE = ['main.js', 'preload.cjs', 'app', 'system', 'LICENSE', 'LICENSE-ART.md'];

const { name, productName, version, description, homepage, license, type, main } = JSON.parse(
  fs.readFileSync(at('package.json'), 'utf8'),
);
export const about = { name, productName, version, description, homepage, license, type, main };
export const electron = at('node_modules/electron/dist'); // 받아 둔 Electron

/** 앱의 자료 폴더 안에 app 폴더를 만들어 코드를 넣는다 */
export function copyCode(resources) {
  const to = path.join(resources, 'app');
  fs.mkdirSync(to);
  for (const item of CODE) {
    fs.cpSync(at(item), path.join(to, item), {
      recursive: true,
      filter: file => !path.basename(file).startsWith('.'),
    });
  }
  fs.writeFileSync(path.join(to, 'package.json'), JSON.stringify(about, null, 2));
}
