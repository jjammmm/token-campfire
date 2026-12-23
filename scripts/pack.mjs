// 더블클릭으로 여는 앱(dist/토큰 불멍.app)을 만든다. 받아 둔 Electron을 복사해 이름, 아이콘, 코드를 넣고 이 맥에서 쓸 서명을 한다.
//   npm run pack            만들고, 잠깐 켜서 제대로 뜨는지 본다
//   npm run pack -- 설치    응용 프로그램 폴더로 옮기고 새 앱으로 다시 켠다
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync, spawn, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const at = (...p) => path.join(fileURLToPath(new URL('..', import.meta.url)), ...p), { name, productName: NAME, version, description, main } = JSON.parse(fs.readFileSync(at('package.json'), 'utf8'));
const ID = 'com.tokencampfire.desktop', EXE = 'Token Campfire'; // ID는 맥이 앱을 알아보는 이름표라 한번 배포하면 바꾸지 않는다. EXE는 안쪽 파일 이름: 한글로 하면 서명이 깨진다
const run = (cmd, ...args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }), from = at('node_modules/electron/dist'), out = at('dist', NAME + '.app'), inside = (...p) => path.join(out, 'Contents', ...p), wait = ms => new Promise(r => setTimeout(r, ms));
const plist = (file, change) => { const o = JSON.parse(run('plutil', '-convert', 'json', '-o', '-', file)); change(o); execFileSync('plutil', ['-convert', 'xml1', '-o', file, '-'], { input: JSON.stringify(o) }); };

// 틀: Electron을 복사하고 쓰지 않는 언어와 예제를 뺀다
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(at('dist'), { recursive: true }); run('cp', '-cR', path.join(from, 'Electron.app'), out);
for (const dir of [inside('Resources'), inside('Frameworks/Electron Framework.framework/Versions/A/Resources')]) for (const f of fs.readdirSync(dir)) if (f.endsWith('.lproj') && !['ko.lproj', 'en.lproj'].includes(f)) fs.rmSync(path.join(dir, f), { recursive: true });
for (const f of ['default_app.asar', 'electron.icns']) fs.rmSync(inside('Resources', f));

// 코드: 여기 적은 것만 들어간다. CLAUDE.md, 시험, 스크립트는 넣지 않는다
fs.mkdirSync(inside('Resources/app')); for (const f of ['main.js', 'preload.js', 'app']) fs.cpSync(at(f), inside('Resources/app', f), { recursive: true, filter: f => !path.basename(f).startsWith('.') });
fs.writeFileSync(inside('Resources/app/package.json'), JSON.stringify({ name, productName: NAME, version, description, main }, null, 2)); fs.copyFileSync(at('icon/app.icns'), inside('Resources/app.icns'));
fs.copyFileSync(path.join(from, 'LICENSE'), inside('Resources/LICENSE.electron.txt')); fs.copyFileSync(path.join(from, 'LICENSES.chromium.html'), inside('Resources/LICENSES.chromium.html')); // 나눠 줄 때 함께 넣어야 하는 사용 허락문

// 이름표: 보이는 이름은 CFBundleDisplayName이다. CFBundleName은 Electron이 도우미 앱을 찾을 때 쓰니 EXE와 같아야 한다. 독에 나타나지 않는 앱(LSUIElement)으로 하고, 쓰지 않는 카메라·마이크·블루투스 문구와 인터넷 예외를 지운다
fs.renameSync(inside('MacOS/Electron'), inside('MacOS', EXE));
plist(inside('Info.plist'), o => { Object.assign(o, { CFBundleName: EXE, CFBundleDisplayName: NAME, CFBundleExecutable: EXE, CFBundleIdentifier: ID, CFBundleIconFile: 'app.icns', CFBundleShortVersionString: version, CFBundleVersion: version, LSUIElement: true }); for (const k of Object.keys(o)) if (/UsageDescription$|^ElectronAsarIntegrity$|^NSAppTransportSecurity$/.test(k)) delete o[k]; });
for (const [kind, tail] of [['', ''], [' (GPU)', '.GPU'], [' (Plugin)', '.Plugin'], [' (Renderer)', '.Renderer']]) { const was = 'Electron Helper' + kind, now = `${EXE} Helper${kind}`, dir = inside('Frameworks', now + '.app');
  fs.renameSync(inside('Frameworks', was + '.app'), dir); fs.renameSync(path.join(dir, 'Contents/MacOS', was), path.join(dir, 'Contents/MacOS', now)); plist(path.join(dir, 'Contents/Info.plist'), o => Object.assign(o, { CFBundleName: now, CFBundleDisplayName: now, CFBundleExecutable: now, CFBundleIdentifier: `${ID}.helper${tail}`, CFBundleShortVersionString: version, CFBundleVersion: version })); }

// 서명: 안쪽부터 차례로. 아직은 이 맥에서만 통하는 임시 서명(-)이다
const core = inside('Frameworks/Electron Framework.framework/Versions/A'), list = (dir, ok) => fs.readdirSync(dir).filter(ok).map(f => path.join(dir, f));
for (const f of [...list(path.join(core, 'Libraries'), f => f.endsWith('.dylib')), ...list(path.join(core, 'Helpers'), () => true), ...list(inside('Frameworks'), f => f.endsWith('.framework')), ...list(inside('Frameworks'), f => f.endsWith('.app')), out]) run('codesign', '--force', '--sign', '-', f);
run('codesign', '--verify', '--deep', '--strict', out); console.log(`dist/${NAME}.app ${version}, ${run('du', '-sm', out).split('\t')[0]}MB, 서명 확인`);

// 켜 보기: 빈 집을 주고 진짜로 띄운다. 화면 코드가 돌아야 감시기가 켜지므로, 감시기의 첫 신호가 오면 다 된 것이다. Antigravity 폴더를 알아보는지(a 1)로 SQLite를 읽을 수 있는지도 본다
{ const home = fs.mkdtempSync(path.join(os.tmpdir(), 'fire-pack-')), t = Date.now(); fs.mkdirSync(path.join(home, '.gemini/antigravity/conversations'), { recursive: true }); const p = spawn(inside('MacOS', EXE), { env: { ...process.env, FIRE_HOME: home, FIRE_DEBUG: '1' } }); let said = ''; for (const s of [p.stdout, p.stderr]) s.on('data', d => { said += d; });
  const done = new Promise(r => p.on('exit', r)); const lit = () => /\bn\t0$/m.test(said) && /\br\ta\t1$/m.test(said); while (!lit() && p.exitCode === null && p.signalCode === null && Date.now() - t < 15e3) await wait(50); const ok = lit(), took = Date.now() - t; p.kill(); await done; await wait(300); fs.rmSync(home, { recursive: true, force: true, maxRetries: 5 });
  console.log(ok ? `켜 보기: 통과 (${(took / 1000).toFixed(1)}초 만에 불이 붙음)` : `켜 보기: 실패\n${said}`); if (!ok) process.exit(1); }

if (process.argv[2] === '설치') {
  const to = `/Applications/${NAME}.app`, pids = () => spawnSync('pgrep', ['-f', `^/Applications/.*/Contents/MacOS/${EXE}$`], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean).map(Number);
  if (fs.existsSync(to) && JSON.parse(run('plutil', '-convert', 'json', '-o', '-', to + '/Contents/Info.plist')).CFBundleIdentifier !== ID) throw new Error(`${to}는 다른 앱이라 덮어쓰지 않았습니다`);
  for (const p of pids()) process.kill(p); for (let i = 0; i < 50 && pids().length; i++) await wait(100);
  fs.rmSync(to, { recursive: true, force: true }); fs.renameSync(out, to); run('open', to); console.log(`${to}에 넣고 켰습니다`);
}
