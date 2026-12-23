// 브라우저로 보는 미리보기: 밤 숲이나 작업 화면 위에서 앱과 같은 모닥불이 탄다. npm run preview로 연다.
import { Campfire } from '../app/art/fire.js';
import { Forest } from '../app/art/forest.js';
import { GH, clamp } from '../app/art/kit.js';
import { mini } from '../app/art/mini.js';
import { levelOf, perSec, rateOf, short } from '../app/burn.js';
import { FPS, Hearth } from '../app/hearth.js';
import { DEFAULTS } from '../app/settings.js';
import { Story } from './story.js';

const $ = id => document.getElementById(id);
const stage = $('stage');
const scene = $('scene');
const slider = $('speed');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const settings = { ...DEFAULTS, need: { phoenix: DEFAULTS.phoenix, dragon: DEFAULTS.dragon } };
const fire = new Campfire($('fire'));
const hearth = new Hearth(fire, settings, () => calm.matches);
const story = new Story(line => hearth.hear(line));
const { burner } = hearth;
let forest = null;
let playing = false;

// ─────────────────────────── 무대

function build() {
  const box = stage.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const dot = Math.max(2, Math.floor(Math.min(box.width / 66, box.height / (GH + 6))));
  const w = Math.ceil(box.width / dot) | 1;
  const h = Math.ceil(box.height / dot);
  const starry = (x, y) => x * dot > 330 || y * dot > 100; // 제목이 있는 자리는 비운다
  forest = new Forest(w, h, [w >> 1], { clearing: w * 0.42, starry });
  scene.width = w;
  scene.height = h;
  scene.style.width = `${w * dot}px`;
  scene.style.height = `${h * dot}px`;
  paint();
}

function paint() {
  if (!forest || scene.hidden) return;
  const dots = new Uint8ClampedArray(forest.paint([fire]).buffer);
  scene.getContext('2d').putImageData(new ImageData(dots, forest.w, forest.h), 0, 0);
}

// ─────────────────────────── 조절판

const TICKS = [0, 1 / 16, 0.15, 0.3, 0.5, 1]; // 가장 큰 불이 되는 속도의 몇 배에 눈금을 둘지
const top = Math.round(levelOf(Infinity, 1) * 100);
slider.max = top;
$('ticks').innerHTML = TICKS.map((k, i) => {
  const at = (levelOf(k, 1) * 1e4) / top;
  const more = i === TICKS.length - 1 ? '/s 이상' : '';
  return `<span style="left:${at}%">${short(k * settings.full)}${more}</span>`;
}).join('');
$('doc').innerHTML = [62, 88, 74, 91, 40, 0, 83, 77, 95, 58, 0, 90, 69, 81, 47, 88, 73]
  .map(wide => `<i style="width:${wide}%"></i>`)
  .join('');

const over = speed => `최근 20초 평균이 ${perSec(speed)}를 넘으면`;
const NOTES = {
  play: '예시 작업을 재생하고 있어요. 응답이 끝날 때마다 실제 토큰 수만큼 장작이 들어가요.',
  slide: '막대를 움직여 토큰 속도에 따른 불 크기를 보세요.',
  big: `초당 ${settings.full}토큰이면 불이 가장 커져요.`,
  phoenix: `${over(settings.phoenix)} 불이 불사조로 변해요.`,
  dragon: `${over(settings.dragon)} 불이 용으로 변해요. 불사조가 먼저 나와 있으면 용으로 바뀌어요.`,
  out: '5시간 동안 작업이 없으면 불이 꺼져요. 다시 일하면 살아나요.',
  ash: '한도를 다 쓰면 재만 남아요. 한도가 풀리면 재에서 불사조가 날아오르고 새 장작이 쌓여요.',
};

function play(on) {
  playing = on;
  burner.clear();
  burner.manual = on ? null : 0;
  if (on) story.play(performance.now());
  else story.stop();
  $('play').setAttribute('aria-pressed', on);
  $('note').textContent = NOTES[on ? 'play' : 'slide'];
}

$('play').addEventListener('click', () => play(!playing));
slider.addEventListener('input', () => {
  if (playing) play(false);
  burner.manual = rateOf(slider.value / 100, settings.full);
});
for (const button of document.querySelectorAll('[data-show]')) {
  button.addEventListener('click', () => {
    hearth.show(button.dataset.show);
    $('note').textContent = NOTES[button.dataset.show];
  });
}
const views = document.querySelectorAll('[data-view]');
for (const button of views) {
  button.addEventListener('click', () => {
    const { view } = button.dataset;
    for (const b of views) b.setAttribute('aria-pressed', b === button);
    scene.hidden = view !== 'forest';
    $('desk').hidden = view === 'forest';
    stage.classList.toggle('day', view === 'day');
    stage.classList.toggle('flat', view !== 'forest');
    paint();
  });
}

const NAMES = { phoenix: '불사조', dragon: '용', out: '꺼진 불', ash: '재' };
const SIZES = [
  [0.05, '숯불'],
  [0.3, '잔불'],
  [0.62, '모닥불'],
  [0.97, '큰불'],
  [1.2, '활활'],
  [Infinity, '불기둥'],
];

function report() {
  const L = fire.level;
  const state = fire.beast?.kind ?? fire.mood;
  $('rate').querySelector('b').textContent = fire.say.replace('⌛', '');
  $('rate').querySelector('span').textContent = NAMES[state] ?? SIZES.find(([to]) => L < to)[1];
  $('miniRate').textContent = burner.rate ? perSec(burner.rate) : '';
  mini($('mini').getContext('2d'), L, fire.t, fire.mood);
  if (playing || document.activeElement !== slider) slider.value = Math.round(L * 100);
  slider.setAttribute('aria-valuetext', `초당 ${Math.round(burner.rate)}토큰`);
}

// ─────────────────────────── 시작

for (const canvas of [scene, $('fire')]) {
  canvas.addEventListener('pointerdown', () => fire.burst(7));
  canvas.addEventListener('pointermove', e => {
    if (Math.abs(e.movementX) > 3) fire.wind = clamp(e.movementX / 26, -1, 1);
  });
}
$('fire').style.width = `${fire.canvas.width * settings.dot}px`;
new ResizeObserver(build).observe(stage);
build();
play(true);
setInterval(() => {
  const now = performance.now();
  story.tick(now);
  if (hearth.frame(now)) paint();
}, 1000 / FPS);
setInterval(report, 200);
