// 모닥불 하나가 사는 규칙: 감시기의 신호를 받아 불의 세기, 변신, 꺼짐과 재, 던지는 장작, 말풍선의 말을 정한다.
// 화면 위의 모닥불(pet.js)과 브라우저 미리보기(preview/)가 함께 쓴다. 그림은 art/fire.js가 그린다.
import { Burner, Keeper, Spirit, left, levelOf, perSec } from './burn.js';

export const FPS = 24;
const REST_FRAMES = [1, 2, 6]; // 숯불일 때는 초당 12장, 꺼졌을 때는 4장으로 쉰다
const STILL = 1.5; // 움직임을 줄인 컴퓨터에서 한 장면을 보여 주는 시간 (초)
const SCENE = 13; // 장면 미리 보기의 길이 (초)
const HOVER = 900; // 마우스가 멈춘 뒤에도 말풍선을 남겨 두는 시간 (ms)
const isBeast = kind => kind === 'dragon' || kind === 'phoenix';

export class Hearth {
  /** calm()은 운영체제에서 '동작 줄이기'를 켰는지 */
  constructor(fire, settings, calm = () => false) {
    this.fire = fire;
    this.settings = settings;
    this.calm = calm;
    this.burner = new Burner();
    this.spirit = new Spirit();
    this.keeper = new Keeper(Date.now());
    this.found = new Map(); // 도구마다 기록 폴더가 있는지
    this.notice = ''; // 문제가 생겼을 때 글자로 알릴 말의 이름 (words.js)
    this.scene = null; // 미리 보는 장면 { kind, left }
    this.wood = 0; // 아직 장작으로 던지지 않은 토큰
    this.tossedAt = 0;
    this.nearUntil = 0; // 마우스가 올라와 있는 것으로 보는 때까지
    this.saidAt = -Infinity;
    this.last = performance.now();
    this.skipped = 0;
    this.stillAt = -Infinity;
    this.stillMood = '';
  }

  // ─────────────────────────── 신호 받기

  /** 감시기가 보낸 한 줄. 뜻은 watch.js 첫머리에 있다 */
  hear(line) {
    const { burner, keeper } = this;
    const [kind, a, b, c] = line.split('\t');
    if (kind === 'r') this.found.set(a, b === '1');
    else if (kind === 't') {
      burner.base = +a;
      this.notice = [...this.found.values()].some(Boolean) ? '' : 'empty';
    } else if (kind === 't+') burner.base = +a;
    else if (kind === 'n') keeper.recall(+a * 1000);
    else if (kind === 'g') this.begin(a, b);
    else if (kind === 'u') this.used(a, b, +c);
    else if (kind === 'w' || kind === 'i') burner.stop(a);
    else if (kind === 'l') keeper.limit(a, +b * 1000);
  }

  begin(id, ai) {
    // 한도를 다 쓴 AI에게 말을 걸어도 답은 오지 않으니, 재인 채로 둔다
    this.notice = '';
    if (this.keeper.spent(ai, Date.now())) return;
    this.keeper.work(Date.now());
    this.burner.start(id, performance.now());
  }

  used(id, ai, tokens) {
    this.notice = '';
    this.keeper.used(ai, Date.now());
    this.burner.used(id, tokens, performance.now());
    this.wood += tokens;
  }

  /** 마우스가 불 위에 있다 */
  hover() {
    this.nearUntil = performance.now() + HOVER;
  }

  /** 장면 미리 보기: big(가장 큰 불), dragon, phoenix, out(꺼진 불), ash(재) */
  show(kind) {
    if (isBeast(kind)) {
      this.fire.turn('fire');
      this.fire.become(kind);
    } else this.fire.release();
    this.scene = { kind, left: SCENE };
  }

  // ─────────────────────────── 매 프레임

  /** 초당 24번 부른다. 새 그림을 그렸으면 true */
  frame(now, shown = true) {
    if (++this.skipped < REST_FRAMES[this.fire.still]) return false;
    this.skipped = 0;
    const dt = Math.min(5, (now - this.last) / 1000);
    this.last = now;
    this.tick(dt, now);
    return shown && this.draw(dt, now);
  }

  tick(dt, now) {
    const { fire, burner, spirit, settings } = this;
    burner.tick(dt, now);
    fire.level = levelOf(this.scene?.kind === 'big' ? settings.full : burner.rate, settings.full);
    const was = fire.mood;
    this.live(dt);
    // 재나 꺼진 불일 때도 평균은 계속 내려가게 둔다. 멈춰 두면 한도가 풀리는 순간 용이 나온다
    const change = spirit.tick(dt, burner.rate, this.scene || fire.mood !== 'fire' ? null : settings.need);
    if (change && !this.scene) {
      if (change === 'leave') fire.release();
      else if (!this.calm()) fire.become(change);
    }
    this.tossWood(now);
    fire.talk = settings.pin || now < this.nearUntil;
    if (now - this.saidAt > 400 || fire.mood !== was) {
      this.saidAt = now;
      fire.say = this.words();
    }
  }

  live(dt) {
    // 지금 장작의 상태를 정한다: 타는 중, 꺼짐, 재
    const { fire, keeper, burner } = this;
    let mood = keeper.mood(Date.now(), burner.rate > 0);
    let { reborn } = keeper;
    keeper.reborn = false;
    if (this.scene) {
      const { kind } = this.scene;
      this.scene.left -= dt;
      if (this.scene.left > 0) mood = kind === 'out' || kind === 'ash' ? kind : 'fire';
      else {
        if (kind === 'ash') reborn = true;
        if (isBeast(kind)) fire.release();
        this.scene = null;
      }
    }
    fire.warmth = keeper.warmth(Date.now());
    fire.turn(mood, reborn);
  }

  tossWood(now) {
    // 실제 토큰 수가 올 때마다 그만큼 큰 장작을 던진다
    const { fire, wood } = this;
    if (wood < 30 || now - this.tossedAt < 1200 || fire.mood !== 'fire' || fire.fall !== null) return;
    if (!this.calm() && !fire.beast) fire.toss(wood < 300 ? 1 : wood < 1500 ? 2 : 3);
    this.wood = 0;
    this.tossedAt = now;
  }

  words() {
    const { fire, scene, keeper, burner, settings } = this;
    if (fire.mood === 'ash') return `⌛${left(scene ? 8040e3 : keeper.until - Date.now())}`;
    if (fire.mood === 'out') return 'zzz';
    return perSec(scene?.kind === 'big' ? settings.full : burner.rate);
  }

  draw(dt, now) {
    const { fire } = this;
    if (this.calm()) return this.drawStill(now);
    const n = Math.max(1, Math.min(6, Math.round(dt * FPS)));
    for (let i = 0; i < n; i++) fire.step(Math.min(0.25, dt) / n);
    fire.draw(dt);
    return true;
  }

  /** 움직임을 줄인 컴퓨터에서는 1.5초마다 한 장면씩 넘긴다. 말풍선은 그때를 기다리지 않고 바로 뜨고 사라진다 */
  drawStill(now) {
    const { fire } = this;
    const next = now - this.stillAt >= STILL * 1000 || fire.mood !== this.stillMood;
    if (!next && fire.pop === Number(fire.talk)) return false;
    if (next) {
      this.stillAt = now;
      this.stillMood = fire.mood;
      for (let i = 0; i < STILL * FPS; i++) fire.step(1 / FPS);
      fire.sparks = [];
    }
    fire.pop = Number(fire.talk);
    fire.draw(STILL);
    return true;
  }
}
