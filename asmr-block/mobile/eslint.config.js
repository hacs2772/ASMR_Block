// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // 화면 글자는 @/components/AppText의 Text로 (한글을 낱말 단위로 줄바꿈)
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/components/AppText.tsx'],
    rules: {
      'no-restricted-imports': ['error', {
        paths: [{ name: 'react-native', importNames: ['Text'], message: "글자는 '@/components/AppText'의 Text를 쓰세요 (한글 낱말 단위 줄바꿈)." }],
      }],
    },
  },
  {
    // scripts/ (앱 아이콘 만들기 등)는 앱이 아니라 Node로 실행하는 파일 → __dirname·require 등을 앎
    files: ['scripts/**/*.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { __dirname: 'readonly', __filename: 'readonly', require: 'readonly', module: 'writable', process: 'readonly', console: 'readonly' },
    },
  },
]);
