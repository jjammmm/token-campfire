// 윈도우의 진짜 마우스, 키보드, 화면을 다루는 손과 눈. 할 일을 hand.ps1에 한 줄씩 시키고 답을 받는다
import { spawn } from 'node:child_process';
import path from 'node:path';
import readline from 'node:readline';
import { wait } from './kit.mjs';

const PATIENCE = 30e3; // 답을 기다리는 시간. 가장 오래 걸리는 일도 10초면 끝난다 (ms)
const shell = (...args) => spawn('pwsh', ['-NoProfile', ...args], { stdio: ['pipe', 'pipe', 'inherit'] });
const helper = shell('-File', path.join(import.meta.dirname, 'hand.ps1'));
const answers = readline.createInterface({ input: helper.stdout })[Symbol.asyncIterator]();

/** 한 가지를 시키고 답을 받는다. 할 수 있는 일은 hand.ps1의 맨 아래에 있다. 드물게 답이 오지 않으면 무엇을 시켰는지 알린다 */
export async function hand(...order) {
  helper.stdin.write(`${order.join('\t')}\n`);
  const answer = await Promise.race([answers.next(), wait(PATIENCE)]);
  if (!answer) throw new Error(`손이 답하지 않는다: ${order.join(' ')}`);
  return answer.value;
}
export const letGo = () => helper.kill();

/** 함께 누를 키의 번호: hand('press', KEY.win, KEY.d) */
export const KEY = { win: 0x5b, ctrl: 0x11, d: 0x44, f4: 0x73 };

export async function click(button, [x, y]) {
  await hand('move', x, y);
  await wait(150);
  await hand('down', button);
  await wait(80);
  await hand('up', button);
  await wait(700);
}

export async function drag([x, y], [dx, dy]) {
  const steps = 20;
  await hand('move', x, y);
  await wait(200);
  await hand('down', 'left');
  for (let i = 1; i <= steps; i++) {
    await hand('move', x + Math.round((dx * i) / steps), y + Math.round((dy * i) / steps));
    await wait(16);
  }
  await hand('up', 'left');
  await wait(500);
}

/** 그 이름의 프로그램이 띄운 보이는 창들. 메뉴도 창 하나로 센다 */
export async function windowsOf(program) {
  const lines = (await hand('windows', program)).split('\t').filter(Boolean);
  return lines.map(line => {
    const [title, ...box] = line.split('|');
    const [left, top, right, bottom] = box.map(Number);
    return { title, left, top, width: right - left, height: bottom - top };
  });
}

/** 화면을 채우는 하얀 창을 띄운다. 모닥불 뒤에 놓을 다른 앱이다. F11을 누르면 작업 표시줄까지 덮는 전체 화면이 된다 */
export const openPaper = title =>
  shell(
    '-Command',
    `Add-Type -AssemblyName System.Windows.Forms
    $paper = [Windows.Forms.Form]@{ Text = '${title}'; WindowState = 'Maximized'; BackColor = 'White' }
    $paper.add_KeyDown({
      if ($_.KeyCode -ne 'F11') { return }
      $border = if ($paper.FormBorderStyle -eq 'None') { 'Sizable' } else { 'None' }
      $paper.WindowState = 'Normal'
      $paper.FormBorderStyle = $border
      $paper.WindowState = 'Maximized'
    })
    $paper.ShowDialog()`,
  );
