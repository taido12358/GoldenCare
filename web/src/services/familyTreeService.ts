import api from './api'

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

const base = (gid: string): string => `/family-groups/${gid}`

const coreService = {
  getTree: (gid: string, params: { root?: string; direction?: TreeDirection; depth?: number } = {}) =>
    api.get<{ success: boolean; data: TreeData }>(`${base(gid)}/tree`, { params }),

  searchPersons: (gid: string, search: string, limit = 8) =>
    api.get<{ success: boolean; data: { persons: TreePerson[]; total: number } }>(`${base(gid)}/persons`, { params: { search, limit } }),

  getPerson: (gid: string, pid: string) =>
    api.get<{ success: boolean; data: TreePerson }>(`${base(gid)}/persons/${pid}`),

  getMyPerson: (gid: string) =>
    api.get<{ success: boolean; data: MyTreePerson }>(`${base(gid)}/me/person`),

  relationTo: (gid: string, pid: string, otherId: string, order?: 'rank' | 'age') =>
    api.get<{ success: boolean; data: RelationTo }>(`${base(gid)}/persons/${pid}/relation-to/${otherId}`, { params: { order } }),

  /** Chỉ group_admin: tạo nút cho thành viên chưa có nút. */
  bootstrap: (gid: string) =>
    api.post<{ success: boolean; data: { created: number; candidates: number; skipped: number; linked_total: number } }>(`${base(gid)}/persons/bootstrap`),
}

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
export function parseConflict(e: unknown): TreeConflict | null {
  const r = (e as { response?: { status?: number; data?: { error?: string; code?: string; needs_confirmation?: boolean; conflicts?: Array<{ code: string; message: string }> } } })?.response
  if (!r || r.status !== 409 || !r.data?.conflicts) return null
  return { code: r.data.code ?? '', message: r.data.error ?? 'Quan hệ này chưa hợp lệ', needsConfirmation: !!r.data.needs_confirmation, conflicts: r.data.conflicts }
}

const extraService = {
  createPerson: (gid: string, body: Record<string, unknown>) =>
    api.post<{ success: boolean; data: TreePerson }>(`${base(gid)}/persons`, body),
  updatePerson: (gid: string, pid: string, body: Record<string, unknown>) =>
    api.patch<{ success: boolean; data: TreePerson }>(`${base(gid)}/persons/${pid}`, body),
  deletePerson: (gid: string, pid: string) => api.delete<{ success: boolean }>(`${base(gid)}/persons/${pid}`),
  restorePerson: (gid: string, pid: string) => api.post<{ success: boolean; data: TreePerson }>(`${base(gid)}/persons/${pid}/restore`),
  getRelatives: (gid: string, pid: string) => api.get<{ success: boolean; data: Relatives }>(`${base(gid)}/persons/${pid}/relatives`),
  getHistory: (gid: string, pid: string) => api.get<{ success: boolean; data: { history: HistoryItem[] } }>(`${base(gid)}/persons/${pid}/history`),
  addRelative: (gid: string, pid: string, mode: AddRelativeMode, body: { person: Record<string, unknown>; kind?: ParentKind; force?: boolean; started_at?: string }) =>
    api.post<{ success: boolean; data: { id: string; display_name: string; warnings: string[] } }>(`${base(gid)}/persons/${pid}/${mode}`, body),
  addParentEdge: (gid: string, pid: string, body: { parent_id: string; kind?: ParentKind; force?: boolean }) =>
    api.post<{ success: boolean }>(`${base(gid)}/persons/${pid}/parents`, body),
  removeParentEdge: (gid: string, pid: string, parentId: string) => api.delete<{ success: boolean }>(`${base(gid)}/persons/${pid}/parents/${parentId}`),
  setParentKind: (gid: string, pid: string, parentId: string, kind: ParentKind) => api.patch<{ success: boolean }>(`${base(gid)}/persons/${pid}/parents/${parentId}`, { kind }),
  addUnion: (gid: string, pid: string, body: { partner_id: string; kind?: string; started_at?: string; force?: boolean }) =>
    api.post<{ success: boolean }>(`${base(gid)}/persons/${pid}/unions`, body),
  updateUnion: (gid: string, uid: string, body: { started_at?: string | null; ended_at?: string | null; end_reason?: 'divorce' | 'death' | null; kind?: string }) =>
    api.patch<{ success: boolean }>(`${base(gid)}/unions/${uid}`, body),
  removeUnion: (gid: string, uid: string) => api.delete<{ success: boolean }>(`${base(gid)}/unions/${uid}`),
  claim: (gid: string, pid: string, message?: string) => api.post<{ success: boolean }>(`${base(gid)}/persons/${pid}/claim`, { message }),
  listClaims: (gid: string) => api.get<{ success: boolean; data: { claims: ClaimItem[] } }>(`${base(gid)}/claims`),
  decideClaim: (gid: string, cid: string, approve: boolean) => api.post<{ success: boolean }>(`${base(gid)}/claims/${cid}/${approve ? 'approve' : 'reject'}`),
  linkUser: (gid: string, pid: string, userId: string) => api.put<{ success: boolean }>(`${base(gid)}/persons/${pid}/link-user`, { user_id: userId }),
  unlinkUser: (gid: string, pid: string) => api.delete<{ success: boolean }>(`${base(gid)}/persons/${pid}/link-user`),
  getInvite: (gid: string, pid: string) =>
    api.get<{ success: boolean; data: { family_name: string; invite_code: string; join_path: string; hint: string } }>(`${base(gid)}/persons/${pid}/invite`),
}

export interface ImportIssue { line: number; level: 'error' | 'warning'; message: string }
export interface ImportResult { ok: boolean; applied: boolean; needs_confirmation?: boolean; issues: ImportIssue[]; confirmations: ImportIssue[]; summary: { people: number; parents: number; unions: number } }
export interface TreeHealth {
  persons: number; roots: number; max_import_rows: number
  isolated: Array<{ id: string; display_name: string }>; isolated_total: number
  age_warnings: Array<{ child_id: string; child_name: string; parent_id: string; parent_name: string; years: number }>; age_warnings_total: number
  possible_duplicates: Array<{ name: string; people: Array<{ id: string; birth_year: number | null }> }>
}

const importService = {
  /** Nhập hàng loạt từ bảng dán. `dry_run` = chỉ kiểm tra. Lỗi dòng → HTTP 422 (kèm `data.issues`); cần xác nhận → 409. */
  importPersons: (gid: string, body: { text: string; family_id?: string; dry_run?: boolean; force?: boolean }) =>
    api.post<{ success: boolean; data: ImportResult }>(`${base(gid)}/persons/import`, body, { validateStatus: s => s === 200 || s === 201 || s === 409 || s === 422 }),
  getTreeHealth: (gid: string) => api.get<{ success: boolean; data: TreeHealth }>(`${base(gid)}/tree/health`),
  /** Nhập GEDCOM 5.5.1 (nội dung tệp UTF-8). Cùng quy ước trạng thái như importPersons. */
  importGedcom: (gid: string, body: { text: string; family_id?: string; dry_run?: boolean; force?: boolean }) =>
    api.post<{ success: boolean; data: ImportResult }>(`${base(gid)}/import/gedcom`, body, { validateStatus: s => s === 200 || s === 201 || s === 409 || s === 413 || s === 422, timeout: 60_000 }),
  /** Tải tệp GEDCOM (chỉ quản trị dòng họ). */
  exportGedcom: (gid: string) => api.get<Blob>(`${base(gid)}/export/gedcom`, { responseType: 'blob', timeout: 60_000 }),
  /** Dữ liệu cả dòng họ để in (đã che người sống theo quyền người xem). */
  getExportTree: (gid: string) =>
    api.get<{ success: boolean; data: { group_name: string; persons: TreePerson[]; parents: TreeParentEdge[]; unions: TreeUnionEdge[] } }>(`${base(gid)}/export/tree`, { timeout: 60_000 }),
}

export const familyTreeService = { ...coreService, ...extraService, ...importService }

// ── Kỷ niệm / sự kiện ↔ người trên cây (TASK-046) ─────────────────────────────
export interface PersonBrief { id: string; display_name: string; avatar_url: string | null; is_deceased: boolean }
export interface PersonMemoryItem { id: string; title: string; event_date: string | null; cover_photo_url: string | null; family_id: string; visibility_scope: string }
export interface PersonEventItem { id: string; title: string; event_type: string; solar_date: string | null; lunar_month: number | null; lunar_day: number | null; is_leap_month: number; recurrence: string; family_id: string }

export const memoryPeopleService = {
  getMemoryPersons: (fid: string, mid: string) => api.get<{ success: boolean; data: { people: PersonBrief[] } }>(`/families/${fid}/memories/${mid}/persons`),
  setMemoryPersons: (fid: string, mid: string, personIds: string[]) => api.put<{ success: boolean }>(`/families/${fid}/memories/${mid}/persons`, { person_ids: personIds }),
  getPersonMemories: (fid: string, pid: string) => api.get<{ success: boolean; data: { memories: PersonMemoryItem[] } }>(`/families/${fid}/persons/${pid}/memories`),
  getPersonEvents: (fid: string, pid: string) => api.get<{ success: boolean; data: { events: PersonEventItem[] } }>(`/families/${fid}/persons/${pid}/events`),
}
