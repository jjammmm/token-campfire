// 불꽃 넓이가 토큰 속도에 비례하는지 잰다 (R²가 0.99 아래면 실패). 보정(npm run fit)과 다른 씨앗을 쓴다
import { levelOf } from '../app/burn.js';
import { DEFAULTS } from '../app/settings.js';
import { measure } from '../scripts/measure.mjs';

const { full } = DEFAULTS;
const HEAVY = process.platform === 'darwin' ? 1.5 : 5; // 한 장에 이보다 오래 걸리면 너무 무겁다 (ms). 깃허브의 윈도우 컴퓨터는 이 맥보다 느리다
const rates = [0, 0.05, 0.125, 0.25, 0.375, 0.5, 0.75, 1].map(k => k * full);
const levels = rates.map(rate => levelOf(rate, full));
const got = await measure(levels, { seeds: 6, seconds: 40, from: 5000 });
const areas = got.map(r => r.area);
const slowest = Math.max(...got.map(r => r.ms));

// 가장 잘 맞는 직선과, 직선에 가까운 정도(R²)
const mean = list => list.reduce((sum, v) => sum + v, 0) / list.length;
const [mx, my] = [mean(rates), mean(areas)];
const xy = mean(rates.map((x, i) => (x - mx) * (areas[i] - my)));
const xx = mean(rates.map(x => (x - mx) ** 2));
const yy = mean(areas.map(y => (y - my) ** 2));
const slope = xy / xx;
const fit = (xy * xy) / xx / yy;

rates.forEach((rate, i) => {
  const line = my + slope * (rate - mx);
  console.log(`${rate}토큰/초: 넓이 ${areas[i].toFixed(0)}점, 직선 ${line.toFixed(0)}`);
});
console.log(`R² = ${fit.toFixed(4)} / 한 장 ${slowest.toFixed(2)}ms`);
if (!(fit >= 0.99)) console.log('실패 비례하지 않음');
if (slowest > HEAVY) console.log(`실패 그림이 너무 무거움: 한 장 ${HEAVY}ms를 넘었다`);
process.exit(fit >= 0.99 && slowest <= HEAVY ? 0 : 1);
