// 화면 코드와 그림 코드를 한 파일(dist/artifact.html)로 묶는다. 브라우저에서 미리 볼 때 쓴다.
// claude.ai 아티팩트에서는 app/watch.js를 돌릴 수 없어, 맥에 있는 perl로 도는 옛 감시기(artifact-watch.pl)를 넣는다. 이 파일에는 새 기능을 넣지 않는다
import fs from 'node:fs'; const at = f => new URL('../' + f, import.meta.url), read = f => fs.readFileSync(at(f), 'utf8');
const page = read('app/index.html').replace(/<script src="(\w+\.js)"><\/script>/g, (_, f) => `<script>\n${read('app/' + f)}</script>`).replace('@@WATCHER@@', () => read('scripts/artifact-watch.pl'));
fs.mkdirSync(at('dist'), { recursive: true }); fs.writeFileSync(at('dist/artifact.html'), page); console.log('dist/artifact.html', Math.round(page.length / 1024) + 'KB');
