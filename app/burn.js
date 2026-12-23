// 토큰을 불로 바꾸는 계산: 불의 세기, 숫자 표기, 변신 기준, 꺼짐과 재. 화면과 시험(node)에서 같이 쓴다.
(root => {
'use strict';
// 15, 1.4k, 14.2k, 142k, 1.4M … 1.4B, 1.4T
function short(n) {
  if (n < 999.5) return String(Math.round(n)); const units = ['k', 'M', 'B', 'T']; let i = -1;
  do { n /= 1000; i++; } while (n >= 999.5 && i < 3);
  return (n < 99.95 ? n.toFixed(1).replace(/\.0$/, '') : Math.round(n)) + units[i];
}
const perSec = n => short(n) + '/s';
// 남은 시간: 2h 14m, 14m, 3d 5h
function left(ms) { const m = Math.max(1, Math.ceil(ms / 60e3)), h = Math.floor(m / 60), d = Math.floor(h / 24); return d ? `${d}d ${h % 24}h` : h ? `${h}h ${m % 60}m` : `${m}m`; }

// 응답 중에는 그 AI의 최근 속도로 태우고, 응답이 끝나 실제 토큰 수가 오면 모자란 만큼 더 태운다.
class Burner {
  constructor() { this.ai = new Map(); this.owed = 0; this.rate = 0; this.base = 0; this.live = 0; this.day = new Date().toDateString(); this.manual = null; }
  get(id) { if (!this.ai.has(id)) this.ai.set(id, { on: false, since: 0, seen: 0, spent: 0, past: [] }); return this.ai.get(id); }
  speed(a) { let n = 0, s = 0; for (const [k, sec] of a.past) { n += k; s += sec; } return s ? Math.min(400, n / s) : 45; }
  start(id, now) { const a = this.get(id); if (!a.on) { a.on = true; a.since = now; a.spent = 0; } a.seen = now; }
  used(id, n, now) { const a = this.get(id), sec = a.on ? (now - a.since) / 1000 : 0; if (sec > .8) { a.past.push([n, sec]); if (a.past.length > 3) a.past.shift(); }
    this.owed += n - a.spent; a.spent = 0; a.since = a.seen = now; if (this.day !== new Date().toDateString()) { this.day = new Date().toDateString(); this.live = 0; } this.live += n; }
  stop(id) { const a = this.get(id); a.on = false; a.spent = 0; }
  clear() { this.ai.clear(); this.owed = 0; }
  tick(dt, now) {
    let est = 0;
    for (const a of this.ai.values()) if (a.on) { const quiet = (now - a.seen) / 1000; if (quiet > 600) { a.on = false; continue; } const v = this.speed(a) * (quiet > 90 ? Math.exp((90 - quiet) / 120) : 1); est += v; a.spent += v * dt; }
    const extra = this.owed > 0 ? Math.min(this.owed / dt, Math.max(8, this.owed / 3)) : Math.max(-est * .5, this.owed / 3);
    this.owed -= extra * dt; if (this.owed < 0) this.owed *= Math.exp(-dt / 15); if (Math.abs(this.owed) < 1) this.owed = 0;
    const goal = this.manual ?? est + extra; this.rate += (goal - this.rate) * (1 - Math.exp(-dt / (goal > this.rate ? .45 : 1.8))); if (this.rate < .4) this.rate = 0;
  }
  get today() { return this.base + this.live; }
}

// 불의 넓이가 토큰 속도에 비례하도록 불의 세기 L을 정한다. 넓이는 npm run fit으로 잰 값이다 (L = 0, .1, .2 … 1.1)
const AREA = [0, 3, 21, 52, 100, 174, 270, 372, 424, 477, 520, 557], FULL = 10;
function levelOf(rate, max) { const want = Math.max(0, rate / max) * AREA[FULL]; for (let i = 1; i < AREA.length; i++) if (want <= AREA[i]) return (i - 1 + (want - AREA[i - 1]) / (AREA[i] - AREA[i - 1])) / 10; return (AREA.length - 1) / 10; }
function rateOf(L, max) { const i = Math.min(AREA.length - 2, Math.floor(L * 10)); return (AREA[i] + (AREA[i + 1] - AREA[i]) * (L * 10 - i)) / AREA[FULL] * max; }

// 변신: 최근 20초 평균이 기준을 넘으면 불사조, 기준의 두 배를 넘으면 용. 평균은 늘 불사조의 기준을 먼저 지나니, 불사조로 있다가도 용으로 바뀐다
const DRAGON = 2;
class Spirit {
  constructor() { this.flow = 0; this.on = null; this.age = 0; this.rest = 0; this.was = null; this.up = false; }
  tick(dt, rate, need) { // 'phoenix' | 'dragon' 시작, 'leave' 끝, null 그대로. need는 불사조의 기준이고 0이면 변하지 않는다
    this.flow += (rate - this.flow) * (1 - Math.exp(-dt / 20)); this.rest -= dt; const top = need * DRAGON, high = need > 0 && this.flow >= top;
    if (this.on) {
      this.age += dt; if (this.on === 'phoenix' && high) this.up = true; if (this.up && need && this.age > 4) return this.start('dragon'); // 불사조가 날개를 다 펼친 다음에 바뀐다
      if (need && this.age < 26 && (this.age < 9 || this.flow > (this.on === 'dragon' ? top : need) * .6)) return null;
      this.was = this.on; this.on = null; this.rest = 75; return 'leave';
    }
    if (high && (this.rest <= 0 || this.was === 'phoenix')) return this.start('dragon'); // 불사조가 다녀간 뒤에 쉬는 동안에도 용은 나온다
    return need && this.rest <= 0 && this.flow >= need ? this.start('phoenix') : null;
  }
  start(kind) { this.on = kind; this.age = 0; this.up = false; return kind; }
}

// 꺼짐과 재: 5시간 동안 일이 없으면 꺼지고, 한도를 다 쓰면 풀릴 때까지 재만 남는다
const REST = 5 * 3600e3;
class Keeper {
  constructor(now) { this.last = now; this.limits = new Map(); this.reborn = false; }
  work(now) { this.last = Math.max(this.last, now); }
  used(ai, now) { this.work(now); this.limits.delete(ai); } // 토큰이 다시 나왔다면 그 AI의 한도는 풀린 것
  spent(ai, now) { return (this.limits.get(ai) ?? 0) > now; }
  limit(ai, until) { this.limits.set(ai, until); }
  get until() { return this.limits.size ? Math.min(...this.limits.values()) : 0; }
  mood(now, burning) {
    if (burning) return 'fire'; const u = this.until; if (u > now) return 'ash';
    if (u) { this.limits.clear(); this.last = now; this.reborn = true; } // 한도가 풀린 순간: 재에서 다시 피어난다
    return now - this.last >= REST ? 'out' : 'fire';
  }
  warmth(now) { return 1 - .5 * Math.min(1, Math.max(0, now - this.last - 600e3) / (REST - 600e3)); } // 오래 쉴수록 숯불이 어두워진다
}
const api = { short, perSec, left, Burner, levelOf, rateOf, Spirit, DRAGON, Keeper, REST, AREA }; Object.assign(root, api); if (typeof module === 'object') module.exports = api;
})(typeof globalThis === 'object' ? globalThis : self);
