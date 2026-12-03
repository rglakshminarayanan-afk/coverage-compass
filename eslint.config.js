import js from '@eslint/js'
import globals from 'globals'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import prettier from 'eslint-config-prettier'

const reactFiles = ['src/**/*.{js,jsx}']

export default [
  { ignores: ['dist', 'coverage', 'reports', 'playwright-report', 'test-results'] },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  { files: reactFiles, ...react.configs.flat.recommended },
  { files: reactFiles, ...react.configs.flat['jsx-runtime'] },
  { files: reactFiles, ...jsxA11y.flatConfigs.recommended },
  {
    files: reactFiles,
    plugins: { 'react-hooks': reactHooks },
    settings: { react: { version: 'detect' } },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react/prop-types': 'off',
    },
  },
  // Must stay last: turns off rules that would fight Prettier
  prettier,
]
