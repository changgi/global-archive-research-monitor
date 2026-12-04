import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      // 선택적 모듈(네이티브 드라이버·도구)을 require()로 지연 로드하는 코드가 있어 허용
      '@typescript-eslint/no-require-imports': 'off',
      // 선택적 import 가드용 빈 catch 블록은 허용
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-console': ['warn', { allow: ['error', 'warn', 'log'] }],
      'prefer-const': 'error',
      'no-var': 'error',
      'eqeqeq': ['error', 'always'],
    },
    ignores: ['dist/', 'node_modules/', 'data/', '*.js'],
  }
);
