// 불꽃의 모양: flow.js가 계산한 온도를 굵은 점으로 끊고, 끝을 뾰족하게 깎고, 빨강·주황·노랑 세 겹을 입힌다.
import { W, H, gx, gy, sx, sy } from './flow.js';
import { GH, GN, GW } from './kit.js';

/** 온도가 이 값을 넘으면 빨강, 주황, 노랑. 큰불을 넘으면 속까지 뜨거워지니, 세 겹이 살아 있게 기준을 올린다 */
const heatOf = over => [0.13, 0.4 + 0.2 * over, 0.7 + 0.7 * over];
const deep = new Uint8Array(GN); // 가장자리에서 얼마나 안쪽인지. 한 번에 한 그림만 만드니 함께 쓴다

/**
 * 온도 T에서 불꽃을 뽑아 out에 적는다 (0 없음, 1 빨강, 2 주황, 3 노랑).
 * raw는 앞 장에서 끊은 점이다. 경계에 걸친 점은 앞 장의 색을 지켜 깜빡이지 않게 한다.
 * over는 큰불을 넘은 정도 (flow.js의 overOf)
 */
export function flame({ T, box, over }, { raw, look: out }) {
  const [l, top, r, low] = box;
  out.fill(0);
  if (r < l) {
    raw.fill(0);
    return out;
  }
  const x0 = Math.max(1, (gx(l) - 1) | 0);
  const x1 = Math.min(GW - 2, (gx(r) + 1) | 0);
  const y0 = Math.max(7, (gy(top) - 1) | 0);
  const y1 = Math.min(GH - 2, (gy(low) + 1) | 0);
  cut(T, heatOf(over), raw, x0, x1, y0, y1);
  smooth(raw, out, x0, x1, y0, y1);
  sharpen(out, x0, x1, y0, y1);
  layer(out, x0, x1, y0, y1);
  return out;
}

function cut(T, [red, orange, yellow], m, x0, x1, y0, y1) {
  for (let y = 0, i = 0; y < GH; y++) {
    for (let x = 0; x < GW; x++, i++) {
      if (y < y0 || y > y1 || x < x0 || x > x1) {
        m[i] = 0;
        continue;
      }
      const a = Math.max(0, sy(y + 0.25) | 0) * W;
      const b = Math.min(H - 1, sy(y + 0.75) | 0) * W;
      const p = sx(x + 0.25) | 0;
      const q = Math.min(W - 1, sx(x + 0.75) | 0);
      const h = (T[a + p] + T[a + q] + T[b + p] + T[b + q]) * 0.25;
      const was = m[i];
      m[i] =
        (h > red + (was > 0 ? -0.02 : 0.02)) +
        (h > orange + (was > 1 ? -0.03 : 0.03)) +
        (h > yellow + (was > 2 ? -0.03 : 0.03));
    }
  }
}

function smooth(m, out, x0, x1, y0, y1) {
  // 3×3 가운뎃값으로 외톨이 점을 지운다
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * GW + x;
      let c = 0;
      for (let j = i - GW; j <= i + GW; j += GW) {
        c += (1 << (m[j - 1] * 4)) + (1 << (m[j] * 4)) + (1 << (m[j + 1] * 4));
      }
      if (c === 9) continue;
      let n = c & 15;
      let b = 0;
      while (n < 5) n += (c >> (++b * 4)) & 15;
      out[i] = b;
    }
  }
}

function sharpen(m, x0, x1, y0, y1) {
  // 위에서 내려오며 폭이 조금씩만 넓어지게 깎는다. 꼭대기마다 뾰족한 혀가 된다
  let above = []; // 바로 윗줄의 토막들 { l 왼쪽, r 오른쪽, d 꼭대기에서 내려온 줄 수 }
  for (let y = y0; y <= y1; y++) {
    const row = y * GW;
    const now = [];
    for (let x = x0; x <= x1; x++) {
      if (!m[row + x]) continue;
      let e = x;
      while (e < x1 && m[row + e + 1]) e++;
      const on = above.filter(s => s.r >= x - 1 && s.l <= e + 1);
      if (on.length) trim(m, row, x, e, on, now);
      else now.push(peak(m, row, x, e));
      x = e;
    }
    above = join(now);
  }
}

function peak(m, row, x, e) {
  // 새 꼭대기: 가장 뜨겁고 가운데에 가까운 점 하나만 남긴다
  let hot = x;
  let best = -99;
  for (let i = x; i <= e; i++) {
    const h = m[row + i] * 2 - Math.abs(i - (x + e) / 2) * 0.6;
    if (h > best) {
      best = h;
      hot = i;
    }
  }
  for (let i = x; i <= e; i++) if (i !== hot) m[row + i] = 0;
  return { l: hot, r: hot, d: 1 };
}

function trim(m, row, x, e, on, now) {
  // 윗줄의 토막보다 한 점씩만 넓어지게 양옆을 깎는다
  let at = x;
  for (const s of on) {
    const grow = s.d % 5 === 0 || s.d % 5 === 2 || s.d > 9 ? 1 : 0;
    const l = Math.max(x, s.l - grow);
    const r = Math.min(e, s.r + grow);
    for (let i = at; i < l; i++) m[row + i] = 0;
    at = Math.max(at, r + 1);
    if (r >= l) now.push({ l, r, d: s.d + 1 });
  }
  for (let i = at; i <= e; i++) m[row + i] = 0;
}

function join(list) {
  const out = [];
  for (const s of list) {
    const p = out[out.length - 1];
    if (p && s.l <= p.r + 1) {
      p.r = Math.max(p.r, s.r);
      p.d = Math.max(p.d, s.d);
    } else out.push(s);
  }
  return out;
}

function layer(m, x0, x1, y0, y1) {
  // 바깥(위와 옆)에서 한 점은 빨강, 그 안 두 점은 주황. 아래쪽은 장작에 닿아 있으니 가장자리로 치지 않는다
  for (let y = y0; y <= y1; y++) {
    const from = y * GW + x0;
    const to = y * GW + x1;
    for (let i = from; i <= to; i++) deep[i] = m[i] ? Math.min(deep[i - GW], deep[i - 1], 8) + 1 : 0;
    for (let i = to; i >= from; i--) {
      if (!m[i]) continue;
      deep[i] = Math.min(deep[i], deep[i + 1] + 1);
      m[i] = Math.min(m[i], deep[i] < 2 ? 1 : deep[i] < 4 ? 2 : 3);
    }
  }
  deep.fill(0);
}
