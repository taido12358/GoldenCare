/**
 * Tạo giá trị ADMIN_PASSWORD_HASH từ mật khẩu admin.
 *
 *   npm run admin:hash            (dev)   |  npm run admin:hash:prod   (đã build, dùng trong container)
 *
 * Mật khẩu đọc từ STDIN (KHÔNG truyền qua tham số dòng lệnh để không lọt vào lịch sử shell / danh
 * sách tiến trình):
 *   printf '%s' 'mat-khau-cua-ban' | npm run admin:hash
 * Ra 1 dòng `scrypt:N:r:p:salt:hash` → dán vào ADMIN_PASSWORD_HASH trong .env (không cần ngoặc kép).
 */
import { hashAdminPassword } from '../config/adminAuth'

const MIN_LENGTH = 12

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = []
  for await (const c of process.stdin) chunks.push(c as Buffer)
  return Buffer.concat(chunks).toString('utf8').replace(/\r?\n$/, '')
}

async function main(): Promise<void> {
  if (process.stdin.isTTY) {
    console.error('Nhập mật khẩu qua STDIN, ví dụ:  printf \'%s\' \'mat-khau\' | npm run admin:hash')
    process.exit(1)
  }
  const password = await readStdin()
  if (password.length < MIN_LENGTH) {
    console.error(`Mật khẩu quá ngắn (tối thiểu ${MIN_LENGTH} ký tự).`)
    process.exit(1)
  }
  if (password.length > 200) {
    console.error('Mật khẩu quá dài (tối đa 200 ký tự).')
    process.exit(1)
  }
  console.log(await hashAdminPassword(password))
}

main().catch(err => { console.error(err); process.exit(1) })
