// 임시 점검: 윈도우에서 불이 느려지는 조건을 찾는다. 찾고 나면 지운다
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { BrowserWindow, app, screen } from 'electron';
import { add, answer, ask } from '../fake.mjs';

const has = new Set((process.env.VARIANT ?? '').split(','));
const home = process.env.FIRE_HOME;
const ignored = [];
if (has.has('nohw')) app.disableHardwareAcceleration();
if (has.has('nooccl')) app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
if (has.has('warpoff')) app.commandLine.appendSwitch('disable-gpu');
for (const show of ['show', 'showInactive']) {
  const was = BrowserWindow.prototype[show];
  BrowserWindow.prototype[show] = function () {
    if (has.has('opacity')) this.setOpacity(0);
    return was.call(this);
  };
}
const ignore = BrowserWindow.prototype.setIgnoreMouseEvents;
BrowserWindow.prototype.setIgnoreMouseEvents = function (...args) {
  ignored.push(args[0]);
  if (!has.has('noignore')) return ignore.apply(this, args);
};

const MEASURE = ms => `(async () => {
  const { fire } = hearth;
  const step = fire.step.bind(fire);
  const draw = fire.draw.bind(fire);
  const steps = [], draws = [], at = [];
  let busy = 0, raf = 0, tick = 0, on = true;
  fire.step = dt => { const t = performance.now(); step(dt); busy += performance.now() - t; };
  fire.draw = dt => { const t = performance.now(); draw(dt); draws.push(performance.now() - t); steps.push(busy); busy = 0; at.push(performance.now()); };
  const loop = () => { raf++; if (on) requestAnimationFrame(loop); };
  loop();
  const timer = setInterval(() => tick++, 10);
  const start = performance.now();
  await new Promise(done => setTimeout(done, ${ms}));
  on = false;
  clearInterval(timer);
  fire.step = step; fire.draw = draw;
  const mid = list => +([...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? -1).toFixed(2);
  const took = (performance.now() - start) / 1000;
  return { frames: +(at.length / took).toFixed(1), step: mid(steps), draw: mid(draws), raf: +(raf / took).toFixed(1), tick: +(tick / took).toFixed(1), took: +took.toFixed(1), seen: document.visibilityState, mood: fire.mood, area: fire.area() };
})()`;

async function probe() {
  await app.whenReady();
  let win;
  while (!(win = BrowserWindow.getAllWindows()[0]) || !win.isVisible()) await wait(50);
  const js = code => win.webContents.executeJavaScript(code);
  while (!(await js('!!window.hearth && hearth.fire.t > 0'))) await wait(50);
  const s = app.getGPUFeatureStatus();
  console.log(
    `  ${process.env.VARIANT || '그대로'}: 코어 ${os.availableParallelism()} 배율 ${screen.getPrimaryDisplay().scaleFactor} 주사율 ${screen.getPrimaryDisplay().displayFrequency} canvas=${s['2d_canvas']} 합성=${s.gpu_compositing} 래스터=${s.rasterization}`,
  );
  app.getAppMetrics();
  console.log('    꺼진 불', JSON.stringify(await js(MEASURE(2000))));
  const log = path.join(home, '.claude/projects/p/s.jsonl');
  add(log, ask('안녕'), answer('a', 9000, 'tool_use'));
  await wait(1500);
  app.getAppMetrics();
  console.log('    큰 불 ', JSON.stringify(await js(MEASURE(3000))));
  console.log(
    '    CPU   ',
    app
      .getAppMetrics()
      .map(m => `${m.type} ${m.cpu.percentCPUUsage.toFixed(0)}%`)
      .join(', '),
  );
  if (has.has('mouse')) {
    const b = win.getBounds();
    const [x, y] = [Math.round(b.x + b.width / 2), Math.round(b.y + (b.height * 80) / 84)];
    const type = `Add-Type -AssemblyName System.Windows.Forms; Add-Type 'using System; using System.Runtime.InteropServices; public static class H { [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y); [DllImport("user32.dll")] public static extern void mouse_event(int w, int x, int y, int d, IntPtr m); }'; $s = [Windows.Forms.SystemInformation]::PrimaryMonitorSize;`;
    const ps = code =>
      execFileSync('pwsh', ['-NoProfile', '-Command', type + code])
        .toString()
        .trim();
    for (const [name, code] of [
      ['SetCursorPos', `[H]::SetCursorPos(${x}, ${y})`],
      [
        'mouse_event',
        `[H]::mouse_event(0x8001, [Math]::Floor(${x} * 65536 / $s.Width) + 1, [Math]::Floor(${y} * 65536 / $s.Height) + 1, 0, 0)`,
      ],
    ]) {
      const n = ignored.length;
      const out = ps(
        `[H]::SetCursorPos(5, 5); Start-Sleep -Milliseconds 300; ${code}; Start-Sleep -Milliseconds 900; [Windows.Forms.Cursor]::Position`,
      );
      await wait(500);
      console.log(
        `    ${name} → 클릭 받기 ${JSON.stringify(ignored.slice(n))} 커서 ${out.replace(/\s+/g, ' ')} 바라던 곳 ${x},${y} 배율 ${JSON.stringify(b)}`,
      );
    }
  }
  app.exit(0);
}
fs.mkdirSync(path.join(home, '.claude/projects/p'), { recursive: true });
import('../../main.js').then(probe).catch(e => {
  console.log('    멈춤', e.stack);
  app.exit(1);
});
