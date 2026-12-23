// 더블클릭으로 여는 앱(dist/토큰 불멍.app)을 만든다. 받아 둔 Electron을 복사해 이름, 아이콘, 코드를 넣고 이 맥에서 쓸 서명을 한다.
//   npm run pack            만들고, 잠깐 켜서 제대로 뜨는지 본다
//   npm run pack -- 설치    응용 프로그램 폴더로 옮기고 새 앱으로 다시 켠다
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { at } from './kit.mjs';

const { name, productName, version, description, type, main } = JSON.parse(
  fs.readFileSync(at('package.json'), 'utf8'),
);
const ID = 'com.tokencampfire.desktop'; // 맥이 앱을 알아보는 이름표라 한번 배포하면 바꾸지 않는다
const EXE = 'Token Campfire'; // 안쪽 실행 파일 이름. 한글로 하면 서명이 깨진다
const CODE = ['main.js', 'preload.cjs', 'app']; // 앱에 들어가는 것은 이것뿐이다. 시험, 스크립트, 메모는 넣지 않는다

const electron = at('node_modules/electron/dist');
const out = at('dist', `${productName}.app`);
const inside = (...parts) => path.join(out, 'Contents', ...parts);
const run = (command, ...args) =>
  execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const readPlist = file => JSON.parse(run('plutil', '-convert', 'json', '-o', '-', file));
const writePlist = (file, data) =>
  execFileSync('plutil', ['-convert', 'xml1', '-o', file, '-'], { input: JSON.stringify(data) });

function copyElectron() {
  // 틀: 쓰지 않는 언어와 예제를 뺀다
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(at('dist'), { recursive: true });
  run('cp', '-cR', path.join(electron, 'Electron.app'), out);
  for (const dir of ['Resources', 'Frameworks/Electron Framework.framework/Versions/A/Resources']) {
    for (const file of fs.readdirSync(inside(dir))) {
      if (!file.endsWith('.lproj') || ['ko.lproj', 'en.lproj'].includes(file)) continue;
      fs.rmSync(inside(dir, file), { recursive: true });
    }
  }
  for (const file of ['default_app.asar', 'electron.icns']) fs.rmSync(inside('Resources', file));
}

function copyCode() {
  fs.mkdirSync(inside('Resources/app'));
  for (const item of CODE) {
    fs.cpSync(at(item), inside('Resources/app', item), {
      recursive: true,
      filter: file => !path.basename(file).startsWith('.'),
    });
  }
  const about = { name, productName, version, description, type, main };
  fs.writeFileSync(inside('Resources/app/package.json'), JSON.stringify(about, null, 2));
  fs.copyFileSync(at('icon/app.icns'), inside('Resources/app.icns'));
  // 나눠 줄 때 함께 넣어야 하는 사용 허락문
  fs.copyFileSync(path.join(electron, 'LICENSE'), inside('Resources/LICENSE.electron.txt'));
  fs.copyFileSync(path.join(electron, 'LICENSES.chromium.html'), inside('Resources/LICENSES.chromium.html'));
}

function label() {
  // 이름표. 보이는 이름은 CFBundleDisplayName이다. CFBundleName은 Electron이 도우미 앱을 찾을 때 쓰니 EXE와 같아야 한다
  fs.renameSync(inside('MacOS/Electron'), inside('MacOS', EXE));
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
  // 안쪽부터 차례로. 아직은 이 맥에서만 통하는 임시 서명(-)이다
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

async function tryOut() {
  // 빈 집을 주고 진짜로 띄운다. 화면 코드가 돌아야 감시기가 켜지므로, 감시기의 첫 신호가 오면 다 된 것이다.
  // Antigravity 폴더를 알아보는지(a 1)로 SQLite를 읽을 수 있는지도 본다
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'fire-pack-'));
  const start = Date.now();
  fs.mkdirSync(path.join(home, '.gemini/antigravity/conversations'), { recursive: true });
  const app = spawn(inside('MacOS', EXE), { env: { ...process.env, FIRE_HOME: home, FIRE_DEBUG: '1' } });
  const ended = once(app, 'exit');
  let said = '';
  for (const stream of [app.stdout, app.stderr]) {
    stream.on('data', text => {
      said += text;
    });
  }
  const lit = () => /\bn\t0$/m.test(said) && /\br\ta\t1$/m.test(said);
  const running = () => app.exitCode === null && app.signalCode === null;
  while (!lit() && running() && Date.now() - start < 15e3) await wait(50);
  const seconds = ((Date.now() - start) / 1000).toFixed(1);
  app.kill();
  await ended;
  await wait(300);
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 5 });
  if (!lit()) throw new Error(`켜 보기: 실패\n${said}`);
  console.log(`켜 보기: 통과 (${seconds}초 만에 불이 붙음)`);
}

async function install() {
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
  console.log(`${to}에 넣고 켰습니다`);
}

copyElectron();
copyCode();
label();
sign();
console.log(`dist/${productName}.app ${version}, ${run('du', '-sm', out).split('\t')[0]}MB, 서명 확인`);
await tryOut();
if (process.argv[2] === '설치') await install();
