// 토큰을 아주 많이 쓸 때 불이 변하는 모습. 불사조와 용이 함께 쓰는 것: 몸에서 이는 불길, 녹아서 불꽃으로 돌아가기, 화면에 찍기
import { R, SKIN } from './brush.js';
import { dragon } from './dragon.js';
import { sx, sy } from './flow.js';
import { FLOOR, GH, GN, GW, MX, noise } from './kit.js';
import { phoenix } from './phoenix.js';

const DRAW = { phoenix, dragon };
const at = (x, y) => [sx(x + 0.5), sy(y + 0.5)]; // 그림 점 → 계산 칸

export class Beast {
  constructor(kind) {
    this.kind = kind;
    this.age = 0;
    this.gone = 0; // 녹은 정도
    this.back = new Uint8Array(GN); // 불꽃 뒤에 가리는 쪽과 앞에 보이는 쪽 (색 번호)
    this.front = new Uint8Array(GN);
    this.mouth = null; // 용이 불을 뿜는 입의 자리
  }

  get done() {
    return this.gone >= 1;
  }

  /** 녹아서 불꽃으로 돌아가기 시작한다 */
  leave() {
    this.leaving = true;
  }

  step(dt, fire) {
    this.age += dt;
    if (this.leaving) this.gone = Math.min(1, this.gone + dt / 1.5);
    this.smolder(dt, fire);
    if (fire.rand() < dt * 22) this.shed(fire);
    if (this.mouth) {
      const [x, y] = at(...this.mouth);
      fire.flow.puff(x, y, 3.6, 1.05);
      fire.flow.blow(x, y, 110, 14, 5);
    }
  }

  smolder(dt, fire) {
    // 몸 곳곳에서 불길이 일고, 녹는 자리는 불꽃이 된다
    for (let i = GW + ((fire.rand() * 5) | 0); i < GN - GW; i += 5) {
      if (!this.front[i] && !this.back[i]) continue;
      const x = i % GW;
      const y = (i / GW) | 0;
      const melting = this.gone && this.lost(x, y, this.gone) && !this.lost(x, y, this.gone - dt * 1.6);
      if (melting) fire.flow.puff(...at(x, y), 3.4, 0.8);
      else if (noise(x * 0.4, y * 0.4 + fire.t * 2.4) > 0.74) fire.flow.puff(...at(x, y - 1), 2.2, 0.32);
    }
  }

  shed(fire) {
    // 붉은 가장자리 어딘가에서 불티 하나가 떨어진다
    const from = (fire.rand() * GN) | 0;
    for (let k = 0; k < 400; k++) {
      const i = (from + k * 37) % GN;
      if (this.front[i] !== R) continue;
      const [x, y] = at(i % GW, (i / GW) | 0);
      fire.sparks.push({
        x,
        y,
        vx: (fire.rand() - 0.5) * 20,
        vy: -10 - fire.rand() * 20,
        life: 0.7 + fire.rand() * 1.2,
        age: 0,
        w: fire.rand() * 9,
      });
      return;
    }
  }

  lost(x, y, gone) {
    // 위에서부터 군데군데 녹는다
    return noise(x * 0.55, y * 0.55) * 0.75 + ((y - FLOOR + 64) / 68) * 0.25 < gone * 1.08;
  }

  paint(t) {
    const { back, front, gone } = this;
    back.fill(0);
    front.fill(0);
    DRAW[this.kind](this, Math.floor(t * 12) / 12);
    for (const a of [back, front]) this.hide(a);
    if (!gone) return;
    for (let i = 0; i < GN; i++) {
      if ((front[i] || back[i]) && this.lost(i % GW, (i / GW) | 0, gone)) front[i] = back[i] = 0;
    }
  }

  hide(a) {
    // 땅과 장작 밑은 가린다
    for (let y = FLOOR - 8; y < GH; y++) {
      for (let x = 0; x < GW; x++) {
        const under = this.kind === 'dragon' && Math.abs(x + 0.5 - MX) < 13;
        if (y > FLOOR || under) a[y * GW + x] = 0;
      }
    }
  }

  /** 색 번호를 화면에 찍는다. lit에서는 불꽃이 아닌 것으로 표시한다 */
  show(px, dots, lit) {
    for (let i = 0; i < GN; i++) {
      if (!dots[i]) continue;
      px[i] = SKIN[dots[i]];
      if (lit) lit[i] = 0;
    }
  }
}
