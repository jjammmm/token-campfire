// 화면 위에 뜨는 모닥불 창: 매 프레임 그리기, 잡아서 옮기기, 창 자리 잡기, 메뉴, 감시기 잇기
import { Campfire } from './art/fire.js';
import { FOOT, clamp } from './art/kit.js';
import { mini } from './art/mini.js';
import { left, levelOf, perSec, short } from './burn.js';
import { FPS, Hearth } from './hearth.js';
import { menuOf, pack, press } from './menu.js';
import { Settings } from './settings.js';

const { mac } = window; // preload.cjs가 놓은 다리
const canvas = document.getElementById('fire');
const notice = document.getElementById('notice');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const settings = new Settings(localStorage);
const fire = new Campfire(canvas);
const hearth = new Hearth(fire, settings, () => calm.matches);
let shown = true;
let login = null; // 로그인할 때 자동으로 켜는지. 고를 수 없으면 null
window.hearth = hearth; // 시험과 개발자 도구에서 들여다보는 손잡이

function frame() {
  hearth.frame(performance.now(), shown);
  if (notice.textContent === hearth.notice) return;
  notice.textContent = hearth.notice;
  notice.hidden = !hearth.notice;
}

// ─────────────────────────── 설정: 메뉴에서 고르거나, 다른 창에서 바뀐 것을 따른다

const footOf = () => (settings.low ? FOOT * settings.dot : 0); // 모닥불 밑에 말풍선이 차지하는 높이

function dress() {
  if (fire.low !== settings.low) fire.place(settings.low);
  canvas.style.width = `${canvas.width * settings.dot}px`;
  canvas.style.height = `${canvas.height * settings.dot}px`;
}

function change(key, value) {
  const foot = footOf();
  settings.change(key, value);
  dress();
  if (key === 'dot' || key === 'low') {
    document.body.classList.toggle('hang', key === 'low');
    fit(foot);
  }
  tray(true);
}

window.addEventListener('storage', e => {
  if (settings.follow(e.key)) tray(true);
});

// ─────────────────────────── 창 자리: 모닥불 바닥이 제자리에 있게 놓는다

let lift = 0; // 아래에 둔 말풍선이 보이도록 모닥불을 올려 둔 높이
const contains = ({ x, width }, mid) => mid >= x && mid < x + width;
const sizeOf = () => ({ width: canvas.width * settings.dot, height: canvas.height * settings.dot });

/** 가로 가운데 mid, 모닥불 바닥 bottom에 창을 놓는다. 말풍선이 화면 밖이나 독 밑으로 내려가면 그만큼 올린다 */
async function put(mid, bottom, displays) {
  const size = sizeOf();
  const want = bottom + footOf() - size.height;
  const display = displays.find(
    ({ bounds: b }) => contains(b, mid) && bottom > b.y && bottom <= b.y + b.height + 40,
  );
  const area = settings.low && display?.workArea;
  const y = area ? Math.min(want, area.y + area.height - size.height) : want;
  lift = want - y;
  await mac.call('setBounds', { x: Math.round(mid - size.width / 2), y, ...size });
}

/** 크기나 말풍선 위치가 바뀌었을 때. foot은 바뀌기 전에 말풍선이 밑에서 차지하던 높이 */
async function fit(foot) {
  const b = await mac.call('bounds');
  await put(b.x + b.width / 2, b.y + b.height - foot + lift, await mac.call('displays'));
}

/** 기억한 자리에 놓는다. 그 화면이 없으면 오른쪽 아래에 두고, 자리는 잊지 않는다 */
async function settle() {
  const spot = settings.recall('spot'); // { x 왼쪽, y 모닥불 바닥, w 너비 }
  const displays = await mac.call('displays');
  const mid = spot && spot.x + spot.w / 2;
  const seen =
    spot &&
    displays.some(({ bounds: b }) => contains(b, mid) && spot.y > b.y + 60 && spot.y <= b.y + b.height + 40);
  if (seen) return put(mid, spot.y, displays);
  lift = 0;
  return mac.call('corner', sizeOf());
}

// ─────────────────────────── 잡아서 옮기기: 끌면 옮겨지고, 불꽃이 반대쪽으로 눕는다

let grab = null; // { x, y 누른 자리, last 바로 전 가로 자리, far 움직인 거리, from 창이 있던 자리 }

canvas.addEventListener('pointerdown', async e => {
  if (e.button) return;
  canvas.setPointerCapture(e.pointerId);
  document.body.classList.add('hold');
  const held = { x: e.screenX, y: e.screenY, last: e.screenX, far: 0, from: null };
  grab = held;
  held.from = await mac.call('bounds');
});

canvas.addEventListener('pointermove', e => {
  if (!grab) {
    if (Math.abs(e.movementX) > 3) fire.wind = clamp(e.movementX / 26, -1, 1);
    return;
  }
  grab.far = Math.max(grab.far, Math.hypot(e.screenX - grab.x, e.screenY - grab.y));
  fire.wind = clamp((grab.last - e.screenX) / 16, -1.2, 1.2);
  grab.last = e.screenX;
  drag(grab, e);
});

async function drag(held, e) {
  // 창을 옮기는 동안 온 움직임은 건너뛴다
  if (!held.from || held.busy) return;
  held.busy = true;
  await mac.call('setBounds', { x: held.from.x + e.screenX - held.x, y: held.from.y + e.screenY - held.y });
  held.busy = false;
}

async function drop() {
  if (!grab) return;
  const poke = grab.far < 4;
  grab = null;
  document.body.classList.remove('hold');
  if (poke) return fire.burst(7);
  lift = 0;
  const b = await mac.call('bounds');
  return settings.keep('spot', { x: b.x, y: b.y + b.height - footOf(), w: b.width });
}
canvas.addEventListener('pointerup', drop);
canvas.addEventListener('pointercancel', drop);

// 불이 없는 투명한 곳은 클릭이 뒤로 지나가고, 불 위에 올리면 숫자가 뜬다
let over = null;
function touch(on) {
  if (on) hearth.hover();
  if (grab || on === over) return;
  over = on;
  mac.call('ignore', !on);
}
window.addEventListener('mousemove', e => {
  const box = canvas.getBoundingClientRect();
  const x = Math.floor(((e.clientX - box.left) / box.width) * canvas.width);
  const y = Math.floor(((e.clientY - box.top) / box.height) * canvas.height);
  touch(e.target === canvas && fire.hit(x, y));
});
document.addEventListener('mouseleave', () => touch(false));

// ─────────────────────────── 메뉴와 메뉴 막대

const items = () =>
  menuOf(
    { settings, today: hearth.burner.today, shown, login },
    {
      change,
      scene: kind => hearth.show(kind),
      speeds: () => mac.call('speeds'),
      quit: () => mac.call('quit'),
      async login(on) {
        login = await mac.call('login', on);
        tray(true);
      },
      async toggle() {
        shown = !shown;
        await mac.call(shown ? 'show' : 'hide');
        tray(true);
      },
    },
  );

window.addEventListener('contextmenu', async e => {
  e.preventDefault();
  login = await mac.call('login'); // 시스템 설정에서도 바꿀 수 있으니, 메뉴를 열 때마다 다시 묻는다
  mac.call('popup', pack(items()));
});

const tiny = Object.assign(document.createElement('canvas'), { width: 18, height: 18 });
const icon = Object.assign(document.createElement('canvas'), { width: 36, height: 36 });
let trayWas = '';

/** 메뉴 막대: 작은 불꽃과 속도(끌 수 있다). 재만 남았을 때는 풀릴 때까지 남은 시간 */
function tray(force) {
  const { burner, keeper } = hearth;
  let title = '';
  if (settings.bar && burner.rate) title = perSec(burner.rate);
  else if (settings.bar && fire.mood === 'ash' && keeper.until) title = left(keeper.until - Date.now());
  const key = fire.mood + title;
  if (!force && !burner.rate && trayWas === key) return;
  trayWas = key;
  mini(tiny.getContext('2d'), levelOf(burner.rate, settings.full), fire.t, fire.mood);
  const g = icon.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, 36, 36);
  g.drawImage(tiny, 0, 0, 36, 36);
  mac.call('tray', {
    icon: icon.toDataURL('image/png'),
    title,
    toolTip: `토큰 불멍: 오늘 ${short(burner.today)} 토큰`,
    menu: pack(items()),
  });
}

async function check() {
  // 숨긴 채로 앱을 다시 열면 main.js가 창을 보인다
  const now = await mac.call('visible');
  const changed = now !== shown;
  shown = now;
  tray(changed);
}

// ─────────────────────────── 감시기: 한 줄씩 받아 불에 전한다. 멈추면 조금씩 더 기다렸다가 다시 켠다

let rest = ''; // 아직 줄이 끝나지 않은 글자
let tries = 0;
let waiting = false;

function listen() {
  waiting = false;
  rest = '';
  mac.call('watch');
}

mac.on('watch', (kind, text) => {
  if (kind !== 'data') return retry(kind, text);
  const lines = (rest + text).split('\n');
  rest = lines.pop();
  if (lines.some(line => line.startsWith('t\t'))) tries = 0;
  return lines.forEach(line => hearth.hear(line));
});

function retry(kind, why) {
  if (waiting) return;
  waiting = true;
  hearth.burner.clear();
  if (++tries <= 5) setTimeout(listen, 3000 * tries);
  else {
    hearth.notice = '기록을 읽지 못했어요';
    console.error(kind, why);
  }
}

// ─────────────────────────── 시작

mac.on('menu', press);
mac.on('displays', () => {
  if (!grab) settle();
});
dress();
await settle();
await mac.call('ignore', true);
await mac.call('show');
setInterval(frame, 1000 / FPS);
login = await mac.call('login');
tray(true);
setInterval(check, 1000);
listen();
