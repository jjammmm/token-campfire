// 토큰을 불로 바꾸는 계산: 숫자 표기, 태우는 속도, 불의 세기, 변신, 꺼짐과 재.
// 화면이 없어도 도는 순수한 계산이라 test/logic.mjs에서 그대로 시험한다.

// ─────────────────────────── 숫자 표기

/** 15, 1.4k, 14.2k, 142k, 1.4M … 1.4B, 1.4T */
export function short(n) {
  if (n < 999.5) return String(Math.round(n));
  const units = ['k', 'M', 'B', 'T'];
  let i = -1;
  do {
    n /= 1000;
    i++;
  } while (n >= 999.5 && i < units.length - 1);
  return (n < 99.95 ? n.toFixed(1).replace(/\.0$/, '') : Math.round(n)) + units[i];
}
export const perSec = n => `${short(n)}/s`;

/** 남은 시간: 14m, 2h 14m, 3d 5h */
export function left(ms) {
  const m = Math.max(1, Math.ceil(ms / 60e3));
  const h = Math.floor(m / 60);
  const d = Math.floor(h / 24);
  return d ? `${d}d ${h % 24}h` : h ? `${h}h ${m % 60}m` : `${m}m`;
}

// ─────────────────────────── 태우는 속도

/** 응답 중에는 그 AI의 최근 속도로 태우고, 응답이 끝나 실제 토큰 수가 오면 모자란 만큼 더 태운다 */
export class Burner {
  constructor() {
    this.ai = new Map(); // 번호마다 { on 응답 중, since 시작한 때, seen 마지막 소식, spent 이미 태운 양, past 최근 응답들 }
    this.owed = 0; // 아직 태우지 못한 양
    this.rate = 0; // 지금 태우는 속도 (토큰/초)
    this.base = 0; // 앱을 켜기 전에 오늘 쓴 양
    this.live = 0; // 켠 뒤에 쓴 양
    this.day = new Date().toDateString();
    this.manual = null; // 미리보기에서 손으로 정한 속도
  }

  get(id) {
    if (!this.ai.has(id)) this.ai.set(id, { on: false, since: 0, seen: 0, spent: 0, past: [] });
    return this.ai.get(id);
  }

  /** 최근 응답 세 번의 평균 속도 */
  speed({ past }) {
    let tokens = 0;
    let seconds = 0;
    for (const [n, sec] of past) {
      tokens += n;
      seconds += sec;
    }
    return seconds ? Math.min(400, tokens / seconds) : 45;
  }

  start(id, now) {
    const a = this.get(id);
    if (!a.on) {
      a.on = true;
      a.since = now;
      a.spent = 0;
    }
    a.seen = now;
  }

  used(id, n, now) {
    const a = this.get(id);
    const sec = a.on ? (now - a.since) / 1000 : 0;
    if (sec > 0.8) {
      a.past.push([n, sec]);
      if (a.past.length > 3) a.past.shift();
    }
    this.owed += n - a.spent;
    a.spent = 0;
    a.since = a.seen = now;
    const today = new Date().toDateString();
    if (this.day !== today) {
      this.day = today;
      this.live = 0;
    }
    this.live += n;
  }

  stop(id) {
    const a = this.get(id);
    a.on = false;
    a.spent = 0;
  }

  clear() {
    this.ai.clear();
    this.owed = 0;
  }

  tick(dt, now) {
    let guess = 0; // 응답 중인 AI들이 쓰고 있을 속도
    for (const a of this.ai.values()) {
      if (!a.on) continue;
      const quiet = (now - a.seen) / 1000;
      if (quiet > 600) {
        a.on = false;
        continue;
      }
      const v = this.speed(a) * (quiet > 90 ? Math.exp((90 - quiet) / 120) : 1);
      guess += v;
      a.spent += v * dt;
    }
    const extra =
      this.owed > 0
        ? Math.min(this.owed / dt, Math.max(8, this.owed / 3))
        : Math.max(-guess * 0.5, this.owed / 3);
    this.owed -= extra * dt;
    if (this.owed < 0) this.owed *= Math.exp(-dt / 15);
    if (Math.abs(this.owed) < 1) this.owed = 0;
    const goal = this.manual ?? guess + extra;
    this.rate += (goal - this.rate) * (1 - Math.exp(-dt / (goal > this.rate ? 0.45 : 1.8)));
    if (this.rate < 0.4) this.rate = 0;
  }

  get today() {
    return this.base + this.live;
  }
}

// ─────────────────────────── 불의 세기

// 불의 세기 L마다 눈에 보이는 불꽃 넓이 (L = 0, .1, .2 … 1.5). npm run fit이 재서 고친다
export const AREA = [0, 3, 20, 52, 98, 170, 268, 379, 438, 486, 538, 640, 764, 895, 1025, 1176];
const FULL = 14; // 가장 큰 불의 자리

/** 불꽃의 넓이가 토큰 속도에 비례하게 되는 불의 세기. full은 가장 큰 불이 되는 속도 */
export function levelOf(rate, full) {
  const want = Math.max(0, rate / full) * AREA[FULL];
  const i = AREA.findIndex(area => want <= area);
  if (i < 0) return (AREA.length - 1) / 10;
  return i === 0 ? 0 : (i - 1 + (want - AREA[i - 1]) / (AREA[i] - AREA[i - 1])) / 10;
}

/** levelOf의 반대: 불의 세기에서 토큰 속도 */
export function rateOf(L, full) {
  const i = Math.min(AREA.length - 2, Math.floor(L * 10));
  return ((AREA[i] + (AREA[i + 1] - AREA[i]) * (L * 10 - i)) / AREA[FULL]) * full;
}

// ─────────────────────────── 변신

const FLOW = 20; // 몇 초의 평균으로 볼지
const STAY = [9, 26]; // 적어도, 길어도 머무는 시간
const SHOW = 5; // 불사조로 바뀌기 전에 용을 보여 주는 시간. 용은 다 오르는 데 3초가 걸린다
const REST_BEAST = 75; // 떠난 뒤 쉬는 시간

/**
 * 최근 20초 평균이 기준을 넘으면 용이나 불사조가 된다.
 * 평균은 대개 용의 기준을 먼저 지나니, 용으로 있다가도 불사조로 바뀐다.
 */
export class Spirit {
  constructor() {
    this.flow = 0; // 최근 평균 속도
    this.on = null; // 지금 나와 있는 것
    this.age = 0;
    this.rest = 0;
    this.was = null; // 마지막에 다녀간 것
    this.up = false; // 용이 불사조로 바뀔 차례인지
  }

  /** 변할 때 'dragon'이나 'phoenix', 떠날 때 'leave', 그대로면 null. need는 { dragon, phoenix } 기준이고 null이면 변하지 않는다 */
  tick(dt, rate, need) {
    this.flow += (rate - this.flow) * (1 - Math.exp(-dt / FLOW));
    this.rest -= dt;
    const reach = kind => need !== null && this.flow >= need[kind];
    if (this.on) return this.stay(dt, need, reach('phoenix'));
    if (reach('phoenix') && (this.rest <= 0 || this.was === 'dragon')) return this.start('phoenix'); // 용이 다녀간 뒤에 쉬는 동안에도 불사조는 나온다
    return reach('dragon') && this.rest <= 0 ? this.start('dragon') : null;
  }

  stay(dt, need, high) {
    this.age += dt;
    if (this.on === 'dragon' && high) this.up = true;
    if (this.up && need && this.age > SHOW) return this.start('phoenix');
    const busy = need && this.flow > need[this.on] * 0.6;
    if (need && this.age < STAY[1] && (this.age < STAY[0] || busy)) return null;
    this.was = this.on;
    this.on = null;
    this.rest = REST_BEAST;
    return 'leave';
  }

  start(kind) {
    this.on = kind;
    this.age = 0;
    this.up = false;
    return kind;
  }
}

// ─────────────────────────── 꺼짐과 재

const DIM = 10 * 60e3; // 쉰 지 10분부터 숯불이 어두워지고
const REST = 5 * 3600e3; // 5시간이면 꺼진다

/** 오래 쉬면 꺼지고, 한도를 다 쓰면 풀릴 때까지 재만 남는다 */
export class Keeper {
  constructor(now) {
    this.last = now; // 마지막으로 일한 때
    this.known = false; // 기록에서 읽은 때인지
    this.limits = new Map(); // AI마다 다 쓴 한도가 풀리는 때
    this.reborn = false; // 한도가 막 풀렸는지
  }

  work(now) {
    this.last = Math.max(this.last, now);
  }

  /** 기록에 남은 마지막 때. 앱을 켠 때는 일한 것이 아니니, 처음에는 이때로 되돌린다 */
  recall(at) {
    if (!this.known) this.last = 0;
    this.known = true;
    this.work(at);
  }

  /** 토큰이 다시 나왔다면 그 AI의 한도는 풀린 것 */
  used(ai, now) {
    this.work(now);
    this.limits.delete(ai);
  }

  limit(ai, until) {
    this.limits.set(ai, until);
  }

  spent(ai, now) {
    return (this.limits.get(ai) ?? 0) > now;
  }

  /** 가장 먼저 풀리는 때. 없으면 0 */
  get until() {
    return this.limits.size ? Math.min(...this.limits.values()) : 0;
  }

  mood(now, burning) {
    if (burning) return 'fire';
    const until = this.until;
    if (until > now) return 'ash';
    if (until) {
      // 한도가 풀린 순간: 재에서 다시 피어난다
      this.limits.clear();
      this.last = now;
      this.reborn = true;
    }
    return now - this.last >= REST ? 'out' : 'fire';
  }

  /** 오래 쉴수록 숯불이 어두워진다 (1 → 0.5) */
  warmth(now) {
    return 1 - 0.5 * Math.min(1, Math.max(0, now - this.last - DIM) / (REST - DIM));
  }
}
