// 불을 움직이는 그림(GIF)으로 뽑는다. ffmpeg가 있어야 한다
// 예: npm run reel            속도 0, 25, 60, 120, 200을 나란히 → dist/불-속도별.gif
//     npm run reel -- 장면    불사조, 불사조에서 용으로, 꺼진 불, 재 → dist/불-장면.gif
import fs from 'node:fs'; import { spawn } from 'node:child_process'; import fire from '../app/fire.js'; import burn from '../app/burn.js'; import { canvas, Sheet } from './shots.mjs';
const { Campfire } = fire, { levelOf, perSec } = burn, FPS = 25, scenes = process.argv[2] === '장면', make = (seed, level, say) => { const f = new Campfire(canvas(), seed); f.level = level; f.say = say; f.talk = true; return f; };
const acts = scenes ? [ // [불, 몇 초에 무엇을 할지]
  [make(41, 1.05, '612/s'), { 1: f => f.become('phoenix'), 9.4: f => f.release() }], [make(42, 1.05, '1.4k/s'), { 1: f => f.become('phoenix'), 5: f => f.become('dragon'), 12: f => f.release() }],
  [make(43, 0, '0/s'), { 1: f => { f.turn('out'); f.say = 'zzz'; } }], [make(44, .5, '48/s'), { 1: f => { f.level = 0; f.turn('ash'); f.say = '⌛2h 14m'; }, 9: f => { f.turn('fire', true); f.say = '0/s'; } }]]
  : [0, 25, 60, 120, 200].map((v, i) => [make(20 + i, levelOf(v, 200), perSec(v)), {}]);
const long = scenes ? 14 : 7, rows = ['light', 'dark'], sheet = new Sheet(acts.length, 2, { scale: 4, gap: 0 }), out = new URL(`../dist/${scenes ? '불-장면' : '불-속도별'}.gif`, import.meta.url).pathname; fs.mkdirSync(new URL('../dist/', import.meta.url), { recursive: true });
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${sheet.w}x${sheet.h}`, '-r', FPS, '-i', '-', '-filter_complex', 'split[a][b];[a]palettegen=max_colors=200:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', decodeURIComponent(out)], { stdio: ['pipe', 'inherit', 'inherit'] });
for (const [f] of acts) for (let i = 0; i < 6 * FPS; i++) { f.step(1 / FPS); if (i % 3 === 0) f.draw(3 / FPS); }
for (let n = 0; n < long * FPS; n++) { acts.forEach(([f, plan], c) => { for (const at in plan) if (Math.round(at * FPS) === n) plan[at](f); f.step(1 / FPS); f.draw(1 / FPS); rows.forEach((bg, r) => sheet.put(c, r, f.img, bg)); }); if (!ff.stdin.write(Buffer.from(sheet.buf))) await new Promise(r => ff.stdin.once('drain', r)); }
ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log(decodeURIComponent(out), Math.round(fs.statSync(decodeURIComponent(out)).size / 1024) + 'KB');
