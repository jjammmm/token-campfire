// 소개 글(README.md)에 넣는 움직이는 그림을 만든다: 밤 숲에서 타는 모닥불. 불은 앱이 그리는 것을 그대로 쓴다. ffmpeg가 있어야 한다
// 움직이는 PNG(APNG)다. 같은 그림이 GIF의 십분의 일이고, 못 읽는 곳에서는 첫 장면이 보인다
//   npm run readme            images/ 폴더의 그림을 모두 다시 만든다 (동시에)
//   npm run readme -- hero    하나만 (이름은 아래 PICTURES)
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Campfire } from '../app/art/fire.js';
import { Forest } from '../app/art/forest.js';
import { GH } from '../app/art/kit.js';
import { levelOf, perSec } from '../app/burn.js';
import { DEFAULTS } from '../app/settings.js';
import { Desk } from './desk.mjs';
import { at, canvas } from './kit.mjs';

const FPS = 50 / 3;
const CORNER = [5, 3, 2, 1, 1]; // 모서리를 점으로 둥글린다. 윗줄부터 비워 두는 점의 수
const { full } = DEFAULTS;

// ─────────────────────────── 불: 앱처럼 속도가 목표로 천천히 따라가고, 말풍선은 0.4초마다 바뀐다

class Actor {
  constructor(seed, rate) {
    this.fire = Object.assign(new Campfire(canvas(), seed), { talk: true });
    this.rate = this.goal = rate;
    this.saidAt = -1;
  }

  /** 꺼진 불(out)이나 재(ash) */
  rest(mood, say) {
    this.fire.turn(mood);
    this.fire.say = say;
    return this;
  }

  become(kind) {
    this.fire.become(kind);
    return this;
  }

  step(dt) {
    const { fire } = this;
    const want = this.goal * (1 + 0.05 * Math.sin(fire.t * 2.3));
    this.rate += (want - this.rate) * (1 - Math.exp(-dt / (this.goal > this.rate ? 0.45 : 1.1)));
    if (fire.mood === 'fire') {
      fire.level = levelOf(this.rate, full);
      if (fire.t - this.saidAt > 0.4) {
        this.saidAt = fire.t;
        fire.say = perSec(this.rate < 1 ? 0 : this.rate);
      }
    }
    for (let i = 0; i < 2; i++) fire.step(dt / 2);
    fire.draw(dt);
  }
}

// ─────────────────────────── 그림들. plan은 몇 초에 무엇을 할지
// 큰 그림은 너비가 1,600픽셀이 되게 한다. 소개 글에 800으로 넣으니 꼭 두 배라 점이 또렷하다

const go = rate => actors => {
  actors[0].goal = rate;
};
const become = (kind, rate) => actors => {
  actors[0].goal = rate;
  actors[0].fire.become(kind);
};
const forest = (w, ...spots) => new Forest(w, GH + 12, spots); // 가장 큰 불과 말풍선이 들어가는 높이
const tile = () => new Forest(56, 74, [28]);

const PICTURES = {
  // 첫 그림
  hero: () => ({
    stage: forest(160, 80),
    actors: [new Actor(13, 48)],
    seconds: 21.6,
    scale: 10,
    plan: {
      1.6: go(120),
      3.8: go(full),
      6.2: become('phoenix', 620),
      10.8: become('dragon', 1200),
      16.2(actors) {
        actors[0].goal = 0;
        actors[0].fire.release();
      },
      19.6: go(48),
    },
  }),
  // 작업 화면 위
  desk: () => ({
    stage: new Desk(800, 440),
    actors: [new Actor(16, 96)],
    seconds: 9,
    scale: 2,
    corner: 5,
    plan: {
      2(actors) {
        actors[0].goal = 175;
        actors[0].fire.toss(3);
      },
      6.4: go(96),
    },
  }),
  // 속도 비교
  speed: () => ({
    stage: forest(200, 18, 54, 92, 131, 171), // 불이 클수록 자리를 넓게
    actors: [0, 0.125, 0.25, 0.5, 1].map((k, i) => new Actor(20 + i, k * full)),
    seconds: 6,
    scale: 8,
    warmup: 6,
  }),
  phoenix: () => ({ stage: tile(), actors: [new Actor(41, 612).become('phoenix')], seconds: 4 }),
  dragon: () => ({ stage: tile(), actors: [new Actor(42, 1200).become('dragon')], seconds: 5 }),
  out: () => ({ stage: tile(), actors: [new Actor(43, 0).rest('out', 'zzz')], seconds: 4, warmup: 24 }),
  ash: () => ({ stage: tile(), actors: [new Actor(44, 0).rest('ash', '⌛2h 14m')], seconds: 4, warmup: 24 }),
};

// ─────────────────────────── 그림 파일로 만들기

function movie(name, { stage, actors, seconds, scale = 6, corner = 1, warmup = 4, plan = {} }) {
  const { w, h } = stage;
  const dt = 1 / FPS;
  const fires = actors.map(actor => actor.fire);
  const todo = Object.entries(plan).sort((a, b) => a[0] - b[0]);
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'readme-'));
  const raw = path.join(work, 'raw');
  const file = fs.openSync(raw, 'w');
  for (let i = 0; i < warmup * FPS; i++) for (const actor of actors) actor.step(dt);
  for (let n = 0; n < seconds * FPS; n++) {
    while (todo[0]?.[0] <= n * dt) todo.shift()[1](actors);
    for (const actor of actors) actor.step(dt);
    const { buffer, byteOffset, byteLength } = stage.paint(fires);
    fs.writeSync(file, rounded(new Uint8Array(buffer, byteOffset, byteLength), w, h, corner));
  }
  fs.closeSync(file);

  const input = `-y -v error -f rawvideo -pix_fmt rgba -s ${w}x${h} -r ${FPS} -i ${raw}`.split(' ');
  const palette = path.join(work, 'palette.png');
  const out = at('images', `${name}.png`);
  const paint = `scale=iw*${scale}:ih*${scale}:flags=neighbor[x];[x][1:v]paletteuse=dither=none`;
  execFileSync('ffmpeg', [...input, '-vf', 'palettegen=max_colors=255:reserve_transparent=1', palette]);
  execFileSync('ffmpeg', [
    ...input,
    ...['-i', palette, '-lavfi', paint],
    ...'-f apng -plays 0 -pred up'.split(' '),
    out,
  ]);
  fs.rmSync(work, { recursive: true });
  const size = Math.round(fs.statSync(out).size / 1024);
  console.log(`images/${name}.png ${w * scale}×${h * scale} ${seconds}초 ${size}KB`);
}

function rounded(dots, w, h, k) {
  CORNER.forEach((empty, row) => {
    for (let y = row * k; y < (row + 1) * k; y++) {
      for (let x = 0; x < empty * k; x++) {
        for (const X of [x, w - 1 - x]) for (const Y of [y, h - 1 - y]) dots[(Y * w + X) * 4 + 3] = 0;
      }
    }
  });
  return dots;
}

const wanted = process.argv.slice(2);
if (wanted.length === 1) movie(wanted[0], PICTURES[wanted[0]]());
else {
  const all = (wanted.length ? wanted : Object.keys(PICTURES)).map(name =>
    spawn(process.execPath, [import.meta.filename, name], { stdio: 'inherit' }),
  );
  const codes = await Promise.all(all.map(p => once(p, 'close')));
  process.exit(codes.every(([code]) => code === 0) ? 0 : 1);
}
