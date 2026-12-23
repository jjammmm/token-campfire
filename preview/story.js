// 예시 작업: 감시기가 실제로 보내는 것과 같은 줄을 시간에 맞춰 흘려보낸다.
// [몇 초, 줄]. AI 셋이 번갈아 일하고, 70초에 처음으로 돌아간다
const LINES = [
  [0.6, 'g 1 c'],
  [6, 'u 1 c 290'],
  [6.1, 'w 1 c'],
  [7, 'g 1 c'],
  [11.2, 'u 1 c 210'],
  [11.3, 'w 1 c'],
  [12, 'g 1 c'],
  [26, 'u 1 c 1240'],
  [26.1, 'w 1 c'],
  [27.4, 'g 1 c'],
  [27.6, 'g 2 x'],
  [27.9, 'g 3 x'],
  [33, 'u 2 x 340'],
  [33.1, 'w 2 x'],
  [34, 'u 3 x 280'],
  [34.1, 'w 3 x'],
  [34.4, 'g 2 x'],
  [35, 'u 1 c 420'],
  [35.1, 'w 1 c'],
  [35.3, 'g 3 x'],
  [36, 'g 1 c'],
  [45, 'u 2 x 960'],
  [47, 'u 3 x 820'],
  [48, 'i 2 x'],
  [48, 'i 3 x'],
  [53, 'u 1 c 980'],
  [53.2, 'i 1 c'],
];
const END = 70;

export class Story {
  constructor(tell) {
    this.tell = tell; // 한 줄을 받는 함수
    this.start = null;
    this.next = 0;
  }

  /** 처음부터 다시 들려준다 */
  play(now) {
    this.start = now;
    this.next = 0;
  }

  stop() {
    this.start = null;
  }

  tick(now) {
    if (this.start === null) return;
    const t = (now - this.start) / 1000;
    while (LINES[this.next]?.[0] <= t) this.tell(LINES[this.next++][1].replaceAll(' ', '\t'));
    if (t > END) this.play(now);
  }
}
