// 불의 연속 장면을 PNG 한 장으로 뽑는다. 모양을 눈으로 확인할 때 쓴다.
// 예: npm run shots -- out.png 세기=0,.25,.6,1 칸=6 간격=.12 배율=4 배경=light
import { Campfire } from '../app/art/fire.js';
import { Sheet, canvas } from './kit.mjs';

const [file = 'shots.png', ...rest] = process.argv.slice(2);
const option = {
  세기: '0,.12,.3,.6,1',
  칸: 6,
  간격: 0.12,
  배율: 4,
  배경: 'light',
  ...Object.fromEntries(rest.map(pair => pair.split('='))),
};
const levels = option.세기.split(',').map(Number);
const cols = Number(option.칸);
const steps = Math.max(1, Math.round(option.간격 * 24));
const sheet = new Sheet(cols, levels.length, { scale: Number(option.배율) });

levels.forEach((level, row) => {
  const fire = new Campfire(canvas(), 7 + row);
  fire.level = level;
  for (let i = 0; i < 120; i++) fire.step(1 / 24);
  for (let col = 0; col < cols; col++) {
    for (let i = 0; i < steps; i++) fire.step(1 / 24);
    fire.draw();
    sheet.put(col, row, fire, option.배경);
  }
});
console.log(sheet.save(file));
