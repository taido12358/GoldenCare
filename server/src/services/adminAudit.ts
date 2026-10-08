import { query } from '../config/db'
import { logger } from '../utils/logger'

/**
 * Ghi nhật ký thao tác/đăng nhập của admin vào bảng `admin_audit_log` (migration 020). Không bao giờ
 * chứa mật khẩu hay token. Lỗi ghi log không được làm hỏng request → nuốt lỗi, chỉ log cảnh báo.
 */
export type AdminAuditEvent =
  | 'login_ok' | 'login_failed' | 'login_blocked' | 'logout'
  | 'user_lock' | 'user_unlock' | 'write_denied'

export function auditAdmin(event: AdminAuditEvent, ip: string, detail?: string): void {
  void query(
    'INSERT INTO admin_audit_log (event, ip, detail) VALUES (?, ?, ?)',
    [event, ip.slice(0, 64), detail ? detail.slice(0, 255) : null],
  ).catch(err => logger.warn(`admin_audit_log: không ghi được (${(err as Error).message})`))
}
