// 맥용 설치 화면. 작은 디스크를 진짜로 만들어 맥에게 물어본다: 창 모양을 적은 파일이 조금만 어긋나도 배경이 말없이 사라진다
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FOLDER, PICTURE, dress } from '../scripts/pack/installer.mjs';
import { check, result } from './kit.mjs';

if (process.platform !== 'darwin') {
  console.log('맥에서만 본다');
  process.exit();
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'fire-installer-'));
const run = (command, args, input) => execFileSync(command, args, { input, encoding: 'utf8' }).trim();
const [app, volume] = ['불.app', `불 시험 ${process.pid}`];
const [box, dmg, disk] = [path.join(work, 'box'), path.join(work, 'fire.dmg'), `/Volumes/${volume}`];

/** 배경 그림의 바로가기를 맥이 따라가면 나오는 자리 */
function pictureOf(store) {
  const at = store.indexOf('icvpblob') + 8;
  const view = store.subarray(at + 4, at + 4 + store.readUInt32BE(at));
  const alias = path.join(work, 'picture.alias');
  const text = run('plutil', ['-extract', 'backgroundImageAlias', 'raw', '-o', '-', '-'], view);
  fs.writeFileSync(alias, Buffer.from(text, 'base64'));
  return run('osascript', ['-e', `POSIX path of (read POSIX file "${alias}" as alias)`]).normalize();
}

fs.mkdirSync(path.join(box, app), { recursive: true });
dress(box, { app, volume });
// 건넬 파일과 달리 압축하지 않는다: 만들고 여는 시간이 절반이 된다
run('hdiutil', ['create', '-quiet', '-volname', volume, '-srcfolder', box, '-format', 'UDRW', dmg]);
run('hdiutil', ['attach', '-readonly', '-nobrowse', '-noautoopen', dmg]);
try {
  const store = fs.readFileSync(path.join(disk, '.DS_Store'));
  const files = fs.readdirSync(disk).filter(name => name !== '.DS_Store');
  const placed = name =>
    store.includes(Buffer.concat([Buffer.from(name, 'utf16le').swap16(), Buffer.from('Iloc')]));
  check('맥이 배경 그림을 찾는다', pictureOf(store), path.join(disk, PICTURE));
  check('든 것', files.sort(), [PICTURE, FOLDER, app]);
  check(
    '든 것마다 놓을 자리가 있다',
    files.filter(name => !placed(name)),
    [],
  );
  check('폴더는 응용 프로그램 폴더로 이어진다', fs.readlinkSync(path.join(disk, FOLDER)), '/Applications');
  check('이 컴퓨터의 이름이 섞이지 않았다', store.includes(os.userInfo().username), false);
} finally {
  run('hdiutil', ['detach', disk]);
  fs.rmSync(work, { recursive: true });
}
process.exit(result.bad ? 1 : 0);
