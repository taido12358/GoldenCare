/**
 * Xoá toàn bộ dữ liệu cây dòng họ của MỘT dòng họ (đường lui, TASK-051). AN TOÀN MẶC ĐỊNH: chỉ ĐẾM, không xoá.
 *
 *   # xem sẽ xoá gì
 *   npx ts-node --transpile-only src/scripts/purgeFamilyTree.ts <family_group_id>
 *   # xoá thật — cần: cờ --execute, nhập lại đúng id qua --confirm, và một file sao lưu mới (≤ 24 giờ, không rỗng):
 *   npx ts-node --transpile-only src/scripts/purgeFamilyTree.ts <family_group_id> --execute --confirm <family_group_id> --backup /var/backups/goldencare/db-YYYYMMDD-HHMMSS.sql.gz
 *
 * Chạy `bash server/scripts/backup.sh` TRƯỚC khi xoá. Khôi phục = nạp lại bản sao lưu (docs/workflow/restore.md).
 * Tắt cờ FAMILY_TREE_ENABLED=0 là cách gỡ tính năng KHÔNG mất dữ liệu — script này chỉ dùng khi chủ dòng họ yêu cầu xoá.
 */
import fs from 'fs'
import dotenv from 'dotenv'
dotenv.config()

function arg(name: string): string | undefined { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : undefined }

async function main(): Promise<void> {
  const gid = process.argv[2]
  if (!gid || gid.startsWith('--')) { console.error('Thiếu family_group_id. Xem hướng dẫn ở đầu file.'); process.exit(2) }
  const { query } = await import('../config/db')
  const { countFamilyTree, purgeFamilyTree } = await import('../services/familyTree/purge')

  const group = await query<{ name: string }>('SELECT name FROM family_groups WHERE id=?', [gid])
  if (!group.length) { console.error('Không có dòng họ này.'); process.exit(1) }
  const counts = await countFamilyTree(gid, (sql, params) => query(sql, params))
  console.log(`Dòng họ: ${group[0].name} (${gid})`)
  console.log('Sẽ xoá:', JSON.stringify(counts))

  if (!process.argv.includes('--execute')) { console.log('Chưa xoá gì (chế độ xem). Thêm --execute --confirm <id> --backup <file> để xoá thật.'); process.exit(0) }
  if (arg('--confirm') !== gid) { console.error('Từ chối: --confirm phải đúng bằng family_group_id.'); process.exit(1) }
  const backup = arg('--backup')
  if (!backup || !fs.existsSync(backup)) { console.error('Từ chối: cần --backup trỏ tới file sao lưu có thật (chạy server/scripts/backup.sh trước).'); process.exit(1) }
  const st = fs.statSync(backup)
  if (st.size < 1024 || Date.now() - st.mtimeMs > 24 * 3600_000) { console.error('Từ chối: file sao lưu rỗng hoặc cũ hơn 24 giờ.'); process.exit(1) }

  const done = await purgeFamilyTree(gid)
  console.log('Đã xoá:', JSON.stringify(done))
  process.exit(0)
}
main().catch(e => { console.error('LỖI:', e.message); process.exit(1) })
