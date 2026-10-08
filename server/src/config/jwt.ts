// Nếu JWT_SECRET không được set (.env thiếu/quên khi deploy), KHÔNG được rơi về một chuỗi
// mặc định nằm sẵn trong source code — bất kỳ ai đọc được repo cũng giả mạo được token của
// mọi user/role. Thà server không khởi động được còn hơn chạy với secret công khai.
if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET chưa được cấu hình trong .env — server từ chối khởi động để tránh ký token bằng secret mặc định.')
}

export const JWT_SECRET = process.env.JWT_SECRET

// Secret RIÊNG cho refresh token — trước đây dùng JWT_SECRET + '_refresh' nên lộ JWT_SECRET là lộ luôn
// cả hai. Đặt REFRESH_TOKEN_SECRET riêng trong .env; nếu chưa đặt thì rơi về giá trị dẫn xuất cũ (để
// không làm mất phiên hiện có), config/env.ts cảnh báo ở production.
export const REFRESH_SECRET = process.env.REFRESH_TOKEN_SECRET || JWT_SECRET + '_refresh'
