module.exports = {
  root: true,
  env: {browser: true, es2021: true, node: true},
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:react/recommended',
    'plugin:react-hooks/recommended',
  ],
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
    ecmaFeatures: {jsx: true},
  },
  plugins: ['@typescript-eslint', 'react'],
  settings: {
    react: {version: 'detect'},
  },
  rules: {
    // Vite dùng JSX transform mới (react-jsx) — không cần import React vào scope.
    'react/react-in-jsx-scope': 'off',
    // Props đã được kiểm tra bằng TypeScript, không cần prop-types runtime.
    'react/prop-types': 'off',
    // Dấu " trong text hiển thị (VD: trích dẫn lời chúc) là hợp lệ, không cần escape thành &quot;.
    'react/no-unescaped-entities': 'off',
    '@typescript-eslint/no-explicit-any': 'error',
    '@typescript-eslint/no-unused-vars': ['warn', {argsIgnorePattern: '^_'}],
    'no-console': 'warn',
  },
  ignorePatterns: ['dist', 'node_modules'],
};
