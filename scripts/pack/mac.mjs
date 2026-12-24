// 맥용 앱(dist/토큰멍.app): 받아 둔 Electron을 복사해 이름표, 아이콘, 코드를 넣고 임시로 서명한다
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { LANGUAGES } from '../../app/words.js';
import { at } from '../kit.mjs';
import { about, copyCode, electron } from './code.mjs';
import { dress } from './installer.mjs';

const { productName, version } = about;
const ID = 'com.tokencampfire.desktop'; // 맥이 앱을 알아보는 이름표라 한번 배포하면 바꾸지 않는다
const EXE = 'Token Campfire'; // 안쪽 실행 파일 이름. 한글로 하면 서명이 깨진다
const SPOKEN = Object.keys(LANGUAGES).map(code => `${code.replace('-', '_')}.lproj`); // 할 줄 아는 말. 맥이 이 가운데서 컴퓨터의 언어에 맞는 것을 고른다

export const out = at('dist', `${productName}.app`);
const inside = (...parts) => path.join(out, 'Contents', ...parts);
export const exe = inside('MacOS', EXE);

const run = (command, ...args) =>
  execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const readPlist = file => JSON.parse(run('plutil', '-convert', 'json', '-o', '-', file));
const writePlist = (file, data) =>
  execFileSync('plutil', ['-convert', 'xml1', '-o', file, '-'], { input: JSON.stringify(data) });

export function build() {
  copyElectron();
  copyCode(inside('Resources'));
  label();
  sign();
}

function copyElectron() {
  run('cp', '-cR', path.join(electron, 'Electron.app'), out);
  // 할 줄 모르는 말과 예제를 뺀다
  for (const dir of ['Resources', 'Frameworks/Electron Framework.framework/Versions/A/Resources']) {
    for (const file of fs.readdirSync(inside(dir))) {
      if (!file.endsWith('.lproj') || SPOKEN.includes(file)) continue;
      fs.rmSync(inside(dir, file), { recursive: true });
    }
  }
  for (const file of ['default_app.asar', 'electron.icns']) fs.rmSync(inside('Resources', file));
  fs.copyFileSync(at('icon/app.icns'), inside('Resources/app.icns'));
  // 나눠 줄 때 함께 넣어야 하는 사용 허락문
  fs.copyFileSync(path.join(electron, 'LICENSE'), inside('Resources/LICENSE.electron.txt'));
  fs.copyFileSync(path.join(electron, 'LICENSES.chromium.html'), inside('Resources/LICENSES.chromium.html'));
}

function label() {
  // 이름표. 보이는 이름은 CFBundleDisplayName이다. CFBundleName은 Electron이 도우미 앱을 찾을 때 쓰니 EXE와 같아야 한다
  fs.renameSync(inside('MacOS/Electron'), exe);
  const versions = { CFBundleShortVersionString: version, CFBundleVersion: version };
  const info = {
    ...readPlist(inside('Info.plist')),
    ...versions,
    CFBundleName: EXE,
    CFBundleDisplayName: productName,
    CFBundleExecutable: EXE,
    CFBundleIdentifier: ID,
    CFBundleIconFile: 'app.icns',
    LSUIElement: true, // 독에 나타나지 않는 앱
  };
  // 쓰지 않는 카메라·마이크·블루투스 문구와 인터넷 예외를 지운다
  const unused = /UsageDescription$|^ElectronAsarIntegrity$|^NSAppTransportSecurity$/;
  for (const key of Object.keys(info)) if (unused.test(key)) delete info[key];
  writePlist(inside('Info.plist'), info);

  for (const kind of ['', 'GPU', 'Plugin', 'Renderer']) {
    const tail = kind && ` (${kind})`;
    const helper = `${EXE} Helper${tail}`;
    const dir = inside('Frameworks', `${helper}.app`);
    fs.renameSync(inside('Frameworks', `Electron Helper${tail}.app`), dir);
    fs.renameSync(
      path.join(dir, `Contents/MacOS/Electron Helper${tail}`),
      path.join(dir, 'Contents/MacOS', helper),
    );
    writePlist(path.join(dir, 'Contents/Info.plist'), {
      ...readPlist(path.join(dir, 'Contents/Info.plist')),
      ...versions,
      CFBundleName: helper,
      CFBundleDisplayName: helper,
      CFBundleExecutable: helper,
      CFBundleIdentifier: `${ID}.helper${kind && `.${kind}`}`,
    });
  }
}

function sign() {
  // 안쪽부터 차례로. 만든 사람이 적히지 않는 임시 서명(-)이라, 내려받은 맥에서는 처음 열 때 한 번 허락해야 한다
  const core = inside('Frameworks/Electron Framework.framework/Versions/A');
  const list = (dir, end = '') =>
    fs
      .readdirSync(dir)
      .filter(file => file.endsWith(end))
      .map(file => path.join(dir, file));
  const parts = [
    ...list(path.join(core, 'Libraries'), '.dylib'),
    ...list(path.join(core, 'Helpers')),
    ...list(inside('Frameworks'), '.framework'),
    ...list(inside('Frameworks'), '.app'),
    out,
  ];
  for (const part of parts) run('codesign', '--force', '--sign', '-', part);
  run('codesign', '--verify', '--deep', '--strict', out);
}

/** 건넬 파일(dmg) 하나로 묶는다. 열면 설치 화면이 뜬다 */
export function wrap() {
  const app = path.basename(out);
  const volume = `${productName} ${version}`; // 옛 버전의 디스크가 열려 있어도 이름이 겹치지 않게
  const file = at('dist', `${volume} 맥용.dmg`);
  const box = fs.mkdtempSync(at('dist', '.box-'));
  fs.renameSync(out, path.join(box, app)); // 같은 앱이 두 곳에 남지 않게 옮겨 담는다
  dress(box, { app, volume });
  run('hdiutil', 'create', '-ov', '-volname', volume, '-srcfolder', box, '-format', 'ULMO', file);
  fs.rmSync(box, { recursive: true });
  return file;
}

/** 응용 프로그램 폴더의 앱을 새것으로 바꾸고 다시 켠다. 넣은 자리를 돌려준다 */
export async function install() {
  const to = `/Applications/${productName}.app`;
  const running = () =>
    spawnSync('pgrep', ['-f', `^/Applications/.*/Contents/MacOS/${EXE}$`], { encoding: 'utf8' })
      .stdout.split('\n')
      .filter(Boolean)
      .map(Number);
  if (fs.existsSync(to) && readPlist(`${to}/Contents/Info.plist`).CFBundleIdentifier !== ID) {
    throw new Error(`${to}는 다른 앱이라 덮어쓰지 않았습니다`);
  }
  for (const pid of running()) process.kill(pid);
  for (let i = 0; i < 50 && running().length; i++) await wait(100);
  fs.rmSync(to, { recursive: true, force: true });
  fs.renameSync(out, to);
  run('open', to);
  return to;
}
