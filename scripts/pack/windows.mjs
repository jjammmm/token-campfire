// 윈도우용 앱(dist/토큰멍/): 받아 둔 Electron을 복사해 코드를 넣고, 실행 파일의 이름과 아이콘을 바꾼다
import fs from 'node:fs';
import path from 'node:path';
import { Data, NtExecutable, NtExecutableResource, Resource } from 'resedit';
import { LANGUAGES } from '../../app/words.js';
import { at } from '../kit.mjs';
import { about, copyCode, electron } from './code.mjs';

const { productName, version, description } = about;
const ENGLISH = { lang: 1033, codepage: 1200 }; // Electron이 이름표를 적어 둔 칸
const SPOKEN = Object.keys(LANGUAGES).map(code => `${code === 'en' ? 'en-US' : code}.pak`); // 할 줄 아는 말

export const out = at('dist', productName);
const inside = (...parts) => path.join(out, ...parts);
export const exe = inside(`${productName}.exe`);

export function build() {
  copyElectron();
  copyCode(inside('resources'));
  label();
}

function copyElectron() {
  fs.cpSync(electron, out, { recursive: true });
  fs.renameSync(inside('electron.exe'), exe);
  fs.renameSync(inside('LICENSE'), inside('LICENSE.electron.txt')); // 나눠 줄 때 함께 넣어야 하는 사용 허락문
  // 할 줄 모르는 말과 예제를 뺀다
  fs.rmSync(inside('resources/default_app.asar'));
  for (const file of fs.readdirSync(inside('locales'))) {
    if (!SPOKEN.includes(file)) fs.rmSync(inside('locales', file));
  }
}

function label() {
  // 탐색기, 작업 관리자, 시작 앱 목록에 보이는 그림과 이름
  const program = NtExecutable.from(fs.readFileSync(exe));
  const resource = NtExecutableResource.from(program);
  const icons = Data.IconFile.from(fs.readFileSync(at('icon/app.ico'))).icons.map(({ data }) => data);
  const [old] = Resource.IconGroupEntry.fromEntries(resource.entries);
  Resource.IconGroupEntry.replaceIconsForResource(resource.entries, old.id, old.lang, icons);
  const [info] = Resource.VersionInfo.fromEntries(resource.entries);
  info.setFileVersion(version);
  info.setProductVersion(version);
  info.setStringValues(ENGLISH, {
    ProductName: productName,
    FileDescription: productName, // 작업 관리자는 이 칸을 이름으로 보여 준다
    CompanyName: productName,
    LegalCopyright: '',
    InternalName: productName,
    OriginalFilename: path.basename(exe),
    Comments: description,
    FileVersion: version, // 그냥 두면 0.7.0.0처럼 적힌다
    ProductVersion: version,
  });
  info.outputToResourceEntries(resource.entries);
  resource.outputResource(program);
  fs.writeFileSync(exe, Buffer.from(program.generate()));
}
