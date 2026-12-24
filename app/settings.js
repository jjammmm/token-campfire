// 사용자가 고르는 것과 처음 값. 저장소(localStorage)에 적어 두고, 화면 위의 모닥불과 '토큰 속도 기준' 창이 함께 쓴다.
import { LANGUAGES } from './words.js';

export const DEFAULTS = {
  size: 1, // 크기. DOTS의 몇 번째 단계인지 (0부터)
  pin: true, // 말풍선을 늘 보일지. 아니면 마우스를 올렸을 때만
  low: false, // 말풍선을 모닥불 아래에 둘지
  bar: true, // 메뉴 막대에 숫자를 띄울지
  full: 400, // 가장 큰 불이 되는 속도 (토큰/초)
  beasts: true, // 용과 불사조로 변할지
  dragon: 500, // 최근 평균이 이 속도를 넘으면 용
  phoenix: 1000, // 이 속도를 넘으면 불사조
  language: 'auto', // 화면에 보일 말 (LANGUAGES). auto면 컴퓨터의 언어를 따른다
};
export const DOTS = [2, 3, 4, 6]; // 크기 단계마다 점 하나의 크기 (픽셀)
export const SPEEDS = ['full', 'dragon', 'phoenix'];
export const SPEED_MIN = 10;
export const SPEED_MAX = 9999;

const PREFIX = 'fire.';

/** 손으로 적은 속도를 읽는다: 1200, 1,200, 1.2k, 1.2k/s. 숫자가 아니면 null */
export function readSpeed(text) {
  const plain = text.normalize('NFKC').replace(/[\s,]/g, '');
  const found = /^(\d+(?:\.\d+)?)(k?)(?:\/s)?$/i.exec(plain);
  return found && Math.round(found[1] * (found[2] ? 1000 : 1));
}

/** 단추로 한 칸 올리거나(1) 내린(-1) 속도. 클수록 성큼 바뀌고, 어중간한 값은 딱 떨어지는 값으로 맞춘다 */
export function nudge(speed, way) {
  const near = way < 0 ? speed - 1 : speed;
  const step = near < 100 ? 10 : near < 1000 ? 50 : 100;
  return way < 0 ? (Math.ceil(speed / step) - 1) * step : (Math.floor(speed / step) + 1) * step;
}

export class Settings {
  constructor(store) {
    this.store = store;
    for (const key of Object.keys(DEFAULTS)) this[key] = tidy(key, this.recall(key));
  }

  /** 점 하나의 크기 (픽셀) */
  get dot() {
    return DOTS[this.size];
  }

  /** 용과 불사조가 되는 기준. 변하지 않게 했으면 null */
  get need() {
    return this.beasts ? { dragon: this.dragon, phoenix: this.phoenix } : null;
  }

  change(key, value) {
    this[key] = tidy(key, value);
    this.keep(key, this[key]);
  }

  /** 다른 창이 저장소를 바꿨을 때 따른다. 바뀐 설정의 이름을 돌려준다 (설정이 아니면 null) */
  follow(name) {
    const key = name?.slice(PREFIX.length);
    if (!Object.hasOwn(DEFAULTS, key)) return null;
    this[key] = tidy(key, this.recall(key));
    return key;
  }

  /** 저장소에 적어 둔 값. 없거나 읽을 수 없으면 null */
  recall(key) {
    try {
      return JSON.parse(this.store.getItem(PREFIX + key));
    } catch {
      return null;
    }
  }

  keep(key, value) {
    this.store.setItem(PREFIX + key, JSON.stringify(value));
  }
}

function tidy(key, value) {
  // 저장된 값이 이상하면 처음 값으로, 범위를 벗어난 속도는 끝으로 맞춘다
  const normal = DEFAULTS[key];
  if (value === null) return normal;
  if (typeof normal === 'boolean') return Boolean(value);
  if (key === 'language') return Object.hasOwn(LANGUAGES, value) ? value : normal;
  if (!Number.isFinite(value)) return normal;
  if (key === 'size') return DOTS[value] ? value : normal;
  return Math.min(SPEED_MAX, Math.max(SPEED_MIN, Math.round(value)));
}
