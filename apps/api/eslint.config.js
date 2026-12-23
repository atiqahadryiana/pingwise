const eslint = require('@eslint/js');
const tsParser = require('@typescript-eslint/parser');
const tsPlugin = require('@typescript-eslint/eslint-plugin');

module.exports = [
  {
    ignores: ['dist/**', 'coverage/**'],
  },
  {
    files: ['**/*.ts'],
    languageOptions: {
      parser: tsParser,
      parserOptions: { project: './tsconfig.json' },
    },
    plugins: { '@typescript-eslint': tsPlugin },
    rules: {
      ...tsPlugin.configs.strict.rules,
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/explicit-function-return-type': 'error',
    },
  },
  {
    files: [
      'src/app.module.ts',
      'src/endpoints/endpoints.module.ts',
      'src/execution/execution.module.ts',
      'src/runs/runs.module.ts',
      'src/assertions/assertions.module.ts',
      'src/security/security.module.ts',
    ],
    rules: {
      '@typescript-eslint/no-extraneous-class': 'off',
    },
  },
];
