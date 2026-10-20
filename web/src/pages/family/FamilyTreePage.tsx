import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { authService } from '../../services/authService'
import { familyGroupService, FamilyBranch } from '../../services/familyGroupService'
import { AddRelativeMode, familyTreeService, mergeTree, TreeData, TreeDirection, TreePerson } from '../../services/familyTreeService'
import { layoutTree } from '../../utils/treeLayout'
import { PageHeader } from '../../components/PageHeader'
import { PageLoader } from '../../components/Spinner'
import { EmptyState } from '../../components/EmptyState'
import { Button } from '../../components/Button'
import { Modal } from '../../components/Modal'
import { Icon } from '../../components/Icon'
import { TreeCanvas } from '../../components/familyTree/TreeCanvas'
import { TreeToolbar } from '../../components/familyTree/TreeToolbar'
import { PersonQuickPanel } from '../../components/familyTree/PersonQuickPanel'
import { AddRelativeModal } from '../../components/familyTree/AddRelativeModal'
import { ElderTreeView } from '../../components/familyTree/ElderTreeView'
import { PersonForm } from '../../components/familyTree/PersonForm'
import { ExportDialog } from '../../components/familyTree/ExportDialog'
import { toast } from '../../store/useToastStore'

const DEFAULT_DEPTH = 4
const PEEK_HEIGHT = 216

function errText(e: unknown, fallback: string): string {
  const r = (e as { response?: { status?: number; data?: { error?: string } } })?.response
  // 404 từ cổng tính năng: đang thử nghiệm có kiểm soát (beta), gia đình này chưa nằm trong danh sách
  if (r?.status === 404 && r.data?.error === 'Không tìm thấy') return 'Cây gia đình đang thử nghiệm và chưa mở cho gia đình của bạn. Vui lòng quay lại sau.'
  return r?.data?.error || fallback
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
  const [helpOpen, setHelpOpen] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [add, setAdd] = useState<{ anchorId: string; mode: AddRelativeMode } | null>(null)
  const [pulseId, setPulseId] = useState<string | null>(null)
  const [canEditById, setCanEditById] = useState<Record<string, boolean>>({})
  const [sheetOpen, setSheetOpen] = useState(false)
  // Gợi ý lần đầu: ẩn được và nhớ lựa chọn
  const [hintHidden, setHintHidden] = useState<boolean>(() => { try { return localStorage.getItem('gm-tree-hint-v2') === '1' } catch { return false } })
  const hideHint = (): void => { setHintHidden(true); try { localStorage.setItem('gm-tree-hint-v2', '1') } catch { /* không lưu được cũng không sao */ } }
  const pulseTimer = useRef<number | null>(null)

  useEffect(() => {
    let alive = true
    authService.getConfig().then(r => { if (alive) setEnabled(!!r.data.data.family_tree) }).catch(() => { if (alive) setEnabled(false) })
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
    void load({ root: focusRoot, direction, depth })
  }, [gid, enabled, isElder, focusRoot, direction, depth, load])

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

  // Esc bỏ chọn (khi không có hộp thoại nào đang mở)
  useEffect(() => {
    if (!selectedId) return
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !add && !helpOpen && !addFirst && !exportOpen) setSelectedId(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedId, add, helpOpen, addFirst, exportOpen])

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
  if (!enabled) {
    return <EmptyState icon={<Icon name="share" size={40} />} title="Cây gia đình sắp ra mắt" message="Tính năng này chưa được mở cho gia đình của bạn. Chúng tôi sẽ thông báo khi sẵn sàng." action={<Button variant="outline" onClick={() => navigate('/family-group')}>Về trang Gia đình</Button>} />
  }
  if (!gid) return <EmptyState icon={<Icon name="share" size={40} />} title="Chưa có gia đình" message="Hãy tạo hoặc tham gia một gia đình trước khi xem cây gia đình." action={<Button onClick={() => navigate('/create-family')}>Tạo / tham gia gia đình</Button>} />
  if (isElder) {
    return (
      <div className="space-y-4">
        <PageHeader title="Cây gia đình" backTo="/elder-home" backLabel="Về trang chủ" />
        <ElderTreeView gid={gid} />
      </div>
    )
  }

  const selected = selectedId ? people.get(selectedId) ?? null : null
  const selectedCanEdit = selected ? !!canEditById[selected.id] : false
  const selectedHasParents = selected ? (data?.parents.some(e => e.child_id === selected.id) ?? false) : false
  const gens = (data?.persons ?? []).map(p => p.generation).filter((g): g is number => typeof g === 'number')
  const genCount = gens.length ? Math.max(...gens) - Math.min(...gens) + 1 : 0
  const branchName = (id: string | null): string | undefined => branches.find(b => b.id === id)?.name
  const addAnchor = add ? people.get(add.anchorId) ?? null : null
  // Thanh "+ Cha mẹ · Vợ/chồng · Con · Anh chị em" trên cây (khi người đang chọn có thẻ thật và được phép sửa) thay cho nút trong bảng thông tin
  const addBarActive = !!selected && selectedCanEdit && !layout?.byPerson.get(selected.id)?.ghost
  const reserveBottom = !isDesktop && selected ? (sheetOpen ? Math.round(window.innerHeight * 0.55) : PEEK_HEIGHT) : 0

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
    <div className="space-y-4">
      <PageHeader
        title="Cây gia đình"
        subtitle={data ? `${data.total_persons} người${genCount > 1 ? ` · ${genCount} đời` : ''}${branches.length > 1 ? ` · ${branches.length} nhánh` : ''}${data.truncated ? ' · đang hiện một phần' : ''}` : undefined}
        backTo="/family-group"
        backLabel="Gia đình"
        icon={<Icon name="users" size={28} />}
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setExportOpen(true)}>Xuất / In</Button>
            {isGroupAdmin && <Button variant="outline" size="sm" onClick={() => navigate('/family-tree/build')}>Thêm nhiều người</Button>}
          </div>
        }
      />

      <TreeToolbar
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
        onHelp={() => setHelpOpen(true)}
      />

      {notice && <p role="status" className="text-sm font-medium text-secondary bg-secondary-light rounded-xl px-3 py-2">{notice}</p>}
      {data?.truncated && <p role="status" className="text-sm font-medium text-secondary bg-secondary-light rounded-xl px-3 py-2">Cây rất lớn nên chỉ hiện một phần. Chọn một người rồi bấm “Xem quanh người này” để xem kỹ từng nhánh.</p>}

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

      {!error && layout && layout.nodes.length > 0 && (
        <div className="space-y-3">
          <AnimatePresence>
            {!hintHidden && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8, height: 0, marginBottom: 0 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="flex items-start gap-3 rounded-2xl bg-primary-light/60 border border-primary/20 px-4 py-3 text-[15px] text-ink overflow-hidden"
              >
                <Icon name="sparkle" size={20} className="text-primary mt-0.5 flex-shrink-0" />
                <p className="flex-1"><strong>Bấm vào một người</strong>, rồi bấm <strong>+ Cha mẹ, + Vợ/chồng, + Con</strong> hoặc <strong>+ Anh chị em</strong> hiện ngay dưới thẻ để thêm người thân.</p>
                <button type="button" onClick={hideHint} className="min-h-[44px] px-3 -my-2 text-sm font-bold text-primary flex-shrink-0">Đã hiểu</button>
              </motion.div>
            )}
          </AnimatePresence>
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
              className={fullscreen ? 'h-screen w-screen' : 'h-[62vh] lg:h-[70vh] min-h-[380px]'}
            />
            <AnimatePresence>
              {panel && isDesktop && (
                <motion.div
                  key={selectedId}
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 24 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  className="absolute right-3 top-3 bottom-3 z-30 w-[22rem] overflow-auto rounded-2xl"
                >
                  {panel}
                </motion.div>
              )}
            </AnimatePresence>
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

      {/* Điện thoại: ngăn kéo từ dưới lên, có tay nắm — gọn (tên + nút chính) hoặc mở rộng (đủ thông tin) */}
      <AnimatePresence>
        {panel && !isDesktop && (
          <motion.div
            key={selectedId}
            role="dialog"
            aria-label={`Thông tin ${selected?.display_name ?? ''}`}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            className={`fixed inset-x-0 bottom-0 z-40 rounded-t-3xl bg-bg shadow-[0_-10px_30px_rgba(0,0,0,0.18)] flex flex-col ${sheetOpen ? 'max-h-[72vh]' : ''}`}
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
          >
            <button type="button" onClick={() => setSheetOpen(v => !v)} aria-label={sheetOpen ? 'Thu nhỏ bảng thông tin' : 'Mở rộng bảng thông tin'} aria-expanded={sheetOpen} className="w-full h-7 flex items-center justify-center flex-shrink-0">
              <span className="block w-12 h-1.5 rounded-full bg-border" />
            </button>
            <div className="overflow-auto px-3 pb-3">{panel}</div>
          </motion.div>
        )}
      </AnimatePresence>

      <ExportDialog open={exportOpen} gid={gid} isGroupAdmin={isGroupAdmin} onClose={() => setExportOpen(false)} />
      <PersonForm open={addFirst} gid={gid} branches={branches.map(b => ({ id: b.id, name: b.name }))} defaultFamilyId={currentFamily?.id} onClose={() => setAddFirst(false)} onSaved={() => void load({ root: null, direction, depth })} />
      {add && addAnchor && (
        <AddRelativeModal
          open
          gid={gid}
          anchor={addAnchor}
          mode={add.mode}
          onClose={() => setAdd(null)}
          onDone={newId => void afterAdd(add.anchorId, add.mode, newId)}
          onOpenProfile={id => navigate(`/family-tree/people/${id}`)}
        />
      )}

      <Modal open={helpOpen} onClose={() => setHelpOpen(false)} title="Cách dùng cây gia đình" size="md">
        <div className="space-y-4 text-[15px] text-ink-soft">
          <ul className="space-y-2.5">
            <li><strong className="text-ink">Bấm vào một người</strong> để xem thông tin và biết mình gọi người đó là gì.</li>
            <li><strong className="text-ink">Thêm người thân:</strong> sau khi bấm vào một người, dùng các nút <strong>+ Cha mẹ · + Vợ/chồng · + Con · + Anh chị em</strong> ngay dưới thẻ.</li>
            <li><strong className="text-ink">Kéo</strong> để di chuyển; <strong className="text-ink">cuộn chuột</strong> hoặc <strong className="text-ink">chụm hai ngón</strong> để phóng to, thu nhỏ.</li>
            <li>Nút <strong className="text-ink">+3</strong> dưới thẻ: mở thêm con cháu; <strong className="text-ink">−</strong> để thu gọn.</li>
          </ul>
          <div className="rounded-2xl bg-warm-50 p-3.5 space-y-1.5 text-sm" aria-label="Chú giải">
            <p className="font-bold text-ink">Chú giải</p>
            <p><span className="inline-block w-3 h-3 rounded-sm bg-sky-500 align-middle mr-1.5" aria-hidden="true" />Viền xanh: Nam · <span className="inline-block w-3 h-3 rounded-sm bg-rose-400 align-middle mx-1.5" aria-hidden="true" />viền hồng: Nữ</p>
            <p><span aria-hidden="true" className="text-primary font-bold">♥</span> Hai thẻ nối nhau: vợ chồng · <span aria-hidden="true" className="font-bold">×</span> đã kết thúc (nét đứt)</p>
            <p>Dải màu và chữ <strong>Đời N</strong> bên trái: thế hệ thứ N</p>
            <p>Nét liền: con ruột · nét đứt: con nuôi / con riêng</p>
            <p>Thẻ nền xám nhạt và chữ “Đã mất”: người đã mất</p>
          </div>
          <div className="flex justify-end"><Button onClick={() => setHelpOpen(false)}>Đã hiểu</Button></div>
        </div>
      </Modal>
    </div>
  )
}
