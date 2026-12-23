// 메뉴 막대(맥)나 작업 표시줄(윈도우)에 놓는 작은 모닥불: 그림, 글자, 메뉴
import { Menu, Tray, app, nativeImage } from 'electron';
import { mini } from '../app/art/mini.js';

const STEPS = 8; // 불의 세기와 몸짓을 저마다 여덟 가지로 그린다

/** 화면 코드가 보낸 항목들로 메뉴를 만든다. 항목을 누르면 그 이름(id)으로 press를 부른다 */
export const buildMenu = (items, press) => Menu.buildFromTemplate(clickable(items, press));

const clickable = (items, press) =>
  items.map(({ submenu, ...item }) => ({
    ...item,
    ...(submenu && { submenu: clickable(submenu, press) }),
    ...(item.id && { click: () => press(item.id) }),
  }));

export class Bar {
  tray = null;
  pictures = new Map();
  menu = ''; // 지금 달려 있는 메뉴의 내용
  open = false; // 메뉴가 열려 있는지
  next = null; // 닫힌 다음에 달 메뉴

  /** system은 mac.js나 windows.js */
  constructor(system, press) {
    this.system = system;
    this.press = press;
  }

  /** fire는 { level 세기, t 흐른 시간, mood }, text는 그림 옆의 글자, note는 설명, items는 메뉴 항목들 */
  show({ fire, text, note, items }) {
    const image = this.picture(fire);
    if (!this.tray) {
      this.tray = new Tray(image);
      this.system.dressTray(this.tray);
    }
    this.tray.setImage(image);
    this.system.caption(this.tray, text, `${app.name}: ${note}`);
    this.setMenu(items);
  }

  /** 한 번 그린 그림은 다시 쓴다. 종일 새로 만들면 윈도우가 앱마다 정해 둔 그림 수를 넘긴다 */
  picture({ level, t, mood }) {
    const { dots, zoom, scaleFactor } = this.system.barIcon();
    const strong = Math.ceil(Math.min(1, level) * STEPS) / STEPS;
    const pose = Math.floor(t) % STEPS;
    const name = [strong, pose, mood, dots, zoom].join();
    if (!this.pictures.has(name)) {
      const size = dots * zoom;
      const bitmap = enlarge(mini(strong, pose, mood, dots), dots, zoom);
      this.pictures.set(
        name,
        nativeImage.createFromBitmap(bitmap, { width: size, height: size, scaleFactor }),
      );
    }
    return this.pictures.get(name);
  }

  /** 열려 있을 때 바꾸면 클릭이 사라지므로, 닫힌 다음에 바꾼다 */
  setMenu(items) {
    const content = JSON.stringify(items);
    if (content === this.menu) return;
    if (this.open) {
      this.next = items;
      return;
    }
    this.menu = content;
    this.next = null;
    const menu = buildMenu(items, this.press);
    menu.on('menu-will-show', () => {
      this.open = true;
    });
    menu.on('menu-will-close', () => setTimeout(() => this.closed(), 300));
    this.tray.setContextMenu(menu);
  }

  closed() {
    this.open = false;
    if (this.next) this.setMenu(this.next);
  }

  /** 다음에는 내용이 같아도 메뉴를 다시 만든다. 눌러서 저절로 바뀐 체크 표시를 되돌릴 때 쓴다 */
  forget() {
    this.menu = '';
  }
}

/** 점마다 zoom×zoom픽셀로 키운다. 맥과 윈도우의 그림은 파랑, 초록, 빨강 순서다 */
function enlarge(px, dots, zoom) {
  const size = dots * zoom;
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = px[Math.floor(y / zoom) * dots + Math.floor(x / zoom)];
      out.set([(v >> 16) & 255, (v >> 8) & 255, v & 255, v >>> 24], (y * size + x) * 4);
    }
  }
  return out;
}
