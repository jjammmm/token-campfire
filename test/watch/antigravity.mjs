// Antigravity의 기록(SQLite): 시작과 끝, 토큰, 도구, 한도, 파일을 건드리지 않는지
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { wait } from '../kit.mjs';
import { Talk, now, sec } from '../fake.mjs';
import { EARLIER, group } from './kit.mjs';

const DAY = 864e5;
const t = EARLIER;

await Promise.all([
  group(
    'Antigravity: 시작과 끝, 토큰, 도구',
    bench => {
      const lastWeek = t - DAY * 9;
      const longAgo = t - DAY * 200;
      bench.talk = new Talk(bench.at('.gemini/antigravity/conversations/aaa.db')).all(talk =>
        talk
          .step(0, 14, 3, { t: lastWeek })
          .step(1, 15, 3, { t: lastWeek })
          .spent(0, 1, 500, 4000, { t: lastWeek })
          .step(2, 14, 3, { t })
          .step(3, 15, 3, { t })
          .step(4, 21, 3, { t })
          .spent(1, 3, 100, 23)
          .step(5, 15, 3, { t })
          .spent(2, 5, 0, 77, { t })
          .end(0, 4, 1)
          .end(1, 4, 5),
      );
      bench.old = new Talk(bench.at('.gemini/antigravity/conversations/old.db')).all(talk =>
        talk.step(0, 14, 3, { t: longAgo }).step(1, 15, 3, { t: longAgo }).spent(0, 1, 9, 9000),
      );
      const backup = new Talk(bench.at('.gemini/antigravity-backup/conversations/zzz.db'));
      backup.step(0, 15, 3, { t }).spent(0, 0, 0, 8000).close();
    },
    async bench => {
      const { talk } = bench;
      bench.check('시작할 때 오늘 합계 (오늘 옮겨 적힌 옛 대화와 백업은 뺀다)', bench.first('t'), '200');
      bench.check('시작할 때 마지막으로 일한 시각', bench.first('n'), String(sec(t)));
      await bench.act('요청 → 시작', () => talk.step(6, 14, 3), 'g');
      await bench.act(
        '앱이 끼워 넣은 단계와 쓰는 중인 응답',
        () => talk.all(() => talk.step(7, 98, 3, { source: 5 }).step(8, 15, 8)),
        '',
      );
      await bench.act(
        '응답이 끝나고 도구 둘을 부른다',
        () => talk.all(() => talk.step(8, 15, 3).spent(3, 8, 600, 40).step(9, 21, 2).step(10, 8, 9)),
        'u:640 w',
      );
      await bench.act('하나가 끝나도 아직 도구 실행 중', () => talk.step(9, 21, 3), '');
      await bench.act('둘 다 끝나면 다시 시작', () => talk.step(10, 8, 3), 'g');
      await bench.act('토큰 수가 조금 늦게 적히면 기다린다', () => talk.step(11, 15, 3), '');
      await bench.act('토큰 수가 오면 끝', () => talk.spent(4, 11, 0, 300), 'u:300 i');
      await bench.act(
        '응답 번호가 없어도 센다',
        () => talk.all(() => talk.step(12, 14, 3).step(13, 15, 3).spent(5, 13, 0, 55, { id: '' })),
        'u:55',
      );
      talk.close();
      bench.old.close();
    },
  ),

  group(
    'Antigravity: IDE 2.10에서 본 진짜 순서',
    bench => {
      bench.talk = new Talk(bench.at('.gemini/antigravity/conversations/real.db'));
    },
    async bench => {
      const { talk } = bench;
      await bench.act('요청', () => talk.step(0, 14, 3), 'g');
      await bench.act('답을 쓰는 중', () => talk.step(1, 15, 8), '');
      await bench.act(
        '답이 끝나면 토큰 수와 끝이 함께 적힌다',
        () => talk.all(() => talk.step(1, 15, 3).spent(0, 1, 121, 154).end(0, 4, 1)),
        'u:275 i',
      );
      await bench.act(
        '끝난 뒤 설정을 바꾸거나 고친 곳을 확인해도 불이 켜지지 않는다',
        () =>
          talk.all(() => talk.step(2, 141, 3, { source: 4 }).step(3, 83, 3, { source: 4 }).step(4, 139, 3)),
        '',
      );
      talk.close();
    },
  ),

  group(
    'Antigravity: 멈추거나 한도에 걸릴 때',
    bench => {
      bench.talk = new Talk(bench.at('.gemini/antigravity-cli/conversations/ccc.db')).all(talk =>
        talk.step(13, 15, 3, { t }).spent(5, 13, 0, 55, { t }),
      );
    },
    async bench => {
      const { talk } = bench;
      const quota = 'Individual quota reached. Please upgrade your subscription to increase your limits.';
      await bench.act('새 요청', () => talk.step(14, 14, 3), 'g');
      await bench.act('사용자가 멈추면 끝', () => talk.end(2, 2, 14), 'i', 3400);
      await bench.act('다음 요청', () => talk.step(15, 14, 3), 'g');
      await bench.act('차례를 기다리는 요청은 그대로', () => talk.step(16, 14, 11), '');
      const from = now();
      await bench.act(
        '한도를 다 썼다',
        () => talk.step(17, 17, 3, { t: from, source: 5, error: `${quota} Resets in 53h16m34s.` }),
        `l:a:${sec(from) + 53 * 3600 + 16 * 60 + 34} i`,
      );
      const other = 'Model quota reached. Refreshes in 94 hours, 38 min.';
      await bench.act(
        '다른 문구',
        () => talk.step(18, 17, 3, { t: from + 1000, source: 5, error: other }),
        `l:a:${sec(from) + 1 + 94 * 3600 + 38 * 60}`,
      );
      const busy = 'The model is overloaded. Try again in 9h.';
      await bench.act(
        '서버 오류는 한도가 아니다',
        () => talk.step(19, 17, 3, { source: 5, error: busy }),
        '',
      );
      talk.close();
    },
  ),

  group(
    'Antigravity: 파일',
    bench => {
      bench.talk = new Talk(bench.at('.gemini/antigravity/conversations/aaa.db')).all(talk =>
        talk.step(5, 15, 3, { t }).spent(2, 5, 0, 77, { t }),
      );
    },
    async bench => {
      const { talk } = bench;
      const files = file => fs.readdirSync(path.dirname(file)).sort().join(' ');
      const sum = () => createHash('md5').update(fs.readFileSync(talk.file)).digest('hex');
      await bench.act(
        '이어서 쓴 대화',
        () =>
          talk.all(() => {
            for (let i = 6; i < 60; i++) talk.step(i, 21, 3, { t });
            talk.step(60, 15, 3).spent(9, 60, 0, 90);
          }),
        'u:90',
      );
      let finish;
      await bench.act(
        '적는 중에 들여다보면 아직 모른다',
        () => {
          finish = talk.unfinished(() => talk.step(61, 15, 3).spent(10, 61, 0, 70));
        },
        '',
      );
      await bench.act('다 적으면 안다', finish, 'u:70');
      await bench.act(
        '-wal 파일을 처음부터 다시 써서 크기가 그대로여도 안다',
        () => {
          talk.db.exec('PRAGMA wal_checkpoint(RESTART)');
          talk.step(62, 14, 3);
        },
        'g',
      );
      await bench.act(
        '앞으로 되돌린 대화',
        () =>
          talk.all(() => {
            talk.db.exec('DELETE FROM steps WHERE idx > 5; DELETE FROM gen_metadata WHERE idx > 2');
            talk.step(6, 14, 3).step(7, 15, 3).spent(3, 7, 0, 410, { id: 'new-reply' });
          }),
        'u:410 i',
      );
      let was;
      await bench.act(
        '앱이 파일을 닫는다',
        () => {
          talk.close();
          was = sum();
        },
        '',
      );
      bench.check('곁에 새 파일을 만들지 않는다', files(talk.file), 'aaa.db');
      bench.check('기록을 고치지 않는다', sum(), was);

      const other = bench.at('.gemini/antigravity-ide/conversations/bbb.db');
      const copied = now();
      fs.mkdirSync(path.dirname(other), { recursive: true });
      fs.copyFileSync(talk.file, path.join(path.dirname(other), 'aaa.db'));
      fs.writeFileSync(other, '');
      await wait(3600);
      bench.check('같은 대화가 두 곳에 있어도 한 번만 센다', bench.seen(copied), '');
      bench.check('빈 파일은 열지 않는다', files(other), 'aaa.db bbb.db');

      fs.rmSync(other);
      const created = now() - 50;
      const fresh = new Talk(other);
      fresh.all(() => fresh.step(0, 14, 3).step(1, 15, 3).spent(0, 1, 11, 200));
      await wait(4200);
      bench.check('실행 중 새로 생긴 대화', bench.seen(created).replace(/^g /, ''), 'u:211');
      fresh.close();
    },
  ),
]);
