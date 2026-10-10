import mysql from 'mysql2/promise'
import dotenv from 'dotenv'
import { buildDemoPlan, DEMO_ID_PREFIX, DEMO_EMAIL_DOMAIN } from './demoWeekPlan'

dotenv.config()

// DỮ LIỆU DEMO (dev/QA/chụp màn hình): 48 tài khoản gói Free + 1 tuần hoạt động giả lập.
// KHÔNG phải số liệu người dùng thật — không đưa vào báo cáo/số liệu như người dùng thật.
//
//   npm run seed:demo-week                 → in tóm tắt kế hoạch (không ghi gì)
//   npm run seed:demo-week -- --yes        → ghi vào DB đang cấu hình trong .env
//   npm run seed:demo-week -- --remove --yes → xoá sạch dữ liệu demo (theo tiền tố id)
//
// Khi NODE_ENV=production phải đặt thêm ALLOW_DEMO_SEED_IN_PRODUCTION=yes. Mọi id bắt đầu bằng `dd000000-`,
// nên trang admin gắn nhãn "Demo", cho lọc, và loại khỏi số liệu tổng quan (`id NOT LIKE 'dd000000-%'`).
// Trên VPS (đã deploy): docker compose … exec -T -e ALLOW_DEMO_SEED_IN_PRODUCTION=yes api node dist/scripts/seedDemoWeek.js --yes

const FREE_STORAGE_BYTES = 500 * 1024 ** 2 // = PLAN_META.free.storage (routes/subscription.ts)
const LIKE = `${DEMO_ID_PREFIX}%`

async function main() {
  // Production chỉ chạy khi chủ hệ thống chủ động xác nhận bằng biến môi trường. Dữ liệu demo luôn tự phân biệt được:
  // id `dd000000-…`, email đuôi demo, nhãn "Demo" + bộ lọc ở trang admin, và bị LOẠI khỏi số liệu tổng quan.
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_SEED_IN_PRODUCTION !== 'yes') {
    throw new Error(
      'Đang ở NODE_ENV=production: dữ liệu demo chỉ được ghi khi đặt ALLOW_DEMO_SEED_IN_PRODUCTION=yes ' +
      '(nhớ sao lưu DB trước; gỡ bằng --remove --yes).',
    )
  }
  const args = new Set(process.argv.slice(2))
  const yes = args.has('--yes')
  const remove = args.has('--remove')

  const plan = buildDemoPlan()
  const summary = `${plan.users.length} tài khoản (${DEMO_EMAIL_DOMAIN}), ${plan.memories.length} kỷ niệm / ` +
    `${plan.memories.reduce((s, m) => s + m.photos.length, 0)} ảnh, ${plan.events.length} sự kiện, ` +
    `${plan.health.length} bản ghi sức khoẻ, ${plan.visits.length} lượt truy cập`
  const target = `${process.env.DB_HOST || '127.0.0.1'}:${process.env.DB_PORT || '3306'}/${process.env.DB_NAME || 'golden_memories'}`
  console.log(`${remove ? 'XOÁ' : 'GHI'} dữ liệu demo → ${target}\n  ${summary}`)
  if (!yes) { console.log('Chưa ghi gì. Thêm --yes để thực hiện.'); return }

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'golden_memories',
    charset: 'utf8mb4',
  })
  try {
    await conn.beginTransaction()
    // Xoá trước (theo thứ tự khoá ngoại) — cũng làm cho việc ghi lại là idempotent.
    await conn.query('DELETE FROM visit_logs WHERE user_id LIKE ?', [LIKE])
    await conn.query('DELETE FROM health_records WHERE user_id LIKE ?', [LIKE])
    await conn.query('DELETE FROM photos WHERE id LIKE ?', [LIKE])
    await conn.query('DELETE FROM memories WHERE id LIKE ?', [LIKE])
    await conn.query('DELETE FROM calendar_events WHERE id LIKE ?', [LIKE])
    await conn.query('DELETE FROM subscriptions WHERE id LIKE ?', [LIKE])
    await conn.query('DELETE FROM group_members WHERE id LIKE ?', [LIKE])
    await conn.query('DELETE FROM family_members WHERE id LIKE ?', [LIKE])
    await conn.query('DELETE FROM families WHERE id LIKE ?', [LIKE])
    await conn.query('DELETE FROM family_groups WHERE id LIKE ?', [LIKE])
    await conn.query('DELETE FROM users WHERE id LIKE ?', [LIKE])

    if (!remove) {
      const U = plan.users
      await conn.query(
        'INSERT INTO users (id, name, email, role, font_size, birth_date, gender, created_at, last_active_at) VALUES ?',
        [U.map(u => [u.id, u.name, u.email, u.role, u.font_size, u.birth_date, u.gender, u.created_at, u.last_active_at])],
      )
      await conn.query(
        "INSERT INTO family_groups (id, name, invite_code, subscription_plan, subscription_owner_id, created_at) VALUES ?",
        [U.map(u => [u.groupId, u.familyName, u.groupInviteCode, 'free', u.id, u.created_at])],
      )
      await conn.query(
        "INSERT INTO families (id, name, invite_code, subscription_plan, created_by, family_group_id, created_at) VALUES ?",
        [U.map(u => [u.familyId, u.familyName, u.inviteCode, 'free', u.id, u.groupId, u.created_at])],
      )
      await conn.query(
        "INSERT INTO family_members (id, family_id, user_id, role, joined_at) VALUES ?",
        [U.map((u, i) => [`${DEMO_ID_PREFIX}0004-4000-8000-${String(i + 1).padStart(12, '0')}`, u.familyId, u.id, 'admin', u.created_at])],
      )
      await conn.query(
        "INSERT INTO group_members (id, group_id, user_id, role, joined_at) VALUES ?",
        [U.map((u, i) => [`${DEMO_ID_PREFIX}0005-4000-8000-${String(i + 1).padStart(12, '0')}`, u.groupId, u.id, 'group_admin', u.created_at])],
      )
      await conn.query(
        "INSERT INTO subscriptions (id, family_id, plan, storage_used_bytes, storage_limit_bytes) VALUES ?",
        [U.map((u, i) => [`${DEMO_ID_PREFIX}0006-4000-8000-${String(i + 1).padStart(12, '0')}`, u.familyId, 'free', 0, FREE_STORAGE_BYTES])],
      )

      const groupOf = new Map(U.map(u => [u.familyId, u.groupId]))
      if (plan.memories.length) {
        await conn.query(
          "INSERT INTO memories (id, family_id, title, description, event_date, cover_photo_url, created_by, visibility_scope, family_group_id, created_at) VALUES ?",
          [plan.memories.map(m => [m.id, m.family_id, m.title, m.description, m.event_date, m.photos[0]?.url ?? null, m.created_by, 'family', groupOf.get(m.family_id), m.created_at])],
        )
        const photos = plan.memories.flatMap(m => m.photos.map(p => [p.id, m.id, p.url, p.url, 0, null, m.created_by, p.created_at]))
        if (photos.length) {
          await conn.query('INSERT INTO photos (id, memory_id, original_url, thumbnail_url, file_size_bytes, taken_at, uploaded_by, created_at) VALUES ?', [photos])
        }
      }
      if (plan.events.length) {
        await conn.query(
          "INSERT INTO calendar_events (id, family_id, title, event_type, solar_date, recurrence, remind_days_before, created_by, visibility_scope, family_group_id, created_at) VALUES ?",
          [plan.events.map(e => [e.id, e.family_id, e.title, e.event_type, e.solar_date, 'yearly', 3, e.created_by, 'family', groupOf.get(e.family_id), e.created_at])],
        )
      }
      if (plan.health.length) {
        await conn.query(
          'INSERT INTO health_records (id, user_id, record_date, steps, step_goal, water_intake_ml, water_goal_ml, weight_kg) VALUES ?',
          [plan.health.map(h => [h.id, h.user_id, h.record_date, h.steps, h.step_goal, h.water_intake_ml, h.water_goal_ml, h.weight_kg])],
        )
      }
      if (plan.visits.length) {
        await conn.query(
          "INSERT INTO visit_logs (user_id, platform, kind, path, created_at) VALUES ?",
          [plan.visits.map(v => [v.user_id, 'web', v.kind, v.path, v.created_at])],
        )
      }
    }
    await conn.commit()
    console.log(remove ? '✅ Đã xoá dữ liệu demo.' : '✅ Đã ghi dữ liệu demo.')
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    await conn.end()
  }
}

main().catch(err => { console.error(err instanceof Error ? err.message : err); process.exit(1) })
