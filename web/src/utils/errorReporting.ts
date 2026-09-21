/**
 * Điểm tập trung báo lỗi runtime của web. Hiện chỉ ghi console; khi có tài khoản Sentry/GlitchTip
 * thì chỉ cần gọi SDK tại đây (mọi nơi khác — ErrorBoundary, unhandledrejection — đã đi qua hàm này).
 */
export function reportError(error: unknown, context: string): void {
  // eslint-disable-next-line no-console
  console.error(`[${context}]`, error)
}

/** Bắt lỗi ngoài React (promise reject không ai catch, lỗi script) — ErrorBoundary không thấy các lỗi này. */
export function installGlobalErrorHandlers(): void {
  window.addEventListener('unhandledrejection', e => reportError(e.reason, 'unhandledrejection'))
  window.addEventListener('error', e => reportError(e.error ?? e.message, 'window.error'))
}
