// 그림 파일들이 함께 쓰는 것: 그림의 크기, 계산, 색

// 모닥불 그림의 크기. 단위는 점이다. 위의 열 줄은 말풍선 자리다
export const GW = 58;
export const GH = 84;
export const GN = GW * GH;
export const MX = GW / 2; // 가로 가운데
export const FLOOR = GH - 4; // 땅
export const FOOT = 13; // 말풍선을 모닥불 아래에 두면 그림 밑에 더하는 줄

export const clamp = (x, low = 0, high = 1) => (x < low ? low : x > high ? high : x);
export const mix = (a, b, k) => a + (b - a) * k;
export const ease = x => {
  const k = clamp(x);
  return k * k * (3 - 2 * k);
};

/** 자리마다 늘 같은 0~1 값. 무늬를 정할 때 쓴다 */
export function hash(x, y) {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** 매끄럽게 이어지는 0~1 노이즈 */
export function noise(x, y) {
  const X = Math.floor(x);
  const Y = Math.floor(y);
  let u = x - X;
  let v = y - Y;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  return (
    (hash(X, Y) * (1 - u) + hash(X + 1, Y) * u) * (1 - v) +
    (hash(X, Y + 1) * (1 - u) + hash(X + 1, Y + 1) * u) * v
  );
}

/** '#rrggbb'를 [빨강, 초록, 파랑]으로 */
export const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

/** '#rrggbb'를 그림 버퍼(Uint32Array)에 바로 쓰는 수로 */
export function ink(hex) {
  const [r, g, b] = rgb(hex);
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
}
export const inks = (...list) => list.map(ink);

export const OUTLINE = '#2b0f14'; // 모든 그림이 같은 외곽선을 쓴다

/** 다 그린 버퍼를 같은 크기의 캔버스에 옮긴다 */
export function paste(px, canvas) {
  const bytes = new Uint8ClampedArray(px.buffer);
  canvas.getContext('2d').putImageData(new ImageData(bytes, canvas.width, canvas.height), 0, 0);
}
