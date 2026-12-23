// 불을 움직이는 그림(GIF)으로 뽑는다. ffmpeg가 있어야 한다
//   npm run reel            속도별 불을 나란히 → dist/불-속도별.gif
//   npm run reel -- 장면    불사조, 불사조에서 용으로, 꺼진 불, 재 → dist/불-장면.gif
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import { Campfire } from '../app/art/fire.js';
import { levelOf, perSec } from '../app/burn.js';
import { DEFAULTS } from '../app/settings.js';
import { Sheet, at, canvas } from './kit.mjs';

const FPS = 25;

function make(seed, level, say) {
  const fire = new Campfire(canvas(), seed);
  return Object.assign(fire, { level, say, talk: true });
}

// 불 하나와, 몇 초에 무엇을 할지
const SCENES = () => [
  { fire: make(41, 1.05, '612/s'), plan: { 1: f => f.become('phoenix'), 9.4: f => f.release() } },
  {
    fire: make(42, 1.05, '1.4k/s'),
    plan: { 1: f => f.become('phoenix'), 5: f => f.become('dragon'), 12: f => f.release() },
  },
  {
    fire: make(43, 0, '0/s'),
    plan: {
      1: f => {
        f.turn('out');
        f.say = 'zzz';
      },
    },
  },
  {
    fire: make(44, 0.5, '48/s'),
    plan: {
      1: f => {
        f.level = 0;
        f.turn('ash');
        f.say = '⌛2h 14m';
      },
      9: f => {
        f.turn('fire', true);
        f.say = '0/s';
      },
    },
  },
];
const SPEEDS = () =>
  [0, 0.125, 0.25, 0.5, 1].map((k, i) => {
    const rate = k * DEFAULTS.full;
    return { fire: make(20 + i, levelOf(rate, DEFAULTS.full), perSec(rate)), plan: {} };
  });

const scenes = process.argv[2] === '장면';
const acts = scenes ? SCENES() : SPEEDS();
const seconds = scenes ? 14 : 7;
const sheet = new Sheet(acts.length, 2, { scale: 4, gap: 0 });
const out = at('dist', scenes ? '불-장면.gif' : '불-속도별.gif');
fs.mkdirSync(at('dist'), { recursive: true });

const palette =
  'split[a][b];[a]palettegen=max_colors=200:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle';
const input = `-f rawvideo -pix_fmt rgb24 -s ${sheet.w}x${sheet.h} -r ${FPS} -i -`.split(' ');
const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', ...input, '-filter_complex', palette, out], {
  stdio: ['pipe', 'inherit', 'inherit'],
});

for (const { fire } of acts) {
  for (let i = 0; i < 6 * FPS; i++) {
    fire.step(1 / FPS);
    if (i % 3 === 0) fire.draw(3 / FPS);
  }
}
for (let n = 0; n < seconds * FPS; n++) {
  acts.forEach(({ fire, plan }, col) => {
    for (const [second, act] of Object.entries(plan)) if (Math.round(second * FPS) === n) act(fire);
    fire.step(1 / FPS);
    fire.draw(1 / FPS);
    sheet.put(col, 0, fire, 'light');
    sheet.put(col, 1, fire, 'dark');
  });
  if (!ffmpeg.stdin.write(Buffer.from(sheet.dots))) await once(ffmpeg.stdin, 'drain');
}
ffmpeg.stdin.end();
await once(ffmpeg, 'close');
console.log(out, `${Math.round(fs.statSync(out).size / 1024)}KB`);
