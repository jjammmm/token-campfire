// 불 그림을 바꾼 뒤 돌린다: 세기별 넓이를 재서 app/burn.js의 AREA 표를 고쳐 쓴다 (npm run fit)
import fs from 'node:fs';
import { AREA } from '../app/burn.js';
import { at } from './kit.mjs';
import { measure } from './measure.mjs';

const levels = AREA.map((_, i) => i / 10);
const got = await measure(levels, { seeds: 6, seconds: 45 });
const area = got.map(r => Math.round(r.area));
area[0] = 0;
for (let i = 1; i < area.length; i++) area[i] = Math.max(area[i], area[i - 1] + 2); // 세질수록 넓어져야 한다

const file = at('app/burn.js');
const source = fs.readFileSync(file, 'utf8');
fs.writeFileSync(file, source.replace(/const AREA = \[[^\]]*\]/, `const AREA = [${area.join(', ')}]`));
got.forEach((r, i) =>
  console.log(`세기 ${r.level.toFixed(1)}: 넓이 ${area[i]}점, 한 장 ${r.ms.toFixed(2)}ms`),
);
