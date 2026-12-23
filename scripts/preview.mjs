// 미리보기를 이 맥에서만 열리는 주소로 띄운다 (npm run preview). 끄려면 Ctrl+C
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const PORT = Number(process.env.PORT) || 5178;
const root = path.join(import.meta.dirname, '..');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
};

const server = http.createServer((request, response) => {
  // app과 preview 폴더의 파일만 내준다
  const { pathname } = new URL(request.url, 'http://localhost');
  if (pathname === '/') return response.writeHead(302, { location: '/preview/index.html' }).end();
  const name = path.posix.normalize(pathname);
  const type = TYPES[path.extname(name)];
  if (!/^\/(?:app|preview)\//.test(name) || !type) return response.writeHead(404).end();
  return fs.readFile(path.join(root, name), (error, body) => {
    if (error) return response.writeHead(404).end();
    return response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(body);
  });
});
server.listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}/preview/index.html`));
