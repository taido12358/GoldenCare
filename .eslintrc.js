module.exports = {
  root: true,
  extends: '@react-native',
  // server/ và web/ là 2 module riêng, có tsconfig + eslint config (nếu có) của chính chúng —
  // config React Native gốc ở đây không hiểu TS project của chúng nên parse sai (từng báo lỗi ảo).
  ignorePatterns: ['server/', 'web/', 'android/', 'ios/'],
  rules: {
    // Cấm console trực tiếp — dùng src/utils/logger.ts thay thế.
    'no-console': 'warn',
  },
};
