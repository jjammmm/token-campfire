// 모닥불 하나: 장작, 숯, 불꽃, 연기, 재, 불티, 말풍선을 굵은 점과 어두운 외곽선, 납작한 색으로 그린다.
// 불꽃의 움직임은 flow.js, 불꽃의 모양은 flame.js, 장작의 모양은 wood.js, 불사조와 용은 beast.js에 있다.
import { Beast } from './beast.js';
import { bubble } from './bubble.js';
import { flame } from './flame.js';
import { CX, Flow, GY, gx, gy, overOf, sx, sy } from './flow.js';
import { FLOOR, FOOT, GH, GN, GW, MX, OUTLINE, clamp, ease, hash, ink, inks, mix, noise } from './kit.js';
import { EDGE, FACE, LICKS, LOGS, SITES, STICKS } from './wood.js';

const OUT = ink(OUTLINE);
const FLAME = [0, ...inks('#e5342b', '#ff8a1f', '#ffd440')];
const EMBER = inks('#3a1a18', '#8a1f1c', '#d63a22', '#ff8a1f', '#ffd440');
const BARK = inks('#4d2b21', '#77462c', '#a4683b', '#c98b52');
const LIT = inks('#66301f', '#9a4f27', '#d07a33', '#f7ad54'); // 불빛을 받은 나무껍질
const CUT = inks('#b0713f', '#f3c988', '#d99c5e'); // 잘린 면
const CHAR = inks('#3c211d', '#532f28', '#6b4236'); // 숯이 된 장작
const ASH = inks('#70635f', '#978b85', '#c0b5ac', '#e6ded4');
const SHADOW = 0x2e000000; // 땅에 지는 그림자
const MOST = 1.65; // 장작이 떨어져 확 일 때도 불의 세기는 이만큼까지

export class Campfire {
  constructor(canvas, seed = 7) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.place(false);
    this.seed = seed;
    const dots = () => new Uint8Array(GN);
    this.flow = new Flow();
    this.back = { raw: dots(), look: dots() }; // 장작 뒤 불꽃과 앞 불꽃의 점
    this.front = { raw: dots(), look: dots() };
    this.lit = dots(); // 눈에 보이는 불꽃. 1은 불꽃, 2는 둘레의 외곽선
    this.size = 0; // 그 넓이

    this.t = this.rand() * 50;
    this.level = 0; // 바라는 불의 세기 (levelOf)
    this.L = 0; // 지금 불의 세기
    this.kick = 0; // 장작이 떨어져 확 이는 정도
    this.wind = 0; // 부는 바람과 불꽃이 누운 정도
    this.lean = 0;
    this.leanV = 0;

    this.mood = 'fire'; // fire 타는 중(토큰이 없으면 숯불), out 꺼짐, ash 재만 남음
    this.warmth = 1; // 숯불의 밝기 (오래 쉬면 어두워진다)
    this.glow = 1; // 지금 숯의 밝기
    this.char = 1; // 장작이 탄 정도
    this.ash = 0; // 재가 된 정도
    this.mound = 0; // 잿더미의 높이
    this.fall = null; // 새 장작이 떨어지기 시작한 뒤 지난 시간
    this.fume = 1; // 연기
    this.breath = 0.5; // 숯불의 숨
    this.lick = 4; // 잔불이 다음에 날름거릴 때까지
    this.beast = null; // 나와 있는 불사조나 용
    this.heir = null; // 그다음에 나올 것

    this.sparks = [];
    this.sticks = [];
    this.due = 0; // 다음 불티까지 쌓인 양

    this.say = ''; // 말풍선에 적을 말
    this.talk = false; // 말풍선을 보일지
    this.pop = 0; // 말풍선이 펼쳐진 정도
    this.peak = this.tip = this.tipY = FLOOR - 24; // 말풍선 꼬리가 따라가는 높이
  }

  /** 말풍선을 모닥불 위(그림 안)에 둘지, 아래(그림 밑에 더한 줄)에 둘지 정한다 */
  place(low) {
    const h = GH + (low ? FOOT : 0);
    const again = !!this.px;
    this.low = !!low;
    this.canvas.width = GW;
    this.canvas.height = h;
    this.img = this.g.createImageData(GW, h);
    this.all = new Uint32Array(this.img.data.buffer); // 더한 줄까지
    this.px = this.all.subarray(0, GN); // 모닥불 그림만
    if (again) this.draw(0); // 옮기는 순간에도 그림이 비지 않게 바로 다시 그린다
  }

  /** 씨앗이 같으면 늘 같은 차례로 나오는 0~1 난수 */
  rand() {
    let t = (this.seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** 눈에 보이는 불꽃 넓이 (외곽선까지) */
  area() {
    return this.size;
  }

  /** 캔버스의 (x, y)가 그림 위인지 */
  hit(x, y) {
    for (let j = Math.max(0, y - 1); j <= Math.min(this.canvas.height - 1, y + 1); j++) {
      for (let i = Math.max(0, x - 1); i <= Math.min(GW - 1, x + 1); i++) {
        if (this.all[j * GW + i] >>> 24 > 200) return true;
      }
    }
    return false;
  }

  /** 화면을 얼마나 자주 그릴지: 0 활발, 1 천천히, 2 멈춤 */
  get still() {
    const moving = this.flow.hot || this.L > 0.003 || this.beast || this.fall !== null;
    const talking = this.pop > 0 && this.pop < 1;
    if (moving || talking || this.sparks.length || this.sticks.length) return 0;
    return this.glow > 0.02 || this.fume || (this.mood === 'ash' && this.ash < 1) ? 1 : 2;
  }

  // ─────────────────────────── 상태 바꾸기

  /** 타는 중, 꺼짐, 재. 한도가 풀리면(reborn) 재에서 불사조가 난다 */
  turn(mood, reborn) {
    const was = this.mood;
    if (mood === was) return;
    this.mood = mood;
    this.release();
    if (was === 'ash' && reborn) {
      this.beast = null;
      this.become('phoenix');
      this.reborn = true;
    } else if (was === 'ash') this.stack();
    else if (mood === 'fire') this.burst(9, CX, GY - 6, 12);
    if (mood !== 'fire') this.fume = 2.2;
  }

  /** 새 장작 다섯 개가 차례로 떨어져 쌓인다 */
  stack() {
    this.fall = 0;
    this.ash = 0;
    this.char = 0;
    this.reborn = false;
  }

  /** 불사조나 용이 된다. 이미 나와 있으면 녹아서 불꽃으로 돌아간 다음에 바뀐다 */
  become(kind) {
    if (this.beast) {
      this.beast.leave();
      this.heir = kind;
      return;
    }
    this.heir = null;
    this.beast = new Beast(kind);
    this.kick = 1.4;
    this.burst(30, CX, GY - 30, 40);
  }

  /** 다시 불꽃으로 돌아간다 */
  release() {
    this.heir = null;
    this.beast?.leave();
  }

  /** 장작 하나를 던져 넣는다. 크기는 1~3 */
  toss(size) {
    const side = this.rand() < 0.5 ? -1 : 1;
    this.sticks.push({
      x: CX + side * (38 + this.rand() * 14),
      y: GY - 92 + this.rand() * 10,
      vx: -side * (34 + this.rand() * 10),
      vy: -30,
      a: this.rand() * 3,
      va: side * 5,
      size,
    });
  }

  /** 불티가 튄다 */
  burst(n, x = CX, y = GY - 14, wide = 16) {
    for (let i = 0; i < n; i++) {
      this.sparks.push({
        x: x + (this.rand() - 0.5) * wide,
        y: y - this.rand() * 8,
        vx: (this.rand() - 0.5) * 60,
        vy: -30 - this.rand() * 60,
        life: 0.8 + this.rand() * 1.6,
        age: 0,
        w: this.rand() * 9,
      });
    }
  }

  /** 재가 날린다 */
  dust(n, x, y) {
    for (let i = 0; i < n; i++) {
      this.sparks.push({
        x: x + (this.rand() - 0.5) * 12,
        y: y - this.rand() * 4,
        vx: (this.rand() - 0.5) * 22,
        vy: -8 - this.rand() * 16,
        life: 0.9 + this.rand() * 1.5,
        age: 0,
        w: this.rand() * 9,
        ash: 1,
      });
    }
  }

  // ─────────────────────────── 움직이기

  step(dt) {
    this.t += dt;
    const beast = this.beast; // 이 장면 안에서 바뀌어도, 시작할 때 있던 것을 따른다
    this.kick *= Math.exp(-dt / 0.9);
    const calm = beast ? ease(beast.age / 1.6) * (1 - beast.gone) : 0; // 불사조와 용이 나와 있으면 불꽃은 잦아든다
    const rest = beast?.kind === 'dragon' ? 0.72 : 0.5;
    this.L = this.mood === 'fire' ? Math.min(MOST, mix(this.level + this.kick * 0.1, rest, calm)) : 0;
    this.leanV += (-(this.lean - this.wind) * 42 - this.leanV * 5) * dt;
    this.lean = clamp(this.lean + this.leanV * dt, -1.3, 1.3);
    this.wind *= Math.exp(-dt / 0.25);
    this.smolder(dt);
    this.crumble(dt, beast);
    this.pile(dt);
    if (this.mood === 'fire') this.char += (((1 - this.char) * dt) / 16) * (0.25 + this.L);
    this.flicker(dt);
    if (beast) {
      beast.step(dt, this);
      if (beast.done) {
        this.beast = null;
        if (this.heir) this.become(this.heir);
      }
    }
    if (this.flow.hot || this.L > 0.003 || beast) {
      this.feed();
      this.flow.step(dt, this.t, Math.max(this.L, this.beast ? 0.3 : 0), this.lean);
    } else this.flow.rest();
    this.motes(dt);
    this.pop = clamp(this.pop + (this.talk && this.say ? dt : -dt) * 7);
  }

  smolder(dt) {
    // 숯불의 숨: 들이쉬고 내쉬는 길이와 깊이가 조금씩 달라 되풀이로 보이지 않는다
    const { t, mood } = this;
    this.breath =
      0.5 + 0.5 * Math.sin(t * 0.95 + noise(t * 0.06, 31) * 7) * (0.6 + 0.5 * noise(t * 0.09, 33));
    let warm = 0;
    if (mood === 'fire') warm = Math.max(this.warmth, Math.min(1, this.L * 6));
    else if (mood === 'ash' && this.ash < 0.9) warm = 0.9;
    this.glow += (warm - this.glow) * (1 - Math.exp(-dt / (warm > this.glow ? 0.9 : 3.2)));
    if (this.glow < 0.02 && !warm) this.glow = 0;
    const fume = mood === 'fire' ? clamp(1 - this.L * 9) : 0;
    this.fume += (fume - this.fume) * (1 - Math.exp(-dt / (mood === 'fire' ? 1.5 : 7)));
    if (this.fume < 0.03) this.fume = 0;
  }

  crumble(dt, beast) {
    // 장작이 재가 되어 무너지고, 한도가 풀리면 불사조가 날아오른 뒤 새 장작이 쌓인다
    if (this.mood === 'ash') {
      this.ash = Math.min(1, this.ash + dt / 6.5);
      this.mound = ease(this.ash * 1.15 - 0.15);
      if (this.ash > 0.3 && this.ash < 0.85 && this.rand() < dt * 20) {
        this.dust(1, CX + (this.rand() - 0.5) * 50, GY - 24 * this.rand());
      }
    } else if (this.reborn) {
      if (beast && beast.age > 8) beast.leave();
      if (!beast || beast.gone > 0.25) this.stack();
    } else if (this.mound) this.mound = Math.max(0, this.mound - dt / 7);
  }

  pile(dt) {
    // 떨어지는 새 장작이 땅에 닿을 때마다 먼지가 인다
    if (this.fall === null) return;
    const was = this.fall;
    this.fall += dt;
    LOGS.forEach((log, i) => {
      const at = i * 0.24 + 0.42;
      if (was < at && this.fall >= at) {
        this.dust(7, sx(log.ax), sy(log.ay));
        this.burst(3);
      }
    });
    if (this.fall > 2) this.fall = null;
  }

  flicker(dt) {
    // 숯불일 때 가끔 날름거리는 잔불
    if (this.L >= 0.004 || this.mood !== 'fire' || this.glow <= 0.45 || this.fall !== null) return;
    this.lick -= dt;
    if (this.lick >= 1.3) return;
    this.spot ??= LICKS[(this.rand() * LICKS.length) | 0];
    this.flow.puff(this.spot.x, this.spot.y, 1.8, 0.34 + 0.62 * Math.sin(Math.PI * clamp(this.lick / 1.3)));
    if (this.lick < 0) {
      this.lick = 6 + this.rand() * 12;
      this.spot = null;
    }
  }

  feed() {
    // 열원: 숯 가운데에서 시작해 통나무를 따라 천천히 옮겨 다닌다
    const L = this.L * this.glow;
    const t = this.t;
    if (L < 0.004) return;
    this.flow.include(CX - 46, GY - 52, CX + 46, GY + 8);
    const reach = 0.12 + 0.95 * Math.pow(L, 0.62);
    const top = 0.66 + 0.5 * Math.min(1, L * 1.4) + 0.4 * overOf(L);
    const bare = this.ash > 0.3 || this.fall !== null; // 장작이 없으면 숯 바닥에서만 탄다
    for (const s of SITES) {
      if (bare && !s.bed) continue;
      const near = clamp((s.e - 1 + reach) * 4);
      if (!near) continue;
      const shy = s.bed ? 0.4 : s.front ? 0.6 : 0.52;
      const a = near * ease((noise(s.id * 0.24, t * 0.62 + s.front * 9) - shy + L * 0.16) * 4.5 + 0.3);
      if (a < 0.12) continue;
      const heat =
        top *
        s.w *
        (0.45 + 0.55 * a) *
        (0.58 + 0.45 * Math.min(1, s.e + 0.15)) *
        (0.8 + 0.4 * noise(t * 2.6, s.id * 0.3));
      const r = s.bed ? 1.5 + 1.8 * a * Math.min(1, 0.3 + L) : 1 + 0.9 * a;
      this.flow.warm(s.x, s.y, r, heat, s.front);
    }
  }

  motes(dt) {
    // 불티는 불꽃이 만드는 바람을 타고, 던진 장작은 떨어지면 불길을 일으킨다
    const t = this.t;
    const L = this.L * this.glow;
    for (this.due += dt * (0.16 * this.glow * (this.ash < 0.5) + L * L * 15); this.due > 1; this.due--) {
      const wide = 14 + L * 26;
      this.sparks.push({
        x: CX + (this.rand() - 0.5) * wide,
        y: GY - 8 - this.rand() * (6 + L * 26),
        vx: (this.rand() - 0.5) * 16,
        vy: -14 - this.rand() * 22,
        life: 1 + this.rand() * 1.9,
        age: 0,
        w: this.rand() * 9,
      });
    }
    for (const s of this.sparks) {
      const [u, v] = this.flow.windAt(s.x, s.y);
      const k = Math.min(1, dt * 3.2);
      s.age += dt;
      s.vx += (u - s.vx) * k + (Math.sin(t * 3.1 + s.w * 4) * 46 + this.lean * 60) * dt;
      s.vy += (Math.min(-13, v * 0.9) - s.vy) * k;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    for (const s of this.sticks) {
      s.x += s.vx * dt;
      s.vy += 190 * dt;
      s.y += s.vy * dt;
      s.a += s.va * dt;
      if (s.y <= GY - 24) continue;
      s.in = true;
      this.kick = Math.min(1.4, this.kick + 0.45 + s.size * 0.25);
      this.flow.puff(s.x, GY - 22, 4 + s.size * 1.6, 1.1);
      this.burst(6 + s.size * 6, s.x, GY - 22);
    }
    this.sparks = this.sparks.filter(s => s.age < s.life && s.y > 0);
    this.sticks = this.sticks.filter(s => !s.in);
  }

  // ─────────────────────────── 그리기: 뒤에서 앞으로

  draw(dt = 1 / 24) {
    const { px, lit, beast, flow } = this;
    const wood = this.ash < 1;
    this.all.fill(0);
    lit.fill(0);
    this.ground();
    if (wood) this.logs(0);
    const over = overOf(this.L);
    const back = flame({ T: flow.back, box: flow.box, over }, this.back);
    const front = flame({ T: flow.front, box: flow.box, over }, this.front);
    if (beast) {
      beast.paint(this.t);
      beast.show(px, beast.back);
    }
    for (let i = 0; i < GN; i++) {
      if (!back[i]) continue;
      px[i] = FLAME[back[i]];
      lit[i] = 1;
    }
    if (beast) beast.show(px, beast.front, lit);
    if (this.ash < 0.9) this.coals();
    if (this.mound) this.heap();
    if (wood) this.logs(1);
    this.cover(front, back);
    this.outline();
    this.smoke();
    this.flyers();
    this.speak(dt);
    this.g.putImageData(this.img, 0, 0);
  }

  cover(front, back) {
    // 앞 불꽃을 덮는다. 뒤 불꽃과 겹치면 더 뜨거운 쪽을 쓴다
    const { px, lit } = this;
    const beast = this.beast?.front;
    for (let i = 0; i < GN; i++) {
      if (!front[i] || beast?.[i]) continue;
      px[i] = FLAME[lit[i] ? Math.max(front[i], back[i]) : front[i]];
      lit[i] = 1;
    }
    // 불꽃 사이에 낀 한 칸짜리 장작 조각은 메운다
    for (let i = GW + 1; i < GN - GW - 1; i++) {
      if (lit[i] || px[i] >>> 24 !== 255 || beast?.[i]) continue;
      const side = lit[i - 1] === 1 && lit[i + 1] === 1 ? 1 : lit[i - GW] === 1 && lit[i + GW] === 1 ? GW : 0;
      if (!side) continue;
      px[i] = px[i - side];
      lit[i] = 1;
    }
  }

  outline() {
    // 불꽃 둘레에 외곽선을 두르고 넓이를 센다
    const { px, lit } = this;
    let n = 0;
    for (let i = GW + 1; i < GN - GW - 1; i++) {
      if (lit[i]) n++;
      else if (px[i] >>> 24 < 255) {
        if (lit[i - 1] !== 1 && lit[i + 1] !== 1 && lit[i - GW] !== 1 && lit[i + GW] !== 1) continue;
        px[i] = OUT;
        lit[i] = 2;
        n++;
      }
    }
    this.size = n;
  }

  ground() {
    const rows = [
      [FLOOR + 1, 15],
      [FLOOR + 2, 12],
    ];
    for (const [y, r] of rows) {
      for (let x = Math.round(MX - r); x < MX + r; x++) this.px[y * GW + x] = SHADOW;
    }
  }

  logs(front) {
    // 장작은 가운데부터 숯이 되고, 숯은 결을 따라 뭉치로 달아오른다
    const { px, L, ash } = this;
    const calm = clamp(1 - L * 2.4);
    const reach =
      clamp(this.char * 0.42 + L * 0.22 * Math.min(1, this.char * 5), 0, 0.62) -
      (this.char < 0.1 ? 0.3 - this.char * 3 : 0) +
      ash * 2;
    const warm = this.glow * (0.38 + 0.1 * clamp(L * 1.4) + this.breath * (0.1 + 0.24 * calm)); // 불꽃이 없을수록 숨이 깊다
    const bright = clamp(L * 1.5 + 0.1) * this.glow;
    for (const log of LOGS) {
      if (log.front !== front) continue;
      const drop = this.dropOf(log);
      if (drop === null) continue;
      for (const d of log.dots) {
        const y = d.y + drop;
        if (y < 0 || (y > FLOOR + 1 && drop > 0)) continue;
        const i = y * GW + d.x;
        px[i] = d.tone === EDGE ? OUT : this.woodAt(d, log.seed, { reach, warm, bright });
        this.lit[i] = 0; // 장작에 가린 불꽃은 넓이에서 뺀다
      }
    }
  }

  woodAt(d, seed, { reach, warm, bright }) {
    // 장작의 점 하나: 재, 숯, 잘린 면, 나무껍질
    const shade = d.n > 0.3 ? 2 : d.n > -0.4 ? 1 : 0;
    if (this.ash > 0.42 + d.rough * 0.5) return ASH[shade];
    const burnt = d.near + d.rough - 1 + reach;
    if (burnt > 0) {
      const ember = 0.5 * noise(d.x * 0.4 + seed, d.y * 0.4 - this.t * 0.16);
      const heat = d.vein * 0.7 + ember + warm - 1.06 + Math.min(0.16, burnt * 0.4);
      return heat > 0.27 ? EMBER[3] : heat > 0.1 ? EMBER[2] : CHAR[shade];
    }
    if (d.tone >= FACE) return CUT[d.tone - FACE];
    return (bright * clamp(d.near * 1.4 + 0.3) > 0.22 ? LIT : BARK)[d.tone];
  }

  dropOf(log) {
    // 장작이 제자리에서 얼마나 내려와 있는지. 아직 떨어지지 않은 새 장작은 null
    if (this.ash) return Math.round(ease((this.ash - 0.3 - log.id * 0.05) / 0.42) * 19); // 재가 되어 무너진다
    if (this.fall === null) return 0;
    const k = (this.fall - log.id * 0.24) / 0.42;
    if (k < 0) return null;
    if (k < 1) return Math.round(-56 * (1 - k * k));
    return k < 1.4 ? -Math.round(1.4 * Math.sin(((k - 1) / 0.4) * Math.PI)) : 0;
  }

  coals() {
    // 숯더미. 장작 사이로 들여다보이는 속도 여기서 채운다
    const { px, t } = this;
    const calm = clamp(1 - this.L * 2.4);
    const heat = this.glow * (0.52 + 0.3 * clamp(this.L * 1.4) + (0.1 + 0.24 * calm) * this.breath);
    const inside = this.fall === null && this.ash < 0.3;
    for (let y = FLOOR - 12; y <= FLOOR; y++) {
      for (let x = 18; x <= 40; x++) {
        const i = y * GW + x;
        const far = Math.abs(x + 0.5 - MX);
        const e = Math.hypot((x + 0.5 - MX) / 10.5, (y - FLOOR + 2.4) / 3);
        if (e > 1) {
          if (!inside || px[i] || y >= FLOOR - 2 || far >= (y - FLOOR + 15) * 0.7) continue;
          px[i] = heat > 0.5 && y > FLOOR - 8 ? EMBER[1] : EMBER[0];
          continue;
        }
        const h = heat + (noise(x * 0.34 + t * 0.12, y * 0.6 - t * 0.1) - 0.5) * 1.1 - e * 0.42 + 0.16;
        this.lit[i] = 0;
        px[i] = EMBER[h > 0.78 ? 4 : h > 0.54 ? 3 : h > 0.32 ? 2 : h > 0.14 ? 1 : 0];
      }
    }
  }

  heap() {
    // 잿더미. 안에서 숯이 가끔 비친다
    const { px, t, mound } = this;
    const top = Array.from({ length: GW }, (_, x) => {
      const e = Math.abs(x + 0.5 - MX) / 14.5;
      if (e >= 1) return 99;
      const high = 6.4 * Math.pow(1 - Math.pow(e, 1.9), 0.8) + (noise(x * 0.4, 3) - 0.5) * 1.6;
      return Math.round(FLOOR + 1 - high * mound);
    });
    for (let x = 1; x < GW - 1; x++) {
      for (let y = FLOOR - 20; y <= FLOOR + 2; y++) {
        const i = y * GW + x;
        if (y < top[x] || y > FLOOR + 1) {
          const beside = y <= FLOOR + 1 && (y + 1 >= top[x] || y >= top[x - 1] || y >= top[x + 1]);
          if (beside || (y === FLOOR + 2 && top[x] <= FLOOR + 1)) px[i] = OUT;
          continue;
        }
        this.lit[i] = 0;
        px[i] = this.ashAt(x, y, y - top[x], t);
      }
    }
  }

  ashAt(x, y, depth, t) {
    const ember = noise(x * 0.5 + t * 0.07, y * 0.6 + 50) * 1.2 + 0.1 * this.breath;
    const heat = depth > 0 ? this.glow * ember : 0;
    if (heat > 0.86) return EMBER[heat > 0.98 ? 3 : 2];
    if (depth < 1) return ASH[3];
    if (y > FLOOR) return ASH[0];
    const n = hash(x >> 1, y * 3);
    return n > 0.86 ? CHAR[1] : n > 0.55 ? ASH[1] : ASH[2];
  }

  smoke() {
    // 불이 없을 때 피어오르는 연기 뭉치. 두 단계로만 옅어진다
    const { px, t } = this;
    const k = this.fume * (this.mood === 'fire' ? this.glow : 1);
    if (k < 0.05) return;
    const from = FLOOR - (this.mood === 'ash' ? mix(22, 10, this.ash) : 24);
    for (let n = 0; n < 4; n++) {
      const p = (t * 0.15 + n / 4) % 1;
      const thick = clamp(k, 0, 1.5) * (1 - p) * clamp(p * 9);
      const alpha = thick > 0.5 ? 120 : thick > 0.16 ? 64 : 0;
      if (!alpha) continue;
      const y = from - p * 24;
      const x = MX - 3 + (noise(p * 3 - t * 0.2, 5 + n) - 0.5) * (4 + p * 18);
      const r = 1 + p * 1.5;
      for (let j = Math.floor(y - r); j <= y + r; j++) {
        for (let i = Math.floor(x - r); i <= x + r; i++) {
          if (j < 0 || i < 0 || i >= GW || Math.hypot(i + 0.5 - x, j + 0.5 - y) > r) continue;
          if (!px[j * GW + i]) px[j * GW + i] = ((alpha << 24) | 0x9c9296) >>> 0;
        }
      }
    }
  }

  flyers() {
    // 날아오는 장작과 불티
    const { px } = this;
    for (const s of this.sticks) {
      const X = Math.round(gx(s.x));
      const Y = Math.round(gy(s.y));
      const turn = ((Math.round(s.a / (Math.PI / 8)) % 16) + 16) % 16;
      for (const [i, j, c] of STICKS[s.size - 1][turn]) {
        const x = X + i;
        const y = Y + j;
        if (x < 0 || y < 0 || x >= GW || y >= GH) continue;
        px[y * GW + x] = c === EDGE ? OUT : c >= FACE ? CUT[c - FACE] : LIT[c];
      }
    }
    for (const s of this.sparks) {
      const x = gx(s.x) | 0;
      const y = gy(s.y) | 0;
      if (x < 1 || y < 1 || x >= GW - 1 || y >= GH - 1) continue;
      const k = y * GW + x;
      const age = s.age / s.life;
      if (this.lit[k] === 1) continue;
      px[k] = s.ash ? ASH[age < 0.5 ? 2 : 1] : FLAME[age < 0.35 ? 3 : age < 0.68 ? 2 : 1];
    }
  }

  speak(dt) {
    // 말풍선은 불꽃 끝을 천천히 따라다닌다
    const want = Math.max(13, this.topOfFlame() - 2);
    const gap = want - this.peak;
    this.peak = gap < 0 ? want : this.peak + gap * (1 - Math.exp((-dt * (1 + gap / 4)) / 3.4));
    this.tip += (this.peak - this.tip) * (1 - Math.exp(-dt / (this.peak < this.tip ? 0.22 : 0.9)));
    if (Math.abs(this.tip - this.tipY) > 0.8) this.tipY = Math.round(this.tip);
    if (this.pop <= 0) return;
    const y = this.low ? GH : this.tipY;
    bubble(this.all, GW, this.canvas.height, this.say, MX, y, this.pop, this.t, this.low);
  }

  topOfFlame() {
    const rest = FLOOR - (this.mood === 'ash' ? mix(23, 9, this.ash) : 23); // 불꽃이 없을 때는 장작이나 재의 꼭대기
    if (this.beast) return Math.min(rest, FLOOR - 50);
    const { look: back } = this.back;
    const { look: front } = this.front;
    for (let y = 0; y < rest; y++) {
      let n = 0;
      for (let i = y * GW; i < y * GW + GW; i++) if (back[i] || front[i]) n++;
      if (n > 1) return y;
    }
    return rest;
  }
}
