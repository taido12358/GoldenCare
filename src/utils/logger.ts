/* eslint-disable no-console */
/**
 * Logger wrapper — thay cho `console.log` trực tiếp (theo quy ước CLAUDE.md).
 *
 * - `debug` / `info` / `warn`: chỉ in trong môi trường dev (__DEV__), bị loại bỏ
 *   khỏi bản production để không lộ thông tin và không tốn hiệu năng.
 * - `error`: luôn ghi; ở production nên được nối vào Sentry (TODO khi tích hợp).
 */
export const logger = {
  debug: (...args: unknown[]): void => {
    if (__DEV__) {
      console.log('[DEBUG]', ...args);
    }
  },
  info: (...args: unknown[]): void => {
    if (__DEV__) {
      console.info('[INFO]', ...args);
    }
  },
  warn: (...args: unknown[]): void => {
    if (__DEV__) {
      console.warn('[WARN]', ...args);
    }
  },
  error: (...args: unknown[]): void => {
    console.error('[ERROR]', ...args);
    // TODO: forward sang Sentry khi tích hợp (ENV.SENTRY_DSN).
  },
};
