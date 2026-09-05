import { Request, Response, NextFunction } from 'express'
import { logger } from '../utils/logger'

// Lỗi MySQL do CHÍNH INPUT của client gây ra (không phải lỗi hệ thống) — trước đây rơi thẳng vào
// nhánh 500 "Lỗi server nội bộ" phía dưới, vd: nhập tiêu đề/nội dung dài hơn giới hạn cột (vd
// VARCHAR(200)) làm cả API trả 500 thay vì báo rõ "dữ liệu quá dài" cho client sửa. Phát hiện khi
// test biên (title 10.000 ký tự) qua API thật. Chỉ liệt kê lỗi rõ ràng do input sai định dạng/kích
// thước — không map lỗi lạ để tránh che giấu lỗi hệ thống thật đằng sau exception.
const CLIENT_INPUT_DB_ERRORS: Record<string, string> = {
  ER_DATA_TOO_LONG: 'Dữ liệu nhập vào quá dài. Vui lòng rút ngắn lại.',
  WARN_DATA_TRUNCATED: 'Dữ liệu nhập vào không hợp lệ.',
  ER_TRUNCATED_WRONG_VALUE: 'Dữ liệu nhập vào không đúng định dạng.',
  ER_TRUNCATED_WRONG_VALUE_FOR_FIELD: 'Dữ liệu nhập vào không đúng định dạng.',
  ER_DUP_ENTRY: 'Dữ liệu này đã tồn tại.',
  ER_BAD_NULL_ERROR: 'Thiếu thông tin bắt buộc.',
  ER_NO_REFERENCED_ROW: 'Dữ liệu tham chiếu không tồn tại.',
  ER_NO_REFERENCED_ROW_2: 'Dữ liệu tham chiếu không tồn tại.',
  ER_ROW_IS_REFERENCED: 'Không thể xoá vì dữ liệu đang được sử dụng ở nơi khác.',
  ER_ROW_IS_REFERENCED_2: 'Không thể xoá vì dữ liệu đang được sử dụng ở nơi khác.',
}

export function errorHandler(err: Error & { code?: string }, _req: Request, res: Response, _next: NextFunction): void {
  logger.error(err.message, err.stack)
  const friendlyMessage = err.code ? CLIENT_INPUT_DB_ERRORS[err.code] : undefined
  if (friendlyMessage) {
    res.status(400).json({ success: false, error: friendlyMessage })
    return
  }
  res.status(500).json({ success: false, error: 'Lỗi server nội bộ' })
}
