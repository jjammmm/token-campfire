// 화면에 보이는 말은 모두 여기에 적는다. 다른 파일에서는 이름으로 부른다: say('quit') → 종료

/** 할 줄 아는 말과, 메뉴에 보이는 그 이름 */
export const LANGUAGES = { ko: '한국어', en: 'English', ja: '日本語', 'zh-CN': '简体中文' };
const CODES = Object.keys(LANGUAGES);

// 저마다 우리말, 영어, 일본어, 중국어 간체 차례다. {} 자리에는 숫자나 이름이 들어간다
export const WORDS = {
  // ─────────────────────────── 메뉴. 고르는 설정의 이름은 settings.js와 같다
  today: ['오늘 {} 토큰', '{} tokens today', '今日は{}トークン', '今天用了 {} token'],
  pin: ['말풍선 숫자', 'Number in Bubble', '吹き出しの数字', '气泡数字'],
  always: ['항상 보기', 'Always Show', '常に表示', '始终显示'],
  hover: ['마우스를 올렸을 때만', 'Only on Hover', 'マウスを重ねたときだけ', '仅在鼠标悬停时'],
  low: ['말풍선 위치', 'Bubble Position', '吹き出しの位置', '气泡位置'],
  above: ['모닥불 위', 'Above the Fire', '焚き火の上', '篝火上方'],
  below: ['모닥불 아래', 'Below the Fire', '焚き火の下', '篝火下方'],
  bar: ['메뉴 막대 숫자', 'Number in Menu Bar', 'メニューバーの数字', '菜单栏数字'],
  on: ['보이기', 'Show', '表示', '显示'],
  off: ['숨기기', 'Hide', '非表示', '隐藏'],
  size: ['크기', 'Size', 'サイズ', '大小'],
  small: ['작게', 'Small', '小', '小'],
  medium: ['보통', 'Medium', '中', '中'],
  large: ['크게', 'Large', '大', '大'],
  largest: ['최대', 'Extra Large', '特大', '特大'],
  speeds: ['토큰 속도 기준', 'Token Speed Settings', 'トークン速度の設定', 'Token 速度设置'],
  scene: ['장면 미리 보기', 'Preview a Scene', '場面のプレビュー', '预览场景'],
  big: ['가장 큰 불', 'Biggest Fire', '一番大きな火', '最大的火'],
  dragon: ['용', 'Dragon', '龍', '龙'],
  phoenix: ['불사조', 'Phoenix', '不死鳥', '凤凰'],
  out: [
    '5시간 쉬어서 꺼진 불',
    'Fire Gone Out (Idle for 5 Hours)',
    '5時間休んで消えた火',
    '闲置 5 小时后熄灭的火',
  ],
  ash: [
    '한도를 다 써서 남은 재',
    'Ashes (Usage Limit Reached)',
    '利用上限を使い切って残った灰',
    '用完额度后留下的灰烬',
  ],
  language: ['언어 (Language)', 'Language', '言語 (Language)', '语言 (Language)'], // 모르는 말로 바뀌었어도 찾을 수 있게
  auto: ['컴퓨터와 같게', 'System Default', 'パソコンと同じ', '跟随系统'],
  login: ['로그인할 때 자동으로 켜기', 'Start at Login', 'ログイン時に自動で起動', '登录时自动启动'],
  news: [
    '새 버전 확인 (지금 {})',
    'Check for New Version (Current: {})',
    '新しいバージョンを確認（現在 {}）',
    '检查新版本（当前 {}）',
  ],
  show: ['모닥불 보이기', 'Show Campfire', '焚き火を表示', '显示篝火'],
  hide: ['모닥불 숨기기', 'Hide Campfire', '焚き火を隠す', '隐藏篝火'],
  quit: ['종료', 'Quit', '終了', '退出'],

  // ─────────────────────────── 모닥불 창
  fire: [
    '토큰 속도에 따라 타는 픽셀 모닥불',
    'A pixel campfire that burns with the token speed',
    'トークンの速さに合わせて燃えるドット絵の焚き火',
    '随 token 速度燃烧的像素篝火',
  ],
  empty: [
    '아직 AI가 일한 기록이 없어요',
    'No AI activity yet',
    'まだAIの記録がありません',
    '还没有 AI 工作记录',
  ],
  unread: ['기록을 읽지 못했어요', "Couldn't read the logs", '記録を読めません', '无法读取记录'],

  // ─────────────────────────── '토큰 속도 기준' 창
  stage: [
    '정한 속도에서 나오는 가장 큰 불, 용, 불사조',
    'The biggest fire, the dragon and the phoenix at the speeds you set',
    '設定した速さで現れる一番大きな火、龍、不死鳥',
    '在设定的速度下出现的最大的火、龙和凤凰',
  ],
  slower: ['{} 속도 낮추기', 'Lower the speed: {}', '{}の速さを下げる', '降低{}的速度'],
  faster: ['{} 속도 높이기', 'Raise the speed: {}', '{}の速さを上げる', '提高{}的速度'],
  usual: ['기본값 {}토큰/초', 'Default: {} tokens/s', 'デフォルト {}トークン/秒', '默认 {} token/秒'],
  rate: ['초당 {}토큰', '{} tokens per second', '1秒に{}トークン', '每秒 {} 个 token'],
  grows: [
    '불은 속도에 비례해 커지고, 정한 속도에서 가장 커요.',
    'The fire grows with the speed and is biggest at the speed you set.',
    '火は速さに比例して大きくなり、設定した速さで一番大きくなります。',
    '火的大小与速度成正比，到设定的速度时最大。',
  ],
  average: [
    '용과 불사조는 최근 20초 평균이 정한 속도를 넘으면 나와요.',
    'The dragon and phoenix appear when the 20-second average passes their speeds.',
    '龍と不死鳥は、直近20秒の平均が設定した速さを超えると現れます。',
    '最近 20 秒的平均速度超过设定值时，龙和凤凰就会出现。',
  ],
  beasts: ['용과 불사조로 변하기', 'Turn into a dragon or a phoenix', '龍や不死鳥に変わる', '变成龙或凤凰'],
  reset: ['기본값으로', 'Restore Defaults', 'デフォルトに戻す', '恢复默认'],
  range: [
    '{}에서 {} 사이로 정할 수 있어요.',
    'You can set a speed from {} to {}.',
    '{}から{}までの数字で設定できます。',
    '可以设为 {} 到 {} 之间的数字。',
  ],
  hidden: [
    '이 기준이면 불사조가 먼저 나와서 용은 나오지 않아요.',
    'With these speeds the phoenix comes first, so the dragon never appears.',
    'この設定では不死鳥が先に現れるので、龍は現れません。',
    '按这个设置，凤凰会先出现，龙就不会出现了。',
  ],

  // ─────────────────────────── 그 창을 쓸 때 맥의 화면 맨 위에 나오는 메뉴. 영어, 일본어, 중국어는 애플이 쓰는 말이다
  close: ['창 닫기', 'Close Window', 'ウインドウを閉じる', '关闭窗口'],
  edit: ['편집', 'Edit', '編集', '编辑'],
  undo: ['실행 취소', 'Undo', '取り消す', '撤销'],
  redo: ['다시 실행', 'Redo', 'やり直す', '重做'],
  cut: ['오려두기', 'Cut', 'カット', '剪切'],
  copy: ['복사하기', 'Copy', 'コピー', '拷贝'],
  paste: ['붙여넣기', 'Paste', 'ペースト', '粘贴'],
  selectAll: ['전체 선택', 'Select All', 'すべてを選択', '全选'],
};

/** 그 말로 적어 주는 함수를 만든다. 이름 뒤에 준 값들은 {} 자리에 차례로 들어간다 */
export function speaker(language) {
  const at = CODES.indexOf(language);
  return (name, ...values) => WORDS[name][at].replaceAll('{}', () => values.shift());
}

// 컴퓨터가 알려 주는 언어의 이름(ko-KR, zh-Hans-CN …)이 어느 말인지. 중국어 번체(zh-Hant, zh-TW, zh-HK)는 간체가 아니다
const TAGS = { ko: /^ko\b/, en: /^en\b/, ja: /^ja\b/, 'zh-CN': /^zh(-(Hans|CN|SG)\b|$)/ };

/** 화면에 보일 말. 메뉴에서 고른 것이 없으면(auto) 컴퓨터의 언어들 가운데 할 줄 아는 첫 번째 말이고, 하나도 없으면 영어다 */
export function languageOf(chosen, computer) {
  if (chosen !== 'auto') return chosen;
  return computer.map(tag => CODES.find(code => TAGS[code].test(tag))).find(Boolean) ?? 'en';
}
