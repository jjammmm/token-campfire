// 코드 검사 규칙 (npm run check). 모양은 Prettier가 맞추니, 여기서는 실수와 읽기 어려운 버릇만 잡는다.

const mistakes = [
  'constructor-super',
  'for-direction',
  'getter-return',
  'no-async-promise-executor',
  'no-class-assign',
  'no-compare-neg-zero',
  'no-cond-assign',
  'no-const-assign',
  'no-constant-binary-expression',
  'no-constant-condition',
  'no-control-regex',
  'no-debugger',
  'no-dupe-args',
  'no-dupe-class-members',
  'no-dupe-else-if',
  'no-dupe-keys',
  'no-duplicate-case',
  'no-duplicate-imports',
  'no-empty',
  'no-empty-pattern',
  'no-ex-assign',
  'no-fallthrough',
  'no-func-assign',
  'no-global-assign',
  'no-import-assign',
  'no-invalid-regexp',
  'no-irregular-whitespace',
  'no-loss-of-precision',
  'no-promise-executor-return',
  'no-redeclare',
  'no-self-assign',
  'no-self-compare',
  'no-shadow',
  'no-shadow-restricted-names',
  'no-sparse-arrays',
  'no-this-before-super',
  'no-undef',
  'no-unreachable',
  'no-unsafe-finally',
  'no-unsafe-optional-chaining',
  'no-unused-expressions',
  'no-unused-vars',
  'no-use-before-define',
  'no-useless-assignment',
  'no-useless-catch',
  'no-useless-escape',
  'use-isnan',
  'valid-typeof',
];

const rules = {
  ...Object.fromEntries(mistakes.map(name => [name, 'error'])),
  eqeqeq: 'error',
  'no-promise-executor-return': ['error', { allowVoid: true }],
  'no-shadow': ['error', { hoist: 'functions' }],
  'no-use-before-define': ['error', { functions: false, variables: false }],
  'no-var': 'error',
  'object-shorthand': 'error',
  'one-var': ['error', 'never'],
  'prefer-const': ['error', { destructuring: 'all' }],
  'prefer-template': 'error',
};

const names = list => Object.fromEntries(list.split(' ').map(name => [name, 'readonly']));
const both = names('console performance setTimeout clearTimeout setInterval clearInterval URL Buffer');
const node = { ...both, ...names('process') };
const browser = {
  ...both,
  ...names('window document location navigator localStorage matchMedia devicePixelRatio'),
  ...names('ImageData ResizeObserver getComputedStyle'),
};

export default [
  { ignores: ['node_modules/', 'dist/'] },
  { files: ['**/*.{js,mjs}'], languageOptions: { globals: node }, rules },
  {
    files: ['app/**/*.js', 'preview/**/*.js'],
    ignores: ['app/watch.js'],
    languageOptions: { globals: browser },
  },
  {
    // 화면에 보이는 말은 한 파일에 모아 두어야 네 말로 보일 수 있다
    files: ['app/**/*.js', 'system/*.js'],
    ignores: ['app/words.js'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...['Literal[value=/[가-힣]/]', 'TemplateElement[value.raw=/[가-힣]/]'].map(selector => ({
          selector,
          message: '화면에 보이는 말은 app/words.js에 적는다',
        })),
      ],
    },
  },
  {
    files: ['**/*.cjs'],
    languageOptions: { sourceType: 'commonjs', globals: { ...node, ...names('require') } },
    rules,
  },
];
