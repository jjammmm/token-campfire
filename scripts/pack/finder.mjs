// 맥의 파인더가 폴더의 창 모양을 적어 두는 파일(.DS_Store)을 만든다.
// 공개된 규격이 없어 사람들이 알아낸 형식을 따랐다: https://metacpan.org/dist/Mac-Finder-DSStore/view/DSStoreFormat.pod
import { execFileSync } from 'node:child_process';

const numbers = (bytes, list) => {
  const out = Buffer.alloc(bytes * list.length);
  list.forEach((n, i) => out.writeUIntBE(n, i * bytes, bytes));
  return out;
};
const u16 = (...list) => numbers(2, list);
const u32 = (...list) => numbers(4, list);
const wide = text => Buffer.from(text, 'utf16le').swap16();
const NONE = 0xffffffff;

/**
 * 창 모양. volume은 디스크 이름, picture는 그 맨 위에 있는 배경 그림의 이름,
 * places는 { 파일 이름: 아이콘의 가운데 [x, y] }이다. 길이는 모두 포인트로, 창의 높이에는 제목 줄이 들어간다
 */
export function dsStore({ volume, picture, width, height, icon, text, places }) {
  const frame = {
    WindowBounds: `{{380, 240}, {${width}, ${height}}}`, // 화면 왼쪽 아래에서부터. 작은 맥북에서 가운데쯤이다
    ShowSidebar: false,
    ContainerShowSidebar: false,
    ShowToolbar: false,
    ShowTabView: false,
    ShowPathbar: false,
    ShowStatusBar: false,
  };
  const icons = {
    viewOptionsVersion: 1,
    arrangeBy: 'none',
    iconSize: icon,
    textSize: text,
    labelOnBottom: true,
    showIconPreview: true,
    showItemInfo: false,
    gridSpacing: 100,
    gridOffsetX: 0,
    gridOffsetY: 0,
    backgroundType: 2, // 그림
    backgroundImageAlias: alias(volume, picture),
    backgroundColorRed: 1,
    backgroundColorGreen: 1,
    backgroundColorBlue: 1,
  };
  const names = Object.keys(places).sort((a, b) => (a.toLowerCase() < b.toLowerCase() ? -1 : 1));
  // 이름, 항목의 차례대로 적어야 파인더가 찾는다. '.'은 폴더 자신이다
  return tree([
    entry('.', 'bwsp', plist(frame)),
    entry('.', 'icvl', 'icnv'), // 아이콘으로 보기
    entry('.', 'icvp', plist(icons)),
    entry('.', 'vSrn', 1),
    ...names.map(name => entry(name, 'Iloc', u32(...places[name], NONE, 0xffff0000))),
  ]);
}

function entry(name, what, value) {
  const kinds = { number: () => ['long', u32(value)], string: () => ['type', Buffer.from(value)] };
  const [kind, data] = kinds[typeof value]?.() ?? ['blob', Buffer.concat([u32(value.length), value])];
  return Buffer.concat([u32(name.length), wide(name), Buffer.from(what + kind), data]);
}

/** 맥의 설정 형식(plist)으로 적는다 */
function plist(data) {
  const tags = {
    boolean: value => `<${value}/>`,
    number: value => `<real>${value}</real>`,
    string: value => `<string>${value}</string>`,
    object: value => `<data>${value.toString('base64')}</data>`,
  };
  const body = Object.entries(data).map(([key, value]) => `<key>${key}</key>${tags[typeof value](value)}`);
  return execFileSync('plutil', ['-convert', 'binary1', '-o', '-', '-'], {
    input: `<plist version="1.0"><dict>${body.join('')}</dict></plist>`,
  });
}

/** 배경 그림을 가리키는 옛 방식의 바로가기(alias). 디스크를 새로 열 때마다 바뀌는 번호와 날짜는 비워 두고 경로로 찾게 한다 */
function alias(volume, file) {
  const extra = (kind, data) => [u16(kind, data.length), data, Buffer.alloc(data.length % 2)];
  const name = Buffer.alloc(64);
  name[0] = Buffer.from(file).copy(name, 1);
  const body = Buffer.concat([
    ...[u16(0), Buffer.alloc(32), Buffer.from('BD'), u16(1), u32(NONE)], // 파일, 디스크, 폴더
    ...[name, u32(NONE), Buffer.alloc(12), u32(NONE, 0), Buffer.from('cu'), Buffer.alloc(10)],
    ...extra(18, Buffer.from(`/${file}`)),
    ...extra(19, Buffer.from(`/Volumes/${volume}`)),
    u16(0xffff, 0),
  ]);
  return Buffer.concat([u32(0), u16(body.length + 8, 2), body]);
}

/** 항목들을 파일 하나로. 파일은 크기가 2의 거듭제곱인 칸으로 나뉘고, 2ⁿ바이트인 칸을 2ⁿ 자리에 둔다 */
function tree(entries) {
  const [TOP, MAP, LEAF] = [5, 11, 12];
  const leaf = Buffer.concat([u32(0, entries.length), ...entries]);
  if (leaf.length > 2 ** LEAF) throw new Error('.DS_Store에 적을 것이 너무 많습니다');
  const file = Buffer.alloc(4 + 2 ** (LEAF + 1));
  const put = (at, ...parts) => Buffer.concat(parts).copy(file, 4 + at); // 자리는 처음 네 바이트 뒤에서부터 센다
  const free = n => n > TOP && n < 31 && n !== MAP && n !== LEAF;
  file.writeUInt32BE(1);
  put(0, Buffer.from('Bud1'), u32(2 ** MAP, 2 ** MAP, 2 ** MAP));
  put(2 ** TOP, u32(2, 0, entries.length, 1, 2 ** LEAF));
  put(
    2 ** MAP,
    u32(3, 0, ...[MAP, TOP, LEAF].map(n => 2 ** n + n)), // 칸마다 자리와 크기
    Buffer.alloc(4 * 253),
    ...[u32(1), Buffer.from('\x04DSDB'), u32(1)],
    ...Array.from({ length: 32 }, (_, n) => (free(n) ? u32(1, 2 ** n) : u32(0))), // 빈 칸
  );
  put(2 ** LEAF, leaf);
  return file;
}
