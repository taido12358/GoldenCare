# 06 — Kiểu dữ liệu phía client (TypeScript)

> Trích nguyên văn các `interface`/`type` xuất khẩu trong `web/src/services/*.ts` — đây là hình dạng dữ liệu thật mà giao diện nhận từ API (bọc trong `{ success, data }`). Dùng khi thiết kế để biết mỗi màn hình có những trường nào.

## `aiService.ts`

```ts
export interface AiFeatureFlags { photo_suggest: boolean; greeting_draft: boolean; digest: boolean; prescription_scan?: boolean }

export interface AiSettings {
  ai_enabled: boolean
  ai_enabled_at: string | null
  /** Chỉ quản trị gia đình đổi được. */
  can_manage: boolean
  /** Hệ thống đã cấu hình AI (khoá + công tắc tổng) chưa. */
  available: boolean
  features: AiFeatureFlags
}
```

## `assistantService.ts`

```ts
export interface AssistantAction { type: 'call' | 'forward' | 'open'; label: string; phone?: string; path?: string }

export interface AssistantAnswer {
  intent: string
  kind: 'info' | 'emergency' | 'deferred' | 'unknown'
  text: string
  disclaimer: string | null
  actions: AssistantAction[]
  notified: boolean
  audio_url: string | null
}
```

## `authService.ts`

```ts
/** Vai trò người dùng. 'parent' (Bố mẹ) có quyền giống 'grandchild' — chỉ 'elder' bị giới hạn. */
export type UserRole = 'grandchild' | 'parent' | 'elder'

export interface User {
  id: string; name: string | null; phone: string | null
  email?: string | null; avatar_url?: string | null
  birth_date?: string | null
  role: UserRole | null
  font_size: 'normal' | 'large' | 'x-large'
  /** Tài khoản ông bà do con cháu tạo hộ (ghép QR) — ADR-0010 */
  is_managed?: boolean
  /** Cho gia đình xem thông tin sức khỏe (thuốc, nước, lần mở cuối). health_consent_at=null: chưa được hỏi. */
  share_health?: boolean
  health_consent_at?: string | null
  /** Phạm vi chia sẻ (ADR-0012): 'family' (mặc định, chỉ nhánh mình) hoặc 'group' (cả dòng họ). */
  health_share_scope?: 'family' | 'group'
  /** Snapshot chỉ số BMI mới nhất — cập nhật mỗi lần tính BMI. */
  weight_kg?: number | null
  height_cm?: number | null
  bmi?: number | null
  bmi_category?: string | null
  tdee_kcal?: number | null
  bmi_updated_at?: string | null
  gender?: 'male' | 'female' | null
  /** Ảnh header (ảnh bìa) của riêng người dùng: ảnh có sẵn / xoay theo ảnh kỷ niệm / một ảnh đã chọn. */
  header_mode?: 'default' | 'memories' | 'custom'
  header_preset?: string | null
  header_photo_url?: string | null
}

/** Cờ tính năng đăng nhập công khai từ server (GET /auth/config). */
export interface AuthConfig {
  sms_login_enabled: boolean
  email_login_enabled: boolean
  google_login_enabled: boolean
  payments_enabled: boolean
  /** Tính năng AI hệ thống đã bật (ẩn/hiện nút AI). */
  ai?: { photo_suggest: boolean; greeting_draft: boolean; digest: boolean; prescription_scan?: boolean }
  /** Cây dòng họ (ADR-0016) đã mở cho môi trường này. */
  family_tree?: boolean
  /** true = thử nghiệm có kiểm soát: chỉ một số dòng họ được mở (dòng họ khác nhận 404). */
  family_tree_beta?: boolean
}
```

## `calendarService.ts`

```ts
export type EventType = 'death_anniversary' | 'birthday' | 'anniversary' | 'holiday' | 'other'

/** Kiểu lặp lại của sự kiện (Commad.md #1). */
export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'lunar_yearly'

export interface CalendarEvent {
  id: string; title: string; event_type: EventType
  /** Gia đình nhỏ đã tạo — có thể khác :fid đang xem nếu visibility_scope='group' (nội dung chung dòng họ, ADR-0011). */
  family_id?: string
  /** Tên nhánh đã tạo (ADR-0013) — dùng để gắn badge khi khác nhánh đang xem. */
  family_name?: string | null
  /** 'group' = hiển thị cho mọi nhánh cùng dòng họ. Mặc định 'family' (chỉ riêng nhánh này). */
  visibility_scope?: 'family' | 'group'
  solar_date: string; anchor_solar_date?: string
  lunar_month: number; lunar_day: number; is_leap_month: boolean
  days_until: number
  recurrence?: Recurrence
  recurrence_interval?: number
  recurrence_weekday?: number | null
  recurrence_week_of_month?: number | null
  recurrence_end_date?: string | null
  category_id?: string | null
  category_name?: string | null
  category_color?: string | null
  category_icon?: string | null
  is_private?: boolean
  is_holiday?: boolean
  remind_days_before?: number; remind_morning?: boolean; notes?: string | null
}

export interface EventCategory {
  id: string; family_id: string; name: string; color: string; icon: string
}

export interface EventTodo {
  id: string; event_id: string; title: string; is_done: number | boolean; sort_order: number
}

export interface EventInvitee {
  id: string; event_id: string; name: string; phone: string | null
  status: 'pending' | 'invited' | 'confirmed' | 'declined'; note: string | null
}

export interface VoiceReminder {
  text: string; audio_url: string | null; date: string
}

export interface CreateEventPayload {
  title: string; event_type: EventType
  solar_date?: string; lunar_month?: number; lunar_day?: number; is_leap_month?: boolean
  recurrence?: Recurrence; recurrence_interval?: number
  recurrence_weekday?: number | null; recurrence_week_of_month?: number | null
  recurrence_end_date?: string | null
  category_id?: string | null; is_private?: boolean
  remind_days_before?: number; remind_morning?: boolean; notes?: string
  /** 'group' = hiển thị cho mọi nhánh cùng dòng họ (ADR-0011). Mặc định 'family'. */
  visibility_scope?: 'family' | 'group'
}
```

## `digestService.ts`

```ts
export interface DigestElderWeek {
  alias: string
  name: string
  meds: { taken: number; missed: number; skipped: number; pct: number | null }
  checkins: { healthy: number; tired: number; call_me: number; total: number }
  active_days: number
}

export interface DigestStats {
  week_start: string
  week_end: string
  elders: DigestElderWeek[]
  memories_added: number
  greetings_sent: number
  upcoming: Array<{ title: string; date: string }>
}

export interface WeeklyDigest {
  id: string
  week_start: string
  stats: DigestStats
  text: string
  /** 'ai' = AI diễn đạt (đã kiểm tra số liệu); 'template' = văn bản mẫu không AI. */
  source: 'ai' | 'template'
  created_at: string
}
```

## `familyGroupService.ts`

```ts
/**
 * Dòng họ (ADR-0011) — chứa nhiều gia đình nhỏ (Family). Billing đặt ở cấp này.
 * subscription_plan/storage_quota_bytes/subscription_owner_id là optional (không phải luôn có) vì
 * server tự bỏ 3 field này khỏi response khi người gọi là elder (hideGroupBillingIfElder, rule bất
 * biến #2) — bug thật từng crash FamilyGroupPage.tsx do interface cũ khai required, tsc không bắt
 * được. Giữ optional để tsc tự chặn code mới lỡ truy cập không kiểm tra undefined.
 */
export interface FamilyGroup {
  id: string
  name: string
  invite_code: string
  subscription_plan?: 'free' | 'premium' | 'family_plus'
  storage_quota_bytes?: number
  subscription_owner_id?: string | null
  created_at: string
}

export type GroupRole = 'group_admin' | 'group_elder' | 'group_member'

/** Gia đình nhỏ (nhánh) như trả về bởi GET /family-groups/:gid/families — nhẹ hơn Family đầy đủ. */
export interface FamilyBranch {
  id: string
  name: string
  invite_code: string
  created_by: string
  created_at: string
  member_count: number
  elder_count: number
  memory_count: number
  event_count: number
}

export interface Pagination { page: number; limit: number; total: number }

export interface GroupStatsTotals {
  family_count: number
  member_count: number
  elder_count: number
  memory_count: number
  event_count: number
}

export interface GroupStatsBranch {
  id: string
  name: string
  member_count: number
  elder_count: number
  memory_count: number
  event_count: number
}
```

## `familyService.ts`

```ts
export interface Family {
  id: string; name: string; invite_code: string; created_by: string; storage_used_bytes: number; storage_limit_bytes?: number; subscription_plan?: string
  /** Dòng họ chứa gia đình nhỏ này (ADR-0011) — luôn có từ migration 026. */
  family_group_id?: string
  /** Vai trò cấp dòng họ của người gọi — null nếu chưa từng được gán (vẫn xem được, không quản trị được). */
  group_role?: 'group_admin' | 'group_elder' | 'group_member' | null
}

export interface FamilyMember { id: string; user_id: string; name: string; avatar_url: string | null; role: 'admin' | 'member' | 'elder'; joined_at: string; is_managed?: number; contact_phone?: string | null; phone?: string | null; last_active_at?: string | null; share_health?: boolean }

/** Link ghép ông bà (token nằm ở #fragment, chỉ hiện đúng 1 lần lúc tạo). */
export interface PairingLink { url: string; expires_at: string }

export interface MyFamily extends Family { my_role: 'admin' | 'member' | 'elder' }

export interface EngagementMember {
  user_id: string
  name: string | null
  avatar_url: string | null
  days_since_active: number | null
  days_since_greeting: number | null
  needs_attention: boolean
}

export interface FamilyDashboard {
  elder: { user_id: string; name: string; last_active_at: string | null; health_status: 'healthy'|'tired'|'call_me'|null; health_status_at: string | null } | null
  medication_today: { total: number; taken: number; pending: number; missed?: number }
  upcoming_event: { title: string; solar_date: string; days_until: number } | null
}
```

## `familyTreeService.ts`

```ts
/** Cây dòng họ (ADR-0016). Tất cả route nằm dưới /family-groups/:gid và chỉ hoạt động khi cờ `family_tree` bật. */

/** Người trên cây như server trả (đã che dữ liệu người đang sống theo quyền người xem). */
export interface TreePerson {
  id: string
  family_id: string | null
  family_name: string
  given_name: string
  display_name: string
  alias_names: string[]
  gender: 'male' | 'female' | 'unknown' | string
  avatar_url: string | null
  /** 'YYYY' | 'YYYY-MM' | 'YYYY-MM-DD' | null */
  birth_date: string | null
  birth_lunar_day: number | null
  birth_lunar_month: number | null
  birth_lunar_is_leap: boolean
  is_deceased: boolean
  death_date: string | null
  death_lunar_day: number | null
  death_lunar_month: number | null
  death_lunar_is_leap: boolean
  burial_place: string | null
  bio: string | null
  visibility: string
  has_account: boolean
  is_me: boolean
  deleted: boolean
  /** true = một số trường đã bị ẩn với người xem này */
  redacted: boolean
  /** đời tuyệt đối (0 = đời đầu của dòng họ) — chỉ có trong /tree */
  generation?: number
  can_edit?: boolean
}

export interface TreeParentEdge { child_id: string; parent_id: string; kind: 'biological' | 'adopted' | 'step' | string }

export interface TreeUnionEdge { id: string; person_a_id: string; person_b_id: string; kind: string; started_at: string | null; ended_at: string | null; end_reason: string | null }

export interface TreeData {
  root_id: string | null
  /** nhiều gốc khi xem toàn dòng họ theo chiều con cháu (người chưa nối với nhau) */
  root_ids?: string[]
  total_persons: number
  persons: TreePerson[]
  parents: TreeParentEdge[]
  unions: TreeUnionEdge[]
  /** người còn họ hàng chưa tải (mở rộng bằng cách gọi lại /tree với root = người đó) */
  expandable: string[]
  truncated: boolean
}

export type TreeDirection = 'descendants' | 'ancestors' | 'both'

export interface KinshipResult {
  status: 'ok' | 'self' | 'insufficient' | 'unrelated'
  term: string | null
  side: 'noi' | 'ngoai' | 'thong_gia' | null
  relation: string
  degree: number
  explanation: string
  missing: string[]
}

export interface RelationTo {
  a: { id: string; display_name: string }
  b: { id: string; display_name: string }
  order: 'rank' | 'age'
  a_calls_b: KinshipResult
  b_calls_a: KinshipResult
}

export interface MyTreePerson { person_id: string | null; display_name: string | null; pending_claims: string[] }

/** Gộp dữ liệu cây mới tải (mở rộng nhánh) vào dữ liệu hiện có — không trùng người/cạnh. */
export function mergeTree(a: TreeData, b: TreeData): TreeData {
  const persons = new Map(a.persons.map(p => [p.id, p] as const))
  for (const p of b.persons) persons.set(p.id, p)
  const pk = (e: TreeParentEdge): string => `${e.child_id}|${e.parent_id}`
  const parents = new Map(a.parents.map(e => [pk(e), e] as const))
  for (const e of b.parents) parents.set(pk(e), e)
  const unions = new Map(a.unions.map(u => [u.id, u] as const))
  for (const u of b.unions) unions.set(u.id, u)
  return {
    root_id: a.root_id ?? b.root_id,
    root_ids: a.root_ids,
    total_persons: Math.max(a.total_persons, b.total_persons),
    persons: [...persons.values()], parents: [...parents.values()], unions: [...unions.values()],
    expandable: [...new Set([...a.expandable, ...b.expandable])],
    truncated: a.truncated || b.truncated,
  }
}

/** Năm hiển thị từ ngày không đầy đủ. */
export const yearOf = (d: string | null | undefined): string | null => (d ? d.slice(0, 4) : null)

/** "1950 – 2005", "sinh 1950", "mất 2005"… (dùng chữ, không chỉ màu/biểu tượng). */
export function lifeSpan(p: Pick<TreePerson, 'birth_date' | 'death_date' | 'is_deceased'>): string {
  const b = yearOf(p.birth_date); const d = yearOf(p.death_date)
  if (b && d) return `${b} – ${d}`
  if (b && p.is_deceased) return `${b} – ?`
  if (b) return `sinh ${b}`
  if (d) return `mất ${d}`
  return p.is_deceased ? 'đã mất' : ''
}

// ── Hồ sơ + chỉnh sửa (TASK-044) ─────────────────────────────────────────────
export interface RelativeItem { person: TreePerson; kind?: string }
export interface SpouseItem { person: TreePerson; union: { id: string; kind: string; started_at: string | null; ended_at: string | null; end_reason: string | null } }
export interface Relatives { parents: RelativeItem[]; spouses: SpouseItem[]; children: RelativeItem[]; siblings: Array<{ person: TreePerson; half: boolean }> }
export interface HistoryItem { action: string; created_at: string | null; actor_name: string | null }
export interface ClaimItem { id: string; person_id: string; person_name: string; user_id?: string; user_name?: string | null; status: string; message: string | null; created_at: string | null; can_decide: boolean; mine: boolean }

export type AddRelativeMode = 'add-parent' | 'add-child' | 'add-spouse' | 'add-sibling'
export type ParentKind = 'biological' | 'adopted' | 'step'

/** Xung đột ràng buộc từ server (HTTP 409). `needs_confirmation` = có thể xác nhận bằng force=true. */
export interface TreeConflict { code: string; message: string; needsConfirmation: boolean; conflicts: Array<{ code: string; message: string }> }

export interface ImportIssue { line: number; level: 'error' | 'warning'; message: string }

export interface ImportResult { ok: boolean; applied: boolean; needs_confirmation?: boolean; issues: ImportIssue[]; confirmations: ImportIssue[]; summary: { people: number; parents: number; unions: number } }

export interface TreeHealth {
  persons: number; roots: number; max_import_rows: number
  isolated: Array<{ id: string; display_name: string }>; isolated_total: number
  age_warnings: Array<{ child_id: string; child_name: string; parent_id: string; parent_name: string; years: number }>; age_warnings_total: number
  possible_duplicates: Array<{ name: string; people: Array<{ id: string; birth_year: number | null }> }>
}

export interface PersonBrief { id: string; display_name: string; avatar_url: string | null; is_deceased: boolean }

export interface PersonMemoryItem { id: string; title: string; event_date: string | null; cover_photo_url: string | null; family_id: string; visibility_scope: string }

export interface PersonEventItem { id: string; title: string; event_type: string; solar_date: string | null; lunar_month: number | null; lunar_day: number | null; is_leap_month: number; recurrence: string; family_id: string }
```

## `greetingService.ts`

```ts
export interface GreetingTemplate { id: number; occasion: string; style: 'formal' | 'warm' | 'humorous' | 'poetry'; content: string }

export type ReactionType = 'heart' | 'smile' | 'thanks'

export type GreetingDraftStyle = 'warm' | 'formal' | 'humorous' | 'poetry'

/** Cách xưng hô của người viết với người nhận (AI cần để xưng hô đúng văn hoá Việt). */
export type GreetingDraftRelation = 'to_grandparent' | 'to_parent' | 'to_child' | 'to_sibling' | 'other'

export interface Greeting {
  id: string; sender: { id: string; name: string; avatar_url: string | null }
  content: string; photo_url: string | null; occasion: string | null
  read_at: string | null; reaction: ReactionType | null; created_at: string
  family_name?: string | null
  event_id?: string | null
}

/** Lời chúc có cả sender lẫn receiver — dùng khi hiển thị theo sự kiện ở EventDetailPage. */
export interface LinkedGreeting {
  id: string; occasion: string | null; content: string; photo_url: string | null
  reaction: ReactionType | null; read_at: string | null; created_at: string; event_id?: string | null
  sender: { id: string; name: string; avatar_url: string | null }
  receiver: { id: string; name: string; avatar_url: string | null }
}

export interface SentGreeting {
  id: string; receiver: { id: string; name: string; avatar_url: string | null; role: UserRole }
  content: string; photo_url: string | null; occasion: string | null
  read_at: string | null; reaction: ReactionType | null; created_at: string
  family_name?: string | null
}

/** Lời chúc 2 chiều giữa người xem và 1 thành viên khác — dùng cho trang Hồ sơ thành viên. */
export interface MutualGreeting {
  id: string; sender_id: string; receiver_id: string
  sender: { id: string; name: string; avatar_url: string | null }
  receiver: { id: string; name: string; avatar_url: string | null }
  content: string; photo_url: string | null; occasion: string | null
  read_at: string | null; reaction: ReactionType | null; created_at: string
}

/** Một trò chuyện 1-1 trong danh sách: người kia + tin cuối + số tin chưa đọc. */
export interface ConversationItem {
  id: string; name: string | null; avatar_url: string | null; role: string | null; family_role: string
  last_content: string | null; last_photo: string | null; last_at: string | null; last_sender_id: string | null
  unread: number
}

/** Mục "Cả nhà" (tin gửi chung) ở đầu danh sách. */
export interface FamilyThreadSummary { last_content: string | null; last_at: string | null; last_sender_id: string | null; unread: number }

/** Một tin trong luồng "Cả nhà" (mỗi lần gửi chung = một tin). */
export interface FamilyThreadMessage {
  id: string; batch_id: string; occasion: string | null; content: string; photo_url: string | null
  reaction: ReactionType | null; read_at: string | null; created_at: string; sender_id: string
  sender: { id: string; name: string; avatar_url: string | null }; is_mine: boolean
}

export interface ThreadCursor { limit?: number; before_id?: string; after_id?: string }
```

## `healthService.ts`

```ts
export interface HealthRecord { id: string; user_id: string; record_date: string; steps: number; step_goal: number; weight_kg: number | null; height_cm: number | null; water_intake_ml: number; water_goal_ml: number }

export interface Medication { id: string; user_id: string; created_by: string; medication_name: string; dosage: string | null; reminder_times: string[]; start_date: string; end_date: string | null; is_active: boolean; notes: string | null; quantity_total: number | null; quantity_remaining: number | null; photo_url: string | null }

export interface MedicationLog { id: string; reminder_id: string; user_id: string; scheduled_time: string; taken_at: string | null; status: 'taken' | 'skipped' | 'pending' }

export interface BMIResult { bmi: number; bmi_category: string; tdee_kcal: number; friendly_message: string }

/** Một lần tính BMI được lưu lại — dùng cho lịch sử thay đổi trên BMIPage. */
export interface BMIRecord { id: string; user_id: string; weight_kg: number; height_cm: number; bmi: number; bmi_category: string; tdee_kcal: number; activity_level: string; gender: string; recorded_at: string }

export interface TodayMedLog { id: string; medication_id: string; scheduled_time: string; status: 'taken' | 'skipped' | 'pending' | 'missed'; taken_at: string | null; medication_name: string; dosage: string | null }

/** Dữ liệu gộp cho màn "Hôm nay" (GET /families/:fid/members/:uid/today). */
export interface TodayEvent { id: string; title: string; event_type: string; solar_date: string; days_until: number; lunar_day: number | null; lunar_month: number | null; is_holiday: boolean; category_icon: string | null }

export interface TodayData {
  date: string
  person: { id: string; name: string | null; role: string }
  medications: {
    total: number; taken: number; missed: number
    next: (TodayMedLog & { is_overdue: boolean }) | null
    logs: TodayMedLog[]
  }
  water: { ml: number; goal_ml: number }
  steps: { steps: number; goal: number } | null
  events: TodayEvent[]
  unread_greetings: number | null
}

export interface AdherenceDay { date: string; total: number; taken: number; missed: number; percent: number | null }

export interface AdherenceResult { from: string; to: string; days: number; overall_percent: number | null; daily: AdherenceDay[] }

/** 1 ông/bà trong màn tổng hợp cả dòng họ (GET /family-groups/:gid/elders/today, ADR-0012). */
export interface GroupElderToday extends TodayData { family_id: string; family_name: string }

export interface PrescriptionMedication {
  medication_name: string; dosage: string | null; reminder_times: string[]
  duration_days: number | null; start_date?: string; end_date?: string | null
  notes?: string | null; confidence?: 'low' | 'medium' | 'high'
}

export interface PrescriptionScanResult {
  scan_id: string; medications: PrescriptionMedication[]
}
```

## `homeTaskService.ts`

```ts
export type HomeTaskType = 'medication' | 'checkin' | 'todo'

/** Một nhiệm vụ hôm nay — server tính từ dữ liệu thật (thuốc ông bà, báo "cần gọi/mệt", việc cần làm của sự kiện). */
export interface HomeTask {
  key: string
  type: HomeTaskType
  title: string
  subtitle: string
  person_id: string | null
  person_name: string | null
  urgent: boolean
  state: 'open' | 'acked'
  /** 'ack' = bấm "đã nhắc"; 'todo' = tích xong việc thật; null = chỉ xem */
  completable: 'ack' | 'todo' | null
  acked_by_name: string | null
  acked_at: string | null
  event_id: string | null
  todo_id: string | null
}

export interface HomeTasksData {
  date: string
  tasks: HomeTask[]
  summary: { open: number; acked: number }
}
```

## `memoryService.ts`

```ts
export interface Memory {
  id: string; title: string; event_date: string; cover_photo_url: string; photo_count: number; created_by: { id: string; name: string }
  comment_count: number
  reaction_count: number
  user_reaction: 'heart' | 'smile' | 'wow' | null
  /** Gia đình nhỏ đã tạo — có thể khác :fid đang xem nếu visibility_scope='group' (nội dung chung dòng họ, ADR-0011). */
  family_id?: string
  /** Tên nhánh đã tạo (ADR-0013) — dùng để gắn badge khi khác nhánh đang xem. */
  family_name?: string | null
  /** 'group' = hiển thị cho mọi nhánh cùng dòng họ. Mặc định 'family' (chỉ riêng nhánh này). */
  visibility_scope?: 'family' | 'group'
  /** Sự kiện lịch đã gắn kết — null nếu kỷ niệm độc lập. */
  event_id?: string | null
  /** Tên sự kiện lịch đã gắn — hiển thị chip trên card kỷ niệm. */
  event_title?: string | null
}

export interface Photo { id: string; original_url: string; thumbnail_url: string; file_size_bytes: number; taken_at: string | null; uploaded_by: { id: string; name: string } }

/** Bản ghi âm "Kể chuyện" gắn vào kỷ niệm (ADR-0010). transcript do máy nhận dạng, có thể sai — cho sửa tay. */
export type TranscriptSource = 'none' | 'browser' | 'ai' | 'manual'

export type TranscriptStatus = 'none' | 'pending' | 'done' | 'failed'

export interface MemoryAudio {
  id: string; audio_url: string; duration_sec: number; file_size_bytes: number; transcript: string | null
  /** Nguồn văn bản: trình duyệt nhận dạng / AI (OpenRouter) / người dùng sửa tay. AI không bao giờ ghi đè 'manual'. */
  transcript_source?: TranscriptSource
  transcript_status?: TranscriptStatus
  transcript_error?: string | null
  created_at: string; created_by: { id: string; name: string | null }
}

export interface MemoryDetail extends Memory {
  description: string | null
  photos: Photo[]
  audio: MemoryAudio[]
  comment_count: number
  reaction_count: number
  user_reaction: 'heart' | 'smile' | 'wow' | null
}

export interface MemoryComment {
  id: string
  content: string
  created_at: string
  user: { id: string; name: string; avatar_url: string | null }
}

export type MemorySort = 'newest' | 'oldest'

/** Kỷ niệm cùng ngày-tháng ở 1 năm trước ("Ngày này năm xưa"). */
export interface OnThisDayMemory extends Memory { years_ago: number }

export interface FamilyPhoto { id: string; memory_id: string; original_url: string; thumbnail_url: string; date: string | null; memory_title: string }

/** Kỷ niệm trong khoảng ngày kèm ảnh nhỏ — để Lịch hiện ảnh thật trên từng ngày. */
export interface RangeMemory {
  id: string; title: string; event_date: string; cover_photo_url: string | null; photo_count: number
  family_id?: string; visibility_scope?: 'family' | 'group'; thumbnails: string[]
}
```

## `notificationService.ts`

```ts
export type NotificationType = 'greeting' | 'heart' | 'memory' | 'comment' | 'subscription_expired' | 'medication_taken' | 'medication_missed' | 'inactive_elder' | 'assistant_alert' | 'assistant_question' | 'weekly_digest' | 'tree_claim' | 'memory_deleted'

export interface AppNotification {
  id: string
  family_id: string
  type: NotificationType
  title: string
  body: string | null
  data: Record<string, unknown> | null
  is_read: boolean
  created_at: string
}
```

## `searchService.ts`

```ts
export interface SearchMemory {
  id: string
  title: string
  event_date: string
  cover_photo_url: string | null
}

export interface SearchEvent {
  id: string
  title: string
  event_type: string
  solar_date: string
}

export interface SearchMember {
  id: string
  name: string
  avatar_url: string | null
  role: string
}

export interface SearchGreeting {
  id: string
  content: string
  occasion: string | null
  created_at: string
  sender: { id: string; name: string }
  receiver: { id: string; name: string }
}

export interface GlobalSearchResult {
  memories: SearchMemory[]
  events: SearchEvent[]
  members: SearchMember[]
  greetings: SearchGreeting[]
}
```

## `subscriptionService.ts`

```ts
/** max_members do server tính theo chế độ hiện hành (gói thật khi bật thanh toán; hạn mức beta khi tắt). */
export interface Plan { id: string; name: string; storage_gb: number; price_vnd: number; max_members?: number }

export interface Subscription { plan: string; storage_used_bytes: number; storage_limit_bytes: number; storage_percent: number; expires_at: string | null }

export interface PaymentTransaction { id: string; plan: string; amount_vnd: number; payment_method: string; gateway_tx_id: string | null; status: 'pending' | 'success' | 'failed' | 'refunded'; created_at: string; completed_at: string | null }

export interface PayosQr { qr_code: string; checkout_url: string; account_number: string; account_name: string; amount: number; description: string }
```

## `yearInReviewService.ts`

```ts
export interface YearReviewHighlight {
  id: string
  title: string
  event_date: string
  cover_photo_url: string | null
  photo_count: number
}

export interface YearReviewContributor {
  id: string
  name: string | null
  avatar_url: string | null
  memory_count: number
}

export interface YearInReview {
  year: number
  total_memories: number
  total_photos: number
  total_greetings: number
  total_family_events: number
  top_contributor: YearReviewContributor | null
  highlights: YearReviewHighlight[]
}
```
