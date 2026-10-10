// Kế hoạch dữ liệu DEMO: 48 tài khoản gói Free + 1 tuần hoạt động giả lập. Hàm thuần (không đụng DB) để kiểm thử được.
//
// Quy ước (xem seedDemoWeek.ts để chạy thật):
//  - Mọi id bắt đầu bằng DEMO_ID_PREFIX → lọc/loại khỏi số liệu bằng `id LIKE 'dd000000-%'`, xoá sạch bằng --remove.
//  - Email dùng đuôi riêng của demo (mặc định `goldenmemories.com`, xem DEMO_EMAIL_DOMAIN) để phân biệt với người dùng thật;
//    tên LÀ DỮ LIỆU BỊA, không lấy từ khảo sát.
//  - Mỗi tài khoản là 1 gia đình Free riêng, 1 thành viên (đúng giới hạn gói Free = 1 thành viên) → không có lời chúc.
//  - Không có ảnh người thật: ảnh kỷ niệm dùng 4 ảnh minh hoạ của chính web (web/public/headers), ảnh đại diện để trống
//    (giao diện tự hiện chữ cái đầu).

export const DEMO_ID_PREFIX = 'dd000000-'
// Đuôi email của tài khoản demo: để phân biệt với người dùng thật (đổi bằng biến môi trường DEMO_EMAIL_DOMAIN).
export const DEMO_EMAIL_DOMAIN = process.env.DEMO_EMAIL_DOMAIN || 'goldenmemories.com'
export const DEMO_USER_COUNT = 48
export const DEMO_DAYS = 7

export type DemoRole = 'grandchild' | 'parent' | 'elder'
export type DemoGender = 'male' | 'female'

export interface DemoUser {
  id: string; name: string; email: string; role: DemoRole; gender: DemoGender; birth_date: string
  font_size: 'normal' | 'large'; created_at: string; last_active_at: string
  familyId: string; groupId: string; familyName: string; inviteCode: string; groupInviteCode: string
}
export interface DemoMemory {
  id: string; family_id: string; created_by: string; title: string; description: string
  event_date: string; created_at: string; photos: { id: string; url: string; created_at: string }[]
}
export interface DemoEvent {
  id: string; family_id: string; created_by: string; title: string
  event_type: 'birthday' | 'death_anniversary' | 'anniversary' | 'other'
  solar_date: string; created_at: string
}
export interface DemoHealth {
  id: string; user_id: string; record_date: string; steps: number; step_goal: number
  water_intake_ml: number; water_goal_ml: number; weight_kg: number | null
}
export interface DemoVisit { user_id: string; kind: 'visit' | 'activity'; path: string; created_at: string }
export interface DemoPlan {
  users: DemoUser[]; memories: DemoMemory[]; events: DemoEvent[]; health: DemoHealth[]; visits: DemoVisit[]
}

const HO = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Ngô', 'Dương', 'Lý']
const DEM_NAM = ['Văn', 'Hữu', 'Đức', 'Minh', 'Quốc', 'Thành', 'Công', 'Xuân', 'Gia']
const DEM_NU = ['Thị', 'Ngọc', 'Thu', 'Kim', 'Hồng', 'Thanh', 'Diệu', 'Mai', 'Bích']
const TEN_NAM = ['Bình', 'Dũng', 'Hùng', 'Nam', 'Sơn', 'Long', 'Phong', 'Khánh', 'Đạt', 'Hải', 'Bảo', 'Duy', 'Khoa', 'Trung', 'Lộc']
const TEN_NU = ['Hoa', 'Lan', 'Mai', 'Hương', 'Linh', 'Trang', 'Yến', 'Nhung', 'Loan', 'Hạnh', 'Thảo', 'Ngân', 'Vy', 'Chi', 'Ánh']

const COVERS = ['/headers/binh-minh.svg', '/headers/vuon-xuan.svg', '/headers/den-long.svg', '/headers/mai-am.svg']
const MEMORY_TITLES = [
  'Bữa cơm tối cuối tuần', 'Cả nhà đi dạo công viên', 'Ảnh cũ tìm lại được', 'Sinh nhật bé ở nhà',
  'Chuyến về quê', 'Góc vườn nhà mình', 'Làm bánh cùng nhau', 'Họp mặt gia đình', 'Buổi sáng chủ nhật',
  'Chiều mưa ở nhà', 'Đi chợ phiên', 'Dọn nhà đón Tết',
]
const MEMORY_DESC = [
  'Lâu lắm rồi mới có dịp quây quần đông đủ.', 'Nhìn lại thấy thời gian trôi nhanh quá.', 'Ghi lại để sau này xem.',
  'Một ngày bình thường nhưng vui.', 'Mọi người đều có mặt.', 'Món ngon nhất vẫn là món mẹ nấu.',
]
const EVENT_TITLES: { t: string; type: DemoEvent['event_type'] }[] = [
  { t: 'Sinh nhật mẹ', type: 'birthday' }, { t: 'Sinh nhật bố', type: 'birthday' }, { t: 'Sinh nhật bà nội', type: 'birthday' },
  { t: 'Giỗ ông nội', type: 'death_anniversary' }, { t: 'Kỷ niệm ngày cưới', type: 'anniversary' },
  { t: 'Họp mặt đầu năm', type: 'other' }, { t: 'Sinh nhật em gái', type: 'birthday' },
]
const PATHS = ['/home', '/calendar', '/photos', '/greetings', '/health', '/family-tree', '/memories/create', '/calendar/add', '/settings']

/** PRNG có hạt giống — cùng hạt giống cho cùng kết quả (kiểm thử, chạy lại không sinh dữ liệu khác). */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0')
const fmtDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const fmtTs = (d: Date) => `${fmtDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }

/** Id demo dạng UUID, bắt đầu bằng DEMO_ID_PREFIX. `kind` 4 ký tự hex, `n` số thứ tự. */
export function demoId(kind: string, n: number): string {
  return `${DEMO_ID_PREFIX}${kind}-4000-8000-${pad(n, 12)}`
}
export const isDemoId = (id: string) => id.startsWith(DEMO_ID_PREFIX)

/** Bỏ dấu tiếng Việt → ASCII thường, chỉ giữ a-z0-9. */
export function asciiSlug(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase().replace(/[^a-z0-9]+/g, '')
}

/**
 * Dựng toàn bộ kế hoạch. `anchor` là thời điểm kết thúc của tuần (mặc định: bây giờ).
 * Tuần = 7 ngày liền kề kết thúc ở `anchor`; mọi mốc thời gian nằm trong khoảng đó.
 */
export function buildDemoPlan(opts: { anchor?: Date; seed?: number; count?: number } = {}): DemoPlan {
  const anchor = opts.anchor ?? new Date()
  const count = opts.count ?? DEMO_USER_COUNT
  const rand = rng(opts.seed ?? 20261010)
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)]
  const startDay = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - (DEMO_DAYS - 1))
  const at = (dayOffset: number, minuteOfDay: number): Date => {
    const d = addDays(startDay, dayOffset)
    d.setHours(0, 0, 0, 0)
    d.setMinutes(minuteOfDay)
    // không bao giờ vượt quá thời điểm kết thúc tuần
    return d.getTime() > anchor.getTime() ? new Date(anchor) : d
  }
  // giờ sinh hoạt: dồn vào sáng sớm và tối
  const minute = () => {
    const r = rand()
    const h = r < 0.35 ? 6 + rand() * 3 : r < 0.55 ? 11 + rand() * 2 : 18 + rand() * 4.5
    return Math.floor(h * 60 + rand() * 30)
  }

  const users: DemoUser[] = []
  const usedNames = new Set<string>()
  const usedEmails = new Set<string>()
  for (let i = 0; i < count; i++) {
    const role: DemoRole = i < Math.round(count * 0.625) ? 'grandchild' : i < Math.round(count * 0.875) ? 'parent' : 'elder'
    const gender: DemoGender = rand() < 0.5 ? 'male' : 'female'
    let name = ''
    do {
      name = `${pick(HO)} ${pick(gender === 'male' ? DEM_NAM : DEM_NU)} ${pick(gender === 'male' ? TEN_NAM : TEN_NU)}`
    } while (usedNames.has(name))
    usedNames.add(name)
    const parts = name.split(' ')
    const given = asciiSlug(parts[parts.length - 1])
    const initials = parts.slice(0, -1).map(p => asciiSlug(p)[0]).join('')
    const age = role === 'elder' ? 62 + Math.floor(rand() * 18) : role === 'parent' ? 38 + Math.floor(rand() * 20) : 18 + Math.floor(rand() * 18)
    const born = new Date(anchor.getFullYear() - age, Math.floor(rand() * 12), 1 + Math.floor(rand() * 28))
    // dạng email gần giống người thật nhưng luôn mang đuôi demo (DEMO_EMAIL_DOMAIN)
    const styles = [`${given}.${initials}${pad(born.getFullYear() % 100)}`, `${initials}${given}${born.getFullYear()}`, `${given}${initials}${pad(1 + Math.floor(rand() * 98))}`]
    let email = ''
    for (let s = 0; s < 20 && (!email || usedEmails.has(email)); s++) {
      email = `${styles[s % styles.length]}${s >= 3 ? s : ''}@${DEMO_EMAIL_DOMAIN}`
    }
    usedEmails.add(email)
    // đăng ký dồn vào 4 ngày đầu của tuần để còn thời gian "dùng liên tục"
    const signupDay = Math.min(DEMO_DAYS - 1, Math.floor(rand() * 4))
    const signup = at(signupDay, 7 * 60 + Math.floor(rand() * 14 * 60))
    users.push({
      id: demoId('0001', i + 1), name, email, role, gender, birth_date: fmtDate(born),
      font_size: role === 'elder' ? 'large' : 'normal', created_at: fmtTs(signup), last_active_at: fmtTs(signup),
      familyId: demoId('0003', i + 1), groupId: demoId('0002', i + 1),
      familyName: `Gia đình ${parts[0]}`, inviteCode: `DM${pad(i + 1, 4)}F${Math.floor(rand() * 9000 + 1000)}`,
      groupInviteCode: `DM${pad(i + 1, 4)}G${Math.floor(rand() * 9000 + 1000)}`,
    })
  }

  const memories: DemoMemory[] = []
  const events: DemoEvent[] = []
  const health: DemoHealth[] = []
  const visits: DemoVisit[] = []
  let memN = 0, photoN = 0, evN = 0, hN = 0

  users.forEach((u, idx) => {
    const signup = new Date(u.created_at.replace(' ', 'T'))
    const firstDay = Math.max(0, Math.round((new Date(signup.getFullYear(), signup.getMonth(), signup.getDate()).getTime() - startDay.getTime()) / 86400000))
    const engagement = 0.55 + rand() * 0.45 // mức chăm: 0.55–1.0
    let lastActive = signup

    for (let day = firstDay; day < DEMO_DAYS; day++) {
      const active = day === firstDay || rand() < engagement
      if (!active) continue
      const n = 1 + Math.floor(rand() * 3)
      for (let k = 0; k < n; k++) {
        const when = at(day, day === firstDay ? Math.max(signup.getHours() * 60 + signup.getMinutes() + 3 + k * 4, 0) : minute())
        if (when.getTime() < signup.getTime()) continue
        visits.push({ user_id: u.id, kind: k === 0 ? 'visit' : 'activity', path: k === 0 ? '/home' : pick(PATHS), created_at: fmtTs(when) })
        if (when > lastActive) lastActive = when
      }
      // sức khỏe: ghi gần như mỗi ngày hoạt động
      if (rand() < 0.8) {
        const d = addDays(startDay, day)
        health.push({
          id: demoId('000a', ++hN), user_id: u.id, record_date: fmtDate(d),
          steps: Math.floor((u.role === 'elder' ? 2500 : 4500) + rand() * 6500), step_goal: u.role === 'elder' ? 5000 : 8000,
          water_intake_ml: Math.floor(700 + rand() * 1700), water_goal_ml: u.role === 'elder' ? 1500 : 2000,
          weight_kg: rand() < 0.15 ? Math.round((48 + rand() * 30) * 10) / 10 : null,
        })
      }
    }
    u.last_active_at = fmtTs(lastActive)

    // kỷ niệm: 1–4 / người, rải trong tuần sau khi đăng ký; ảnh minh hoạ của web
    const memCount = 1 + Math.floor(rand() * 4)
    for (let m = 0; m < memCount; m++) {
      const day = Math.min(DEMO_DAYS - 1, firstDay + Math.floor(rand() * (DEMO_DAYS - firstDay)))
      const created = at(day, Math.max(minute(), day === firstDay ? signup.getHours() * 60 + signup.getMinutes() + 10 : 0))
      const photoCount = 1 + Math.floor(rand() * 3)
      const mid = demoId('0007', ++memN)
      memories.push({
        id: mid, family_id: u.familyId, created_by: u.id, title: pick(MEMORY_TITLES), description: pick(MEMORY_DESC),
        event_date: fmtDate(addDays(created, -Math.floor(rand() * 20))), created_at: fmtTs(created),
        photos: Array.from({ length: photoCount }, () => ({ id: demoId('0008', ++photoN), url: pick(COVERS), created_at: fmtTs(created) })),
      })
    }

    // sự kiện: 1–3 / người, sắp tới trong 60 ngày
    const evCount = 1 + Math.floor(rand() * 3)
    for (let e = 0; e < evCount; e++) {
      const t = pick(EVENT_TITLES)
      const created = at(Math.min(DEMO_DAYS - 1, firstDay + Math.floor(rand() * (DEMO_DAYS - firstDay))), minute())
      events.push({
        id: demoId('0009', ++evN), family_id: u.familyId, created_by: u.id, title: t.t, event_type: t.type,
        solar_date: fmtDate(addDays(anchor, 5 + Math.floor(rand() * 55))), created_at: fmtTs(created),
      })
    }
    void idx
  })

  return { users, memories, events, health, visits }
}
