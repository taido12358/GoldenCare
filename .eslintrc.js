module.exports = {
  root: true,
  extends: '@react-native',
  rules: {
    // Cấm console trực tiếp — dùng src/utils/logger.ts thay thế.
    'no-console': 'warn',
  },
};
