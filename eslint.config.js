import js from '@eslint/js'
import globals from 'globals'

export default [
  { ignores: ['data/**', '.next/**'] },
  js.configs.recommended,
  {
    files: [
      'server.js',
      'test.js',
      'eslint.config.js',
      'examples/**/*.js',
      'backend/**/*.js',
      'tests/**/*.js',
      'scripts/**/*.js',
      'next.config.mjs',
    ],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['app/**/*.jsx'],
    languageOptions: { globals: globals.browser, parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: { 'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z]' }] },
  },
  { files: ['app/**/*.js'], languageOptions: { globals: globals.browser } },
]
