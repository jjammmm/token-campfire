// 불 그림을 바꾼 뒤 돌린다: 세기별 넓이를 재서 app/burn.js의 AREA 표를 고쳐 쓴다 (npm run fit)
import fs from 'node:fs'; import { measure } from './measure.mjs';
const levels = Array.from({ length: 12 }, (_, i) => i / 10), got = await measure(levels, { seeds: 6, seconds: 45 }), area = got.map(r => Math.round(r.area)); area[0] = 0;
for (let i = 1; i < area.length; i++) area[i] = Math.max(area[i], area[i - 1] + 2); // 세질수록 넓어져야 한다
const file = new URL('../app/burn.js', import.meta.url), src = fs.readFileSync(file, 'utf8'); fs.writeFileSync(file, src.replace(/const AREA = \[[^\]]*\]/, `const AREA = [${area.join(', ')}]`));
console.log(got.map((r, i) => `세기 ${r.L.toFixed(1)}: 넓이 ${area[i]}점, 한 장 ${r.ms.toFixed(2)}ms`).join('\n'));
