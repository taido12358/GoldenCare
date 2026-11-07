import { useCallback, useEffect, useMemo, useRef, useState, type TouchEvent as RTouchEvent } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { authService } from '../../services/authService'
import { familyGroupService, FamilyBranch } from '../../services/familyGroupService'
import { AddRelativeMode, familyTreeService, mergeTree, TreeData, TreeDirection, TreePerson } from '../../services/familyTreeService'
import { layoutTree } from '../../utils/treeLayout'
import { PageLoader } from '../../components/Spinner'
import { EmptyState } from '../../components/EmptyState'
import { Button } from '../../components/Button'
import { StateEmptyElder } from '../../components/StateBlocks'
import type { TreeRelation } from '../../components/familyTree/PersonCard'
import { Icon } from '../../components/Icon'
import { TreeCanvas } from '../../components/familyTree/TreeCanvas'
import { TreeToolbar } from '../../components/familyTree/TreeToolbar'
import { PersonQuickPanel } from '../../components/familyTree/PersonQuickPanel'
import { AddRelativeModal } from '../../components/familyTree/AddRelativeModal'
import { ElderTreeView } from '../../components/familyTree/ElderTreeView'
import { PersonForm } from '../../components/familyTree/PersonForm'
import { ExportDialog } from '../../components/familyTree/ExportDialog'
import { toast } from '../../store/useToastStore'
import { FamilyMapView } from '../../features/family-map/FamilyMapView'

const DEFAULT_DEPTH = 4
/** Bản đồ dòng họ dựng từ cả dòng họ: gốc mặc định, theo chiều con cháu, tối đa 6 đời (giới hạn của API). */
const MAP_QUERY = { root: null, direction: 'descendants' as TreeDirection, depth: 6 }
type ViewMode = 'map' | 'diagram'
const PEEK_HEIGHT = 216

function errText(e: unknown, fallback: string): string {
  const r = (e as { response?: { status?: number; data?: { error?: string } } })?.response
  // 404 từ cổng tính năng: đang thử nghiệm có kiểm soát (beta), gia đình này chưa nằm trong danh sách
  if (r?.status === 404 && r.data?.error === 'Không tìm thấy') return 'Cây gia đình đang thử nghiệm và chưa mở cho gia đình của bạn. Vui lòng quay lại sau.'
  return r?.data?.error || fallback
}

/** 404 "Không tìm thấy" từ cổng tính năng khi đang beta = dòng họ này chưa nằm trong nhóm thử nghiệm. */
function isBetaGate(e: unknown): boolean {
  const r = (e as { response?: { status?: number; data?: { error?: string } } })?.response
  return r?.status === 404 && r.data?.error === 'Không tìm thấy'
}

/** Thẻ nét đứt nền primary-light: "Sắp có (beta)" / "sắp ra mắt" / chưa có dòng họ — kèm nút "Về trang Gia đình". */
function SoonCard({ title, message, to = '/family-group', cta = 'Về trang Gia đình' }: { title: string; message: string; to?: string; cta?: string }) {
  return (
    <div className="max-w-[720px] mx-auto px-4 md:px-6 py-10">
      <section className="rounded-4xl border-2 border-dashed border-primary/40 bg-primary-light px-6 md:px-10 py-10 text-center space-y-4 animate-scale-in" style={{ opacity: 0 }}>
        <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-surface text-primary-dark animate-bounce-in" style={{ animationDelay: '80ms', opacity: 0 }}><Icon name="share" size={28} /></span>
        <h1 className="font-display text-[24px] md:text-[28px] font-extrabold text-ink animate-slide-up" style={{ animationDelay: '120ms', opacity: 0 }}>{title}</h1>
        <p className="text-[15px] text-ink-soft max-w-md mx-auto">{message}</p>
        <Link to={to} className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-full bg-primary text-on-primary text-sm font-extrabold hover:bg-primary-dark btn-3d [--lip:rgb(var(--color-primary-lip))]">
          <Icon name="arrow-left" size={18} /> {cta}
        </Link>
      </section>
    </div>
  )
}

/** Chú giải (thiết kế: "Chú giải" + các mục; nút Trợ giúp trên thanh công cụ cuộn tới đây). */
function TreeLegend() {
  const item = 'flex items-center gap-2.5 text-sm text-ink-soft'
  const swatch = 'inline-block w-7 h-5 rounded-md border border-border flex-shrink-0'
  return (
    <section id="tree-legend" tabIndex={-1} aria-labelledby="tree-legend-title" className="bg-surface border border-border rounded-2.5xl p-5 md:p-6 space-y-4 outline-none focus-visible:ring-2 focus-visible:ring-primary">
      <h2 id="tree-legend-title" className="font-display text-lg font-extrabold text-ink">Chú giải</h2>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3">
        <li className={item}><span className={`${swatch} bg-surface border-l-[6px] border-l-tree-male`} aria-hidden="true" />Viền xanh: Nam</li>
        <li className={item}><span className={`${swatch} bg-surface border-l-[6px] border-l-tree-female`} aria-hidden="true" />Viền hồng: Nữ</li>
        <li className={item}><span className={`${swatch} bg-tree-deceased`} aria-hidden="true" />Thẻ nền xám, nhãn "Đã mất": người đã mất</li>
        <li className={item}><span className={`${swatch} bg-primary-light`} aria-hidden="true" />Thẻ nền cam nhạt, nhãn "Tôi": bạn</li>
        <li className={item}><svg width="28" height="10" aria-hidden="true" className="flex-shrink-0"><line x1="1" y1="5" x2="27" y2="5" stroke="rgb(var(--color-tree-edge))" strokeWidth="3" strokeLinecap="round" /></svg>Hai thẻ nối nhau: vợ chồng</li>
        <li className={item}><svg width="28" height="10" aria-hidden="true" className="flex-shrink-0"><line x1="1" y1="5" x2="27" y2="5" stroke="rgb(var(--color-tree-edge))" strokeWidth="3" strokeDasharray="5 4" /></svg>Nét rời giữa hai thẻ: đã ly hôn / đã kết thúc</li>
        <li className={item}><svg width="28" height="10" aria-hidden="true" className="flex-shrink-0"><line x1="1" y1="5" x2="27" y2="5" stroke="rgb(var(--color-tree-edge))" strokeWidth="2" /></svg>Nét liền xuống: con ruột</li>
        <li className={item}><svg width="28" height="10" aria-hidden="true" className="flex-shrink-0"><line x1="1" y1="5" x2="27" y2="5" stroke="rgb(var(--color-tree-edge))" strokeWidth="2" strokeDasharray="6 5" /></svg>Nét đứt xuống: con nuôi / con riêng</li>
        <li className={item}><span className="inline-flex items-center h-6 px-2 rounded-full bg-primary text-on-primary text-[11px] font-bold flex-shrink-0" aria-hidden="true">+3</span>Nút cam dưới thẻ: mở thêm người đang ẩn</li>
        <li className={item}><span className="inline-flex items-center justify-center h-6 w-6 rounded-full border border-border bg-surface text-ink-soft text-sm font-bold flex-shrink-0" aria-hidden="true">−</span>Nút trắng: thu gọn nhánh</li>
        <li className={item}><span className="inline-flex items-center h-6 px-2 rounded-md border border-border bg-bg text-[11px] font-bold text-ink-soft flex-shrink-0" aria-hidden="true">Đời 2</span>Dải màu bên trái: thế hệ thứ N</li>
      </ul>
      <div className="rounded-2xl bg-warm-50 px-4 py-3 text-sm text-ink-soft space-y-1.5">
        <p className="font-bold text-ink">Cách dùng</p>
        <p><strong className="text-ink">Bấm vào một người</strong> để xem thông tin; dùng các nút <strong className="text-ink">+ Cha mẹ · + Vợ/chồng · + Con · + Anh chị em</strong> ngay dưới thẻ để thêm người thân.</p>
        <p><strong className="text-ink">Kéo</strong> để di chuyển; <strong className="text-ink">cuộn chuột</strong> hoặc <strong className="text-ink">chụm hai ngón</strong> để phóng to, thu nhỏ.</p>
      </div>
    </section>
  )
}

/** true khi màn hình từ cỡ `query` trở lên (dùng chọn bố cục ngăn kéo / bảng nổi). */
function useMedia(query: string): boolean {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const m = window.matchMedia(query)
    const h = (): void => setOn(m.matches)
    h(); m.addEventListener('change', h)
    return () => m.removeEventListener('change', h)
  }, [query])
  return on
}

/**
 * Cây gia đình — xem và dựng ngay trên cây. Chọn một người → hàng "+ Cha mẹ · Vợ/chồng · Con · Anh chị em" hiện ngay dưới thẻ;
 * thêm xong chỉ gộp người mới vào cây (không tải lại cả cây, giữ nguyên chỗ đang xem) và nháy sáng thẻ mới.
 * Chỉ hiện khi cờ `family_tree` bật (GET /auth/config).
 */
export default function FamilyTreePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const user = useAuthStore(s => s.user)
  const currentFamily = useFamilyStore(s => s.currentFamily)
  const gid = currentFamily?.family_group_id
  const isElder = user?.role === 'elder'
  const isGroupAdmin = currentFamily?.group_role === 'group_admin'
  const isDesktop = useMedia('(min-width: 1024px)')

  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [beta, setBeta] = useState(false)
  const [betaLocked, setBetaLocked] = useState(false)
  const [data, setData] = useState<TreeData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [direction, setDirection] = useState<TreeDirection>('descendants')
  const [depth, setDepth] = useState(DEFAULT_DEPTH)
  const [focusRoot, setFocusRoot] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [fetched, setFetched] = useState<Set<string>>(new Set())
  const [myPersonId, setMyPersonId] = useState<string | null>(null)
  const [branches, setBranches] = useState<FamilyBranch[]>([])
  const [branchId, setBranchId] = useState<string | null>(null)
  const [fit, setFit] = useState({ nonce: 0 })
  const [focus, setFocus] = useState<{ personId: string | null; nonce: number }>({ personId: null, nonce: 0 })
  const [bootstrapBusy, setBootstrapBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [addFirst, setAddFirst] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [add, setAdd] = useState<{ anchorId: string; mode: AddRelativeMode } | null>(null)
  const [pulseId, setPulseId] = useState<string | null>(null)
  const [canEditById, setCanEditById] = useState<Record<string, boolean>>({})
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sheetVisible, setSheetVisible] = useState(false) // true khi panel vừa mount (delay 1 frame để CSS transition kích hoạt)
  const sheetDrag = useRef<{ startY: number; currentY: number; wasOpen: boolean } | null>(null)
  const [dragDY, setDragDY] = useState(0) // pixel đang kéo (tương đối từ vị trí bắt đầu, +ve = xuống)
  // Gợi ý lần đầu: ẩn được và nhớ lựa chọn
  const [hintHidden, setHintHidden] = useState<boolean>(() => { try { return localStorage.getItem('gm-tree-hint-v2') === '1' } catch { return false } })
  const hideHint = (): void => { setHintHidden(true); try { localStorage.setItem('gm-tree-hint-v2', '1') } catch { /* không lưu được cũng không sao */ } }
  const pulseTimer = useRef<number | null>(null)
  // "Bản đồ" (BAN_DO_DONG_HO.md) là chế độ mặc định; "Sơ đồ" = cây gia phả cũ, giữ để so sánh. Nhớ lựa chọn trên máy.
  const [mode, setModeState] = useState<ViewMode>(() => { try { return localStorage.getItem('gm-tree-mode') === 'diagram' ? 'diagram' : 'map' } catch { return 'map' } })
  const setMode = (m: ViewMode): void => { setModeState(m); try { localStorage.setItem('gm-tree-mode', m) } catch { /* không lưu được cũng không sao */ } }
  const [marriedPersonId, setMarriedPersonId] = useState<string | null>(null)
  const onMarriedShown = useCallback(() => setMarriedPersonId(null), [])

  useEffect(() => {
    let alive = true
    authService.getConfig().then(r => { if (alive) { setEnabled(!!r.data.data.family_tree); setBeta(!!r.data.data.family_tree_beta) } }).catch(() => { if (alive) setEnabled(false) })
    return () => { alive = false }
  }, [])

  const load = useCallback(async (opts: { root: string | null; direction: TreeDirection; depth: number }) => {
    if (!gid) return
    setLoading(true); setError('')
    try {
      const r = await familyTreeService.getTree(gid, { root: opts.root ?? undefined, direction: opts.direction, depth: opts.depth })
      setData(r.data.data); setCollapsed(new Set()); setFetched(new Set())
      setFit(f => ({ nonce: f.nonce + 1 }))
    } catch (e) {
      if (isBetaGate(e)) setBetaLocked(true)
      setError(errText(e, 'Không tải được cây gia đình. Kiểm tra mạng rồi thử lại.'))
    } finally { setLoading(false) }
  }, [gid])

  // Từ hồ sơ bấm "Xem trên cây" → tập trung vào người đó
  useEffect(() => {
    const target = (location.state as { focus?: string } | null)?.focus
    if (target && gid && enabled === true && !isElder) { setFocusRoot(target); setDirection('both'); setDepth(3); setSelectedId(target); navigate(location.pathname, { replace: true, state: null }) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gid, enabled, isElder])

  // Nạp lần đầu + khi đổi hướng/số đời/gốc tập trung
  useEffect(() => {
    if (!gid || enabled !== true || isElder) return
    void load(mode === 'map' ? MAP_QUERY : { root: focusRoot, direction, depth })
  }, [gid, enabled, isElder, focusRoot, direction, depth, load, mode])

  useEffect(() => {
    if (!gid || enabled !== true || isElder) return
    familyTreeService.getMyPerson(gid).then(r => setMyPersonId(r.data.data.person_id)).catch(() => {})
    familyGroupService.getFamilies(gid, 1, 50).then(r => setBranches(r.data.data.families)).catch(() => {})
  }, [gid, enabled, isElder])

  useEffect(() => () => { if (pulseTimer.current !== null) window.clearTimeout(pulseTimer.current) }, [])

  const people = useMemo(() => new Map((data?.persons ?? []).map(p => [p.id, p] as const)), [data])
  const childCount = useMemo(() => {
    const m = new Map<string, number>()
    for (const e of data?.parents ?? []) m.set(e.parent_id, (m.get(e.parent_id) ?? 0) + 1)
    return m
  }, [data])
  // Quan hệ đọc trực tiếp được từ dữ liệu (cay-gia-pha.md mục 3) — thay cho đoán danh xưng theo đời.
  const relations = useMemo(() => {
    const m = new Map<string, TreeRelation>()
    if (!data || !myPersonId) return m
    const parentIds = data.parents.filter(e => e.child_id === myPersonId).map(e => e.parent_id)
    for (const e of data.parents) {
      if (e.parent_id === myPersonId) m.set(e.child_id, 'Con')
      if (parentIds.includes(e.parent_id) && e.child_id !== myPersonId && !m.has(e.child_id)) m.set(e.child_id, 'Anh chị em')
    }
    for (const id of parentIds) {
      const g = data.persons.find(p => p.id === id)?.gender
      if (g === 'male') m.set(id, 'Bố'); else if (g === 'female') m.set(id, 'Mẹ')
    }
    for (const u of data.unions) {
      if (u.person_a_id === myPersonId) m.set(u.person_b_id, 'Vợ/chồng')
      else if (u.person_b_id === myPersonId) m.set(u.person_a_id, 'Vợ/chồng')
    }
    return m
  }, [data, myPersonId])
  const expandable = useMemo(() => new Set((data?.expandable ?? []).filter(id => !fetched.has(id))), [data, fetched])

  const layout = useMemo(() => {
    if (!data?.root_id) return null
    return layoutTree({
      persons: data.persons.map(p => ({ id: p.id, gender: p.gender, birthKey: p.birth_date })),
      parents: data.parents, unions: data.unions,
      rootId: data.root_id, rootIds: data.root_ids, direction, collapsed, expandable,
    })
  }, [data, direction, collapsed, expandable])

  const centerOn = useCallback((personId: string) => setFocus(f => ({ personId, nonce: f.nonce + 1 })), [])

  // Quyền sửa do máy chủ quyết định — hỏi một lần cho mỗi người được chọn rồi nhớ lại
  const ensureCanEdit = useCallback((personId: string) => {
    if (!gid || canEditById[personId] !== undefined) return
    familyTreeService.getPerson(gid, personId)
      .then(r => setCanEditById(prev => ({ ...prev, [personId]: !!r.data.data.can_edit })))
      .catch(() => setCanEditById(prev => ({ ...prev, [personId]: false })))
  }, [gid, canEditById])

  const onSelect = useCallback((id: string, _ghost: boolean) => {
    setSelectedId(id); setSheetOpen(false)
    ensureCanEdit(id)
    centerOn(id) // đưa người vừa chọn vào giữa phần nhìn thấy (chừa chỗ cho bảng thông tin)
  }, [centerOn, ensureCanEdit])

  // Sheet slide-in khi người dùng chọn một người trên mobile
  useEffect(() => {
    if (!selectedId || isDesktop) { setSheetVisible(false); setSheetOpen(false); return }
    setSheetVisible(false)
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setSheetVisible(true)))
    return () => cancelAnimationFrame(id)
  }, [selectedId, isDesktop])

  // Esc bỏ chọn (khi không có hộp thoại nào đang mở)
  useEffect(() => {
    if (!selectedId) return
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !add && !addFirst && !exportOpen) setSelectedId(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedId, add, addFirst, exportOpen])

  const onToggle = useCallback(async (id: string) => {
    if (!gid) return
    if (collapsed.has(id)) { setCollapsed(prev => { const n = new Set(prev); n.delete(id); return n }); return }
    if (expandable.has(id)) {
      try {
        const r = await familyTreeService.getTree(gid, { root: id, direction: 'both', depth: 2 })
        setData(prev => (prev ? mergeTree(prev, r.data.data) : r.data.data))
        setFetched(prev => new Set(prev).add(id))
        setNotice('')
      } catch (e) { setNotice(errText(e, 'Không mở rộng được nhánh này. Thử lại sau.')) }
      return
    }
    setCollapsed(prev => new Set(prev).add(id))
  }, [gid, collapsed, expandable])

  const focusOn = useCallback((id: string) => {
    setFocusRoot(id); setDirection('both'); setDepth(3); setSelectedId(id)
  }, [])

  const pickFromSearch = useCallback((p: TreePerson) => {
    if (people.has(p.id) && layout?.byPerson.has(p.id)) { setSelectedId(p.id); ensureCanEdit(p.id); centerOn(p.id) } else focusOn(p.id)
  }, [people, layout, centerOn, focusOn, ensureCanEdit])

  const goHome = (): void => { if (focusRoot) { setFocusRoot(null); setDirection('descendants'); setDepth(DEFAULT_DEPTH) } else void load({ root: null, direction, depth }) }

  const bootstrap = async (): Promise<void> => {
    if (!gid) return
    setBootstrapBusy(true)
    try {
      const r = await familyTreeService.bootstrap(gid)
      setNotice(r.data.data.created ? `Đã đưa ${r.data.data.created} người trong gia đình lên cây.` : 'Mọi thành viên đã có trên cây.')
      await load({ root: null, direction, depth })
    } catch (e) { setNotice(errText(e, 'Không tạo được cây từ danh sách thành viên.')) } finally { setBootstrapBusy(false) }
  }

  // ── Thêm người thân ngay trên cây ───────────────────────────────────────
  const openAdd = (anchorId: string, mode: AddRelativeMode): void => {
    if (mode === 'add-sibling' && !(data?.parents.some(e => e.child_id === anchorId))) {
      toast.info('Muốn thêm anh chị em, bạn thêm cha hoặc mẹ của người này trước nhé.')
      return
    }
    setAdd({ anchorId, mode })
  }

  // Thêm xong: gộp phần mới quanh người gốc vào cây hiện có, KHÔNG tải lại cả cây và KHÔNG đặt lại chỗ đang xem.
  const afterAdd = useCallback(async (anchorId: string, mode: AddRelativeMode, newId: string): Promise<void> => {
    if (!gid) return
    hideHint()
    // Cây đang trống hoặc người mới nằm ngoài hướng đang xem (cha mẹ / anh chị em khi chỉ xem con cháu): tải lại theo hướng phù hợp
    if (!data || data.persons.length === 0) { await load({ root: null, direction, depth }); return }
    if ((mode === 'add-parent' || mode === 'add-sibling') && direction === 'descendants') { setDirection('both'); setSelectedId(newId); return }
    try {
      const r = await familyTreeService.getTree(gid, { root: anchorId, direction: 'both', depth: 2 })
      setData(prev => (prev ? mergeTree(prev, r.data.data) : r.data.data))
      setFetched(prev => new Set(prev).add(anchorId))
      setCollapsed(prev => { if (!prev.has(anchorId)) return prev; const n = new Set(prev); n.delete(anchorId); return n })
      setPulseId(newId)
      if (pulseTimer.current !== null) window.clearTimeout(pulseTimer.current)
      pulseTimer.current = window.setTimeout(() => setPulseId(null), 3500)
      centerOn(newId)
    } catch {
      await load({ root: focusRoot, direction, depth }) // không gộp được thì tải lại cho chắc
    }
  }, [gid, data, direction, depth, focusRoot, load, centerOn])

  // ── Trạng thái ngoài cây ─────────────────────────────────────────────────
  if (enabled === null) return <PageLoader />
  // Ông bà (thiết kế "Gia phả — Ông bà"): không canvas, liệt kê theo đời, chữ ≥ 24px; thanh trên chỉ có "Về trang chính" (khung Layout).
  if (isElder) {
    const xung = user?.gender === 'female' ? 'bà' : user?.gender === 'male' ? 'ông' : 'bác'
    return (
      <div className="max-w-[960px] mx-auto px-4 md:px-8 py-8 md:py-11 space-y-6">
        <h1 className="font-display text-[36px] md:text-[44px] font-extrabold text-ink leading-tight">Gia phả nhà mình</h1>
        {!enabled || !gid
          ? <StateEmptyElder icon="share" title="Gia phả chưa mở" message={`Con cháu sẽ dựng gia phả giúp ${xung}. Khi xong, ${xung} sẽ thấy ở đây.`} />
          : <ElderTreeView gid={gid} xung={xung} />}
      </div>
    )
  }
  if (!enabled) return <SoonCard title="Cây gia phả sắp ra mắt" message="Tính năng này chưa được mở cho gia đình của bạn. Chúng tôi sẽ thông báo khi sẵn sàng." />
  if (!gid) return <SoonCard title="Nhà mình chưa thuộc dòng họ nào" message="Cây gia phả gắn với một dòng họ. Tạo dòng họ mới hoặc nhập mã dòng họ ở trang Gia đình." to="/family-group?tab=group" cta="Mở tab Dòng họ" />
  if (beta && betaLocked) return <SoonCard title="Cây gia phả đang trong giai đoạn thử nghiệm" message="Hiện chỉ một số dòng họ được dùng thử. Dòng họ của bạn sẽ được mở khi tính năng sẵn sàng — dữ liệu gia đình không bị ảnh hưởng." />

  const selected = selectedId ? people.get(selectedId) ?? null : null
  const selectedCanEdit = selected ? !!canEditById[selected.id] : false
  const selectedHasParents = selected ? (data?.parents.some(e => e.child_id === selected.id) ?? false) : false
  const gens = (data?.persons ?? []).map(p => p.generation).filter((g): g is number => typeof g === 'number')
  const genCount = gens.length ? Math.max(...gens) - Math.min(...gens) + 1 : 0
  const branchName = (id: string | null): string | undefined => branches.find(b => b.id === id)?.name
  const addAnchor = add ? people.get(add.anchorId) ?? null : null
  // Thanh "+ Cha mẹ · Vợ/chồng · Con · Anh chị em" trên cây (khi người đang chọn có thẻ thật và được phép sửa) thay cho nút trong bảng thông tin
  const addBarActive = !!selected && selectedCanEdit && !layout?.byPerson.get(selected.id)?.ghost
  const reserveBottom = !isDesktop && selected && sheetVisible
    ? (sheetOpen ? Math.min(Math.round(window.innerHeight * 0.57), 520) : PEEK_HEIGHT)
    : 0

  const panel = selected && gid ? (
    <PersonQuickPanel
      gid={gid}
      person={selected}
      myPersonId={myPersonId}
      branchName={branchName(selected.family_id)}
      onFocus={focusOn}
      onClose={() => setSelectedId(null)}
      onOpenProfile={id => navigate(`/family-tree/people/${id}`)}
      hasParents={selectedHasParents}
      canEdit={selectedCanEdit}
      onAdd={addBarActive ? undefined : mode => openAdd(selected.id, mode)}
      compact={!isDesktop && !sheetOpen}
      version={data}
    />
  ) : null

  return (
    <div className="max-w-[1376px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-4">
      <Link to="/family-group" className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full bg-surface border border-border text-sm font-bold text-ink hover:bg-warm-50 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
        <Icon name="arrow-left" size={18} /> Về trang Gia đình
      </Link>

      {/* Thiết kế `09 · Gia đình & Gia phả` → "Cây gia phả": banner số người / số đời / số nhánh + hành động. */}
      <section className="bg-figma-gradient text-on-primary rounded-4xl px-6 md:px-8 py-6 flex flex-col md:flex-row md:items-center gap-4 animate-fade-in">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-extrabold tracking-[0.12em] opacity-90">CÂY GIA PHẢ</p>
          <h1 className="font-display text-[26px] md:text-[32px] font-extrabold leading-tight animate-slide-down" style={{ animationDelay: '60ms', opacity: 0 }}>Cây gia phả dòng họ</h1>
          {data && (
            <ul className="mt-2 flex flex-wrap gap-2 text-sm font-bold">
              <li className="px-3 py-1 rounded-full bg-surface/20">{data.total_persons} người</li>
              {genCount > 0 && <li className="px-3 py-1 rounded-full bg-surface/20">{genCount} đời</li>}
              {branches.length > 0 && <li className="px-3 py-1 rounded-full bg-surface/20">{branches.length} nhánh</li>}
              {data.total_persons > data.persons.length && <li className="px-3 py-1 rounded-full bg-surface/20">{data.total_persons - data.persons.length} người đang ẩn</li>}
            </ul>
          )}
        </div>
        <div className="flex flex-wrap gap-2 flex-shrink-0">
          {isGroupAdmin && (
            <button type="button" onClick={() => navigate('/family-tree/build')} className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full bg-surface text-primary-dark text-sm font-extrabold hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
              <Icon name="user-plus" size={18} /> Thêm nhiều người
            </button>
          )}
          <button type="button" onClick={() => setExportOpen(true)} className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full bg-surface/20 border border-surface/40 text-sm font-extrabold hover:bg-surface/30 hover:scale-105 transition-all duration-200">
            <Icon name="download" size={18} /> Xuất / In
          </button>
        </div>
      </section>

      {/* Chuyển chế độ xem: Bản đồ (mỗi gia đình một ngôi nhà) / Sơ đồ (cây gia phả dạng nhánh). */}
      <div role="tablist" aria-label="Kiểu xem cây gia phả" className="inline-flex gap-1 rounded-full bg-primary-light p-1">
        {([['map', 'Bản đồ', 'map-trifold'], ['diagram', 'Sơ đồ', 'share']] as const).map(([m, label, icon]) => (
          <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
            className={`inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full text-sm font-extrabold transition-colors ${mode === m ? 'bg-surface text-primary-dark shadow-sm' : 'text-ink-soft hover:text-ink'}`}>
            <Icon name={icon} size={18} /> {label}
          </button>
        ))}
      </div>

      {mode === 'diagram' && <TreeToolbar
        gid={gid}
        direction={direction}
        onDirection={setDirection}
        depth={depth}
        onDepth={setDepth}
        branches={branches.map(b => ({ id: b.id, name: b.name }))}
        branchId={branchId}
        onBranch={setBranchId}
        onPickPerson={pickFromSearch}
        onHome={goHome}
        onMe={myPersonId ? () => { if (layout?.byPerson.has(myPersonId)) { setSelectedId(myPersonId); ensureCanEdit(myPersonId); centerOn(myPersonId) } else focusOn(myPersonId) } : undefined}
        focusMode={!!focusRoot}
        onHelp={() => { const el = document.getElementById('tree-legend'); el?.scrollIntoView({ behavior: 'smooth', block: 'start' }); el?.focus({ preventScroll: true }) }}
      />}

      {notice && <p role="status" className="text-sm font-medium text-secondary bg-secondary-light rounded-xl px-3 py-2">{notice}</p>}
      {data?.truncated && (
        <p role="status" className="rounded-2xl bg-secondary-light px-4 py-3 text-sm font-semibold text-secondary-dark flex items-start gap-2">
          <Icon name="info" size={18} className="flex-shrink-0 mt-px" />
          <span>Đang xem một phần: còn {Math.max(0, data.total_persons - data.persons.length)} người chưa hiện. {mode === 'map' ? 'Bản đồ hiện tối đa 6 đời tính từ khởi tổ — chuyển sang “Sơ đồ” để xem quanh từng người.' : 'Tăng số đời trong “Tuỳ chọn”, bấm nút cam “+N người” dưới thẻ, hoặc chọn một người rồi bấm “Xem quanh người này”.'}</span>
        </p>
      )}

      {loading && !data && <PageLoader message="Đang vẽ cây gia đình…" />}
      {error && (
        <EmptyState icon={<Icon name="share" size={40} />} title="Chưa xem được cây" message={error} action={<Button onClick={() => void load({ root: focusRoot, direction, depth })}>Thử lại</Button>} />
      )}

      {!error && data && data.persons.length === 0 && (
        <EmptyState
          icon={<Icon name="share" size={40} />}
          title="Cây gia đình còn trống"
          message={isGroupAdmin ? 'Bắt đầu bằng cách đưa mọi người đang có trong gia đình lên cây. Sau đó chọn một người rồi bấm dấu + để thêm cha mẹ, vợ chồng, con.' : 'Người quản trị chưa dựng cây. Bạn sẽ thấy cây ở đây khi đã có người.'}
          action={isGroupAdmin ? (
            <div className="flex flex-col items-center gap-3">
              <Button size="lg" loading={bootstrapBusy} onClick={() => void bootstrap()}>Thêm cả nhà vào cây</Button>
              <button type="button" onClick={() => navigate('/family-tree/build')} className="text-sm font-semibold text-primary py-2">Hoặc nhập nhiều người cùng lúc</button>
              <button type="button" onClick={() => setAddFirst(true)} className="text-sm font-semibold text-ink-soft py-1">Chỉ thêm một người</button>
            </div>
          ) : undefined}
        />
      )}

      {mode === 'map' && !error && data && data.persons.length > 0 && gid && (
        <div className="relative">
          {loading && <div className="absolute inset-0 z-20 grid place-items-center bg-bg/60 rounded-[20px]"><PageLoader /></div>}
          <FamilyMapView
            data={data}
            gid={gid}
            myPersonId={myPersonId}
            canEdit={canEditById}
            ensureCanEdit={ensureCanEdit}
            onMarry={pid => setAdd({ anchorId: pid, mode: 'add-spouse' })}
            marriedPersonId={marriedPersonId}
            onMarriedShown={onMarriedShown}
            onOpenPerson={id => navigate(`/family-tree/people/${id}`)}
          />
        </div>
      )}

      {mode === 'diagram' && !error && layout && layout.nodes.length > 0 && (
        <div className="space-y-3">
          {!hintHidden && (
            <div className="flex items-start gap-3 rounded-2xl bg-primary-light/60 border border-primary/20 px-4 py-3 text-[15px] text-ink">
              <Icon name="sparkle" size={20} className="text-primary mt-0.5 flex-shrink-0" />
              <p className="flex-1"><strong>Bấm vào một người</strong>, rồi bấm <strong>+ Cha mẹ, + Vợ/chồng, + Con</strong> hoặc <strong>+ Anh chị em</strong> hiện ngay dưới thẻ để thêm người thân.</p>
              <button type="button" onClick={hideHint} className="min-h-[44px] px-3 -my-2 text-sm font-bold text-primary flex-shrink-0">Đã hiểu</button>
            </div>
          )}
          <div className={`relative ${fullscreen ? 'fixed inset-0 z-50 bg-bg rounded-none' : ''}`}>
            {loading && <div className="absolute inset-0 z-20 grid place-items-center bg-bg/60 rounded-2xl"><PageLoader /></div>}
            <TreeCanvas
              layout={layout}
              people={people}
              selectedId={selectedId}
              highlightFamilyId={branchId}
              childCount={childCount}
              onSelect={onSelect}
              onToggle={id => void onToggle(id)}
              fit={fit}
              focus={focus}
              homeId={myPersonId}
              reserveRight={selected && isDesktop ? 372 : 0}
              reserveBottom={reserveBottom}
              addBar={addBarActive && selected ? { personId: selected.id, onAdd: mode => openAdd(selected.id, mode) } : null}
              pulseId={pulseId}
              relations={relations}
              className={fullscreen ? 'h-screen w-screen' : 'h-[62vh] lg:h-[70vh] min-h-[380px]'}
            />
            {panel && isDesktop && (
              <div className="absolute right-3 top-3 bottom-3 z-30 w-[22rem] overflow-auto rounded-2xl">{panel}</div>
            )}
            {/* Fullscreen toggle — góc trái dưới cạnh zoom buttons */}
            <button
              onClick={() => setFullscreen(v => !v)}
              aria-label={fullscreen ? 'Thoát toàn màn hình' : 'Xem toàn màn hình'}
              title={fullscreen ? 'Thoát toàn màn hình' : 'Xem toàn màn hình'}
              className="absolute left-3 bottom-3 z-20 w-10 h-10 rounded-xl bg-surface/90 border border-border shadow-sm flex items-center justify-center text-ink-soft hover:text-primary hover:bg-primary-light transition-colors"
            >
              <Icon name={fullscreen ? 'x' : 'scan'} size={18} />
            </button>
          </div>
        </div>
      )}

      {mode === 'diagram' && !error && data && data.persons.length > 0 && <TreeLegend />}

      {/* ── Điện thoại: ngăn kéo từ dưới lên ────────────────────────────────────
          - Dùng translateY thay max-height để transition mượt (animating height bị janky).
          - Hai trạng thái: peek (PEEK_HEIGHT hiển thị) và full (55vh hoặc nội dung).
          - Slide-in khi lần đầu chọn người; drag trên tay nắm để kéo lên/xuống thủ công.
          - Portal: tránh bị clip bởi transform của khung trang (layout animation). */}
      {mode === 'diagram' && panel && !isDesktop && createPortal(
        (() => {
          // Chiều cao cố định của sheet (px); peek = luôn hiện 216px trên navbar.
          const SHEET_H = Math.min(Math.round(window.innerHeight * 0.57), 520)
          const PEEK = PEEK_HEIGHT        // 216
          const baseTransY = sheetOpen ? 0 : SHEET_H - PEEK
          // Trong khi kéo: cộng thêm dragDY (clamped để không ra ngoài ranh giới)
          const clampedDrag = sheetDrag.current
            ? Math.min(sheetOpen ? SHEET_H - PEEK : SHEET_H, Math.max(sheetOpen ? -(SHEET_H - PEEK) : 0, dragDY))
            : 0
          const translateY = sheetVisible ? baseTransY + clampedDrag : SHEET_H
          const isDragging = !!sheetDrag.current

          const onHandleTouchStart = (e: RTouchEvent<HTMLButtonElement>) => {
            sheetDrag.current = { startY: e.touches[0].clientY, currentY: e.touches[0].clientY, wasOpen: sheetOpen }
            setDragDY(0)
          }
          const onHandleTouchMove = (e: RTouchEvent<HTMLButtonElement>) => {
            if (!sheetDrag.current) return
            e.preventDefault()
            const dy = e.touches[0].clientY - sheetDrag.current.startY
            sheetDrag.current.currentY = e.touches[0].clientY
            setDragDY(dy)
          }
          const onHandleTouchEnd = () => {
            if (!sheetDrag.current) return
            const { wasOpen } = sheetDrag.current
            const threshold = 60
            if (!wasOpen && dragDY < -threshold) setSheetOpen(true)
            else if (wasOpen && dragDY > threshold) setSheetOpen(false)
            sheetDrag.current = null
            setDragDY(0)
          }
          const onHandleClick = () => {
            // chỉ toggle khi không phải đang kết thúc drag
            if (Math.abs(dragDY) < 8) setSheetOpen(v => !v)
          }

          return (
            <div
              role="dialog"
              aria-label={`Thông tin ${selected?.display_name ?? ''}`}
              style={{
                transform: `translateY(${translateY}px)`,
                transition: isDragging ? 'none' : 'transform 0.38s cubic-bezier(0.32,0.72,0,1)',
                height: SHEET_H,
              }}
              className="fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-40 rounded-t-3xl border-t border-border bg-bg shadow-[0_-14px_40px_rgba(0,0,0,0.22)] flex flex-col will-change-transform"
            >
              {/* Tay nắm — drag để kéo / tap để toggle */}
              <button
                type="button"
                aria-label={sheetOpen ? 'Thu nhỏ bảng thông tin' : 'Mở rộng bảng thông tin'}
                aria-expanded={sheetOpen}
                onClick={onHandleClick}
                onTouchStart={onHandleTouchStart}
                onTouchMove={onHandleTouchMove}
                onTouchEnd={onHandleTouchEnd}
                className="w-full h-9 flex items-center justify-center flex-shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
              >
                <span
                  className="block h-1.5 rounded-full transition-all duration-200"
                  style={{
                    width: isDragging ? '56px' : '48px',
                    background: isDragging ? 'rgb(var(--color-primary))' : 'rgb(var(--color-border))',
                  }}
                />
              </button>
              {/* Nội dung — scroll chỉ khi mở */}
              <div
                className="flex-1 min-h-0 px-3 pb-3"
                style={{ overflowY: sheetOpen ? 'auto' : 'hidden' }}
              >
                {panel}
              </div>
            </div>
          )
        })(),
        document.body,
      )}

      <ExportDialog open={exportOpen} gid={gid} isGroupAdmin={isGroupAdmin} onClose={() => setExportOpen(false)} />
      <PersonForm open={addFirst} gid={gid} branches={branches.map(b => ({ id: b.id, name: b.name }))} defaultFamilyId={currentFamily?.id} onClose={() => setAddFirst(false)} onSaved={() => void load({ root: null, direction, depth })} />
      {add && addAnchor && (
        <AddRelativeModal
          open
          gid={gid}
          anchor={addAnchor}
          mode={add.mode}
          onClose={() => setAdd(null)}
          onDone={newId => {
            if (mode === 'map') { const anchorId = add.anchorId; void load(MAP_QUERY).then(() => { if (add.mode === 'add-spouse') setMarriedPersonId(anchorId) }); return }
            void afterAdd(add.anchorId, add.mode, newId)
          }}
          onOpenProfile={id => navigate(`/family-tree/people/${id}`)}
        />
      )}

    </div>
  )
}
