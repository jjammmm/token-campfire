// '토큰 속도 기준' 창: 가장 큰 불, 용, 불사조가 나오는 속도를 숫자로 정한다.
// 정한 값은 저장소를 거쳐 화면 위의 모닥불(pet.js)에 바로 전해진다.
import { Campfire } from './art/fire.js';
import { Forest } from './art/forest.js';
import { paste } from './art/kit.js';
import { levelOf, perSec } from './burn.js';
import { FPS } from './hearth.js';
import { DEFAULTS, SPEEDS, SPEED_MAX, SPEED_MIN, Settings, nudge, readSpeed } from './settings.js';
import { languageOf, speaker } from './words.js';

const NAMES = { full: 'big', dragon: 'dragon', phoenix: 'phoenix' }; // 낱말의 이름
const BEASTS = ['dragon', 'phoenix'];
const TYPING = 700; // 적다가 이만큼 멈추면 그 값으로 정한다 (ms)

const $ = id => document.getElementById(id);
const comma = n => n.toLocaleString('ko-KR');
const settings = new Settings(localStorage);

// ─────────────────────────── 글: 고른 말로 채운다

const language = languageOf(settings.language, navigator.languages);
const say = speaker(language);
document.documentElement.lang = language;
$('scene').setAttribute('aria-label', say('stage'));
for (const place of document.querySelectorAll('[data-say]')) place.textContent = say(place.dataset.say);
window.addEventListener('storage', e => {
  if (settings.follow(e.key) === 'language') location.reload(); // 메뉴에서 말을 바꾸면 처음부터 다시 적는다
});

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
let wild = false; // 용과 불사조가 나와 있는지

function burn(frames) {
  const three = Object.values(fires);
  for (const fire of three) {
    for (let i = 0; i < frames; i++) fire.step(1 / FPS);
    fire.draw(frames / FPS);
  }
  paste(forest.paint(three), scene);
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

$('speeds').innerHTML = SPEEDS.map(key => {
  const name = say(NAMES[key]);
  return `
    <div>
      <label for="${key}">${name}</label>
      <div class="field">
        <button type="button" data-way="-1" aria-label="${say('slower', name)}">−</button>
        <input id="${key}" role="spinbutton" inputmode="numeric" autocomplete="off"
          aria-valuemin="${SPEED_MIN}" aria-valuemax="${SPEED_MAX}" />
        <button type="button" data-way="1" aria-label="${say('faster', name)}">+</button>
      </div>
      <small>${say('usual', comma(DEFAULTS[key]))}</small>
    </div>`;
}).join('');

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
    $('note').textContent = say('range', SPEED_MIN, comma(SPEED_MAX));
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
    input.setAttribute('aria-valuetext', say('rate', comma(settings[key])));
    for (const control of input.parentElement.children) control.disabled = off;
    input.parentElement.parentElement.classList.toggle('off', off);
  }
  $('beasts').checked = settings.beasts;
  const hidden = settings.beasts && settings.phoenix <= settings.dragon;
  $('note').textContent = hidden ? say('hidden') : '';
  dress();
  if (calm.matches) burn(3 * FPS);
}

// ─────────────────────────── 시작

show();
burn(3 * FPS); // 열리자마자 다 타오른 모습이 보이게
if (!calm.matches) setInterval(burn, 1000 / FPS, 1);
