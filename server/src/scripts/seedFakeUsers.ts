import mysql from 'mysql2/promise'
import fs from 'fs'
import path from 'path'
import dotenv from 'dotenv'
import { randomUUID } from 'crypto'

dotenv.config()

// Sinh liên tục các tài khoản người dùng giả lập (dev/test only) — mỗi lần chạy
// thêm một lô 10-20 user mới, không đụng tới lô trước đó (state lưu ở STATE_FILE).
// Không được chạy khi NODE_ENV=production (giống seed.ts, dữ liệu có OTP dev cố định).

const STATE_FILE = path.join(__dirname, '../../seeds/.fake_users_state.json')

const HO = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Ngô', 'Dương', 'Lý']
const TEN_DEM_NAM = ['Văn', 'Hữu', 'Đức', 'Minh', 'Quốc', 'Thành', 'Công', 'Xuân', 'Tuấn']
const TEN_DEM_NU = ['Thị', 'Ngọc', 'Thu', 'Kim', 'Hồng', 'Thanh', 'Diệu', 'Mai', 'Bích']
const TEN_NAM = ['Bình', 'Dũng', 'Hùng', 'Nam', 'Sơn', 'Long', 'Phong', 'Khánh', 'Đạt', 'Hải', 'Tuấn', 'Anh', 'Bảo', 'Duy']
const TEN_NU = ['Hoa', 'Lan', 'Mai', 'Hương', 'Linh', 'Trang', 'Yến', 'Nhung', 'Loan', 'Hạnh', 'Anh', 'Thảo', 'Ngân', 'Vy']

interface FakeUserState {
  batch: number
  nextPhoneSeq: number
}

function loadState(): FakeUserState {
  if (fs.existsSync(STATE_FILE)) {
    return JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'))
  }
  return { batch: 0, nextPhoneSeq: 1 }
}

function saveState(state: FakeUserState) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true })
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2))
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function randomName(gender: 'nam' | 'nu'): string {
  const ho = pick(HO)
  const dem = gender === 'nam' ? pick(TEN_DEM_NAM) : pick(TEN_DEM_NU)
  const ten = gender === 'nam' ? pick(TEN_NAM) : pick(TEN_NU)
  return `${ho} ${dem} ${ten}`
}

type FakeRole = 'grandchild' | 'parent' | 'elder'

function randomBirthDate(role: FakeRole): string {
  const now = new Date()
  const age = role === 'elder' ? 65 + Math.floor(Math.random() * 20)
    : role === 'parent' ? 40 + Math.floor(Math.random() * 20)
    : 18 + Math.floor(Math.random() * 22)
  const year = now.getFullYear() - age
  const month = 1 + Math.floor(Math.random() * 12)
  const day = 1 + Math.floor(Math.random() * 28)
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

async function seedFakeUsers(batchSize: number) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Từ chối tạo user giả lập khi NODE_ENV=production.')
  }

  const state = loadState()
  state.batch += 1

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'golden_memories',
    charset: 'utf8mb4',
  })

  console.log(`🌱 Lô #${state.batch}: đang tạo ${batchSize} user giả lập...`)

  const familyId = `fam-fake-${state.batch}`
  const users: { id: string; phone: string; name: string; role: FakeRole }[] = []

  for (let i = 0; i < batchSize; i++) {
    const r = Math.random()
    const role: FakeRole = r < 0.3 ? 'elder' : r < 0.5 ? 'parent' : 'grandchild'
    const gender: 'nam' | 'nu' = Math.random() < 0.5 ? 'nam' : 'nu'
    const phoneSeq = state.nextPhoneSeq++
    const phone = `09${String(20000000 + phoneSeq).padStart(8, '0')}`
    users.push({
      id: randomUUID(),
      phone,
      name: randomName(gender),
      role,
    })
  }

  for (const u of users) {
    await conn.query(
      `INSERT INTO users (id, phone, name, role, font_size, birth_date) VALUES (?, ?, ?, ?, ?, ?)`,
      [u.id, u.phone, u.name, u.role, u.role === 'grandchild' ? 'normal' : 'large', randomBirthDate(u.role)],
    )
  }

  // Mỗi family giả lập cũng cần 1 family_groups riêng (families.family_group_id NOT NULL từ
  // migration 026_family_groups.sql, ADR-0011) — 1-1 mặc định, giống cách backfill xử lý dữ liệu cũ.
  const groupId = randomUUID()
  await conn.query(
    `INSERT INTO family_groups (id, name, invite_code, subscription_plan, subscription_owner_id) VALUES (?, ?, ?, 'free', ?)`,
    [groupId, `Dòng họ giả lập #${state.batch}`, `FAKEGRP${state.batch}`, users[0].id],
  )
  await conn.query(
    `INSERT INTO families (id, name, invite_code, subscription_plan, created_by, family_group_id) VALUES (?, ?, ?, 'free', ?, ?)`,
    [familyId, `Gia đình giả lập #${state.batch}`, `FAKE${state.batch}`, users[0].id, groupId],
  )
  await conn.query(
    `INSERT INTO group_members (id, group_id, user_id, role) VALUES (?, ?, ?, 'group_admin')`,
    [randomUUID(), groupId, users[0].id],
  )

  for (const u of users) {
    await conn.query(
      `INSERT INTO family_members (id, family_id, user_id, role) VALUES (?, ?, ?, ?)`,
      [randomUUID(), familyId, u.id, u.role === 'elder' ? 'elder' : 'member'],
    )
    await conn.query(
      `INSERT INTO otp_codes (phone, code, expires_at) VALUES (?, '111111', DATE_ADD(NOW(), INTERVAL 1 YEAR))`,
      [u.phone],
    )
  }

  await conn.end()
  saveState(state)

  console.log(`✅ Lô #${state.batch} xong — ${users.length} user (family ${familyId}), tổng cộng ${state.nextPhoneSeq - 1} user giả lập từ trước tới giờ.`)
  users.forEach(u => console.log(`   - ${u.role.padEnd(10)} ${u.phone}  ${u.name}`))
}

const batchSize = parseInt(process.argv[2] || '') || (10 + Math.floor(Math.random() * 11))

seedFakeUsers(batchSize).catch(err => {
  console.error('❌ Tạo user giả lập thất bại:', err.message)
  process.exit(1)
})
