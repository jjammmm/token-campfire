// '토큰 속도 기준' 창: 가장 큰 불, 불사조, 용이 나오는 속도를 숫자로 정한다.
// 정한 값은 저장소를 거쳐 화면 위의 모닥불(pet.js)에 바로 전해진다.
import { Campfire } from './art/fire.js';
import { Forest } from './art/forest.js';
import { levelOf, perSec } from './burn.js';
import { FPS } from './hearth.js';
import { DEFAULTS, SPEEDS, SPEED_MAX, SPEED_MIN, Settings, nudge, readSpeed } from './settings.js';

const NAMES = { full: '가장 큰 불', phoenix: '불사조', dragon: '용' };
const BEASTS = ['phoenix', 'dragon'];
const TYPING = 700; // 적다가 이만큼 멈추면 그 값으로 정한다 (ms)

const $ = id => document.getElementById(id);
const comma = n => n.toLocaleString('ko-KR');
const settings = new Settings(localStorage);

// ─────────────────────────── 밤 숲의 모닥불 셋: 숫자 칸 바로 위에서 그 숫자에 나오는 모습을 보여 준다

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const forest = new Forest(188, 102, [31, 94, 157], { starry: (x, y) => y > 13 }); // 창 제목 자리에는 별을 두지 않는다
const scene = Object.assign($('scene'), { width: forest.w, height: forest.h });
const fires = Object.fromEntries(
  SPEEDS.map((key, i) => {
    const fire = new Campfire(document.createElement('canvas'), 21 + i);
    return [key, Object.assign(fire, { level: levelOf(1, 1) })];
  }),
);
let wild = false; // 불사조와 용이 나와 있는지

function burn(frames) {
  const three = Object.values(fires);
  for (const fire of three) {
    for (let i = 0; i < frames; i++) fire.step(1 / FPS);
    fire.draw(frames / FPS);
  }
  const dots = new Uint8ClampedArray(forest.paint(three).buffer);
  scene.getContext('2d').putImageData(new ImageData(dots, forest.w, forest.h), 0, 0);
}

function dress() {
  for (const key of SPEEDS) {
    fires[key].say = perSec(settings[key]);
    fires[key].talk = key === 'full' || settings.beasts;
  }
  if (wild === settings.beasts) return;
  wild = settings.beasts;
  for (const kind of BEASTS) {
    if (wild) fires[kind].become(kind);
    else fires[kind].release();
  }
}

// ─────────────────────────── 숫자 칸

$('speeds').innerHTML = SPEEDS.map(
  key => `
    <div>
      <label for="${key}">${NAMES[key]}</label>
      <div class="field">
        <button type="button" data-way="-1" aria-label="${NAMES[key]} 속도 낮추기">−</button>
        <input id="${key}" role="spinbutton" inputmode="numeric" autocomplete="off"
          aria-valuemin="${SPEED_MIN}" aria-valuemax="${SPEED_MAX}" />
        <button type="button" data-way="1" aria-label="${NAMES[key]} 속도 높이기">+</button>
      </div>
      <small>기본값 ${comma(DEFAULTS[key])}토큰/초</small>
    </div>`,
).join('');

let typing = 0;

function change(key, value) {
  clearTimeout(typing);
  settings.change(key, value);
  show();
}

/** 칸에 적은 글자로 정한다. 읽을 수 없으면 원래 값으로 되돌린다 */
function read(key) {
  const speed = readSpeed($(key).value);
  if (speed !== null && speed !== settings[key]) change(key, speed);
  $(key).value = comma(settings[key]);
  if (speed !== null && speed !== settings[key]) {
    $('note').textContent = `${SPEED_MIN}에서 ${comma(SPEED_MAX)} 사이로 정할 수 있어요.`;
  }
}

for (const key of SPEEDS) {
  const input = $(key);
  const move = way => change(key, nudge(readSpeed(input.value) ?? settings[key], way));
  input.addEventListener('input', () => {
    clearTimeout(typing);
    const speed = readSpeed(input.value);
    if (speed >= SPEED_MIN && speed <= SPEED_MAX) typing = setTimeout(change, TYPING, key, speed);
  });
  input.addEventListener('focus', () => input.select());
  input.addEventListener('blur', () => read(key));
  input.addEventListener('keydown', e => {
    const way = { ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (e.key === 'Enter') read(key);
    if (!way) return;
    e.preventDefault();
    move(way);
  });
  for (const button of input.parentElement.querySelectorAll('button')) {
    button.addEventListener('click', () => move(Number(button.dataset.way)));
  }
}

$('beasts').addEventListener('change', e => change('beasts', e.target.checked));
$('reset').addEventListener('click', () => {
  for (const key of [...SPEEDS, 'beasts']) change(key, DEFAULTS[key]);
});
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') window.close();
});
window.addEventListener('pagehide', () => document.activeElement.blur()); // 적던 값을 정하고 닫는다

/** 정해진 값들을 화면에 옮긴다. 적고 있는 칸의 글자는 값이 같으면 건드리지 않는다 */
function show() {
  for (const key of SPEEDS) {
    const input = $(key);
    const off = BEASTS.includes(key) && !settings.beasts;
    const same = input === document.activeElement && readSpeed(input.value) === settings[key];
    if (!same) input.value = comma(settings[key]);
    input.setAttribute('aria-valuenow', settings[key]);
    input.setAttribute('aria-valuetext', `초당 ${comma(settings[key])}토큰`);
    for (const control of input.parentElement.children) control.disabled = off;
    input.parentElement.parentElement.classList.toggle('off', off);
  }
  $('beasts').checked = settings.beasts;
  const hidden = settings.beasts && settings.dragon <= settings.phoenix;
  $('note').textContent = hidden ? '용의 기준이 불사조보다 낮아서 불사조는 나오지 않아요.' : '';
  dress();
  if (calm.matches) burn(3 * FPS);
}

// ─────────────────────────── 시작

show();
burn(3 * FPS); // 열리자마자 다 타오른 모습이 보이게
if (!calm.matches) setInterval(burn, 1000 / FPS, 1);
