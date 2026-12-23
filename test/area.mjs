// 불꽃 넓이가 토큰 속도에 비례하는지 잰다 (R²가 0.99 아래면 실패). 보정(npm run fit)과 다른 씨앗을 쓴다
import { createRequire } from 'node:module'; import { measure } from '../scripts/measure.mjs'; const { levelOf } = createRequire(import.meta.url)('../app/burn.js');
const R = [0, 10, 25, 50, 75, 100, 150, 200], got = await measure(R.map(r => levelOf(r, 200)), { seeds: 6, seconds: 40, from: 5000 }), out = got.map(g => g.area);
const mx = R.reduce((s, v) => s + v) / R.length, my = out.reduce((s, v) => s + v) / out.length; let xy = 0, xx = 0, yy = 0; R.forEach((v, i) => { xy += (v - mx) * (out[i] - my); xx += (v - mx) ** 2; yy += (out[i] - my) ** 2; });
const k = xy / xx, z = my - k * mx, fit = xy * xy / xx / yy; console.log(R.map((r, i) => `${r}토큰/초: 넓이 ${out[i].toFixed(0)}점, 직선 ${(z + k * r).toFixed(0)}`).join('\n')); console.log('R² =', fit.toFixed(4), '/ 한 장', Math.max(...got.map(g => g.ms)).toFixed(2) + 'ms');
if (!(fit >= .99)) { console.log('비례하지 않음'); process.exit(1); }
if (Math.max(...got.map(g => g.ms)) > 1.5) { console.log('그림이 너무 무거움: 한 장 1.5ms를 넘었다'); process.exit(1); }
