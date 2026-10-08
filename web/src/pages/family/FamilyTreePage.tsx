import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { authService } from '../../services/authService'
import { familyGroupService, FamilyBranch } from '../../services/familyGroupService'
import { familyTreeService, mergeTree, TreeData, TreeDirection, TreePerson } from '../../services/familyTreeService'
import { layoutTree } from '../../utils/treeLayout'
import { PageHeader } from '../../components/PageHeader'
import { PageLoader } from '../../components/Spinner'
import { EmptyState } from '../../components/EmptyState'
import { Button } from '../../components/Button'
import { Icon } from '../../components/Icon'
import { TreeCanvas } from '../../components/familyTree/TreeCanvas'
import { TreeToolbar } from '../../components/familyTree/TreeToolbar'
import { PersonQuickPanel } from '../../components/familyTree/PersonQuickPanel'
import { ElderTreeView } from '../../components/familyTree/ElderTreeView'
import { PersonForm } from '../../components/familyTree/PersonForm'
import { ExportDialog } from '../../components/familyTree/ExportDialog'

const DEFAULT_DEPTH = 4

function errText(e: unknown, fallback: string): string {
  const r = (e as { response?: { status?: number; data?: { error?: string } } })?.response
  // 404 từ cổng tính năng: đang thử nghiệm có kiểm soát (beta), dòng họ này chưa nằm trong danh sách
  if (r?.status === 404 && r.data?.error === 'Không tìm thấy') return 'Cây dòng họ đang thử nghiệm và chưa mở cho dòng họ của bạn. Vui lòng quay lại sau.'
  return r?.data?.error || fallback
}

/** Cây dòng họ — xem (TASK-043). Chỉ hiện khi cờ `family_tree` bật (GET /auth/config). */
export default function FamilyTreePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const user = useAuthStore(s => s.user)
  const currentFamily = useFamilyStore(s => s.currentFamily)
  const gid = currentFamily?.family_group_id
  const isElder = user?.role === 'elder'
  const isGroupAdmin = currentFamily?.group_role === 'group_admin'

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
  // Hộp gợi ý "Cách xem cây": ẩn được và nhớ lựa chọn (không hiện lại mỗi lần mở)
  const [tipHidden, setTipHidden] = useState<boolean>(() => { try { return localStorage.getItem('gm-tree-tip') === '1' } catch { return false } })
  const setTip = (hidden: boolean): void => { setTipHidden(hidden); try { if (hidden) localStorage.setItem('gm-tree-tip', '1'); else localStorage.removeItem('gm-tree-tip') } catch { /* không lưu được cũng không sao */ } }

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
      setError(errText(e, 'Không tải được cây dòng họ. Kiểm tra mạng rồi thử lại.'))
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

  const onSelect = useCallback((id: string, _ghost: boolean) => {
    setSelectedId(id)
    centerOn(id) // đưa người vừa chọn vào giữa phần nhìn thấy (chừa chỗ cho bảng thông tin)
  }, [centerOn])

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
    if (people.has(p.id) && layout?.byPerson.has(p.id)) { setSelectedId(p.id); centerOn(p.id) } else focusOn(p.id)
  }, [people, layout, centerOn, focusOn])

  const goHome = (): void => { if (focusRoot) { setFocusRoot(null); setDirection('descendants'); setDepth(DEFAULT_DEPTH) } else void load({ root: null, direction, depth }) }

  const bootstrap = async (): Promise<void> => {
    if (!gid) return
    setBootstrapBusy(true)
    try {
      const r = await familyTreeService.bootstrap(gid)
      setNotice(r.data.data.created ? `Đã tạo ${r.data.data.created} người từ danh sách thành viên.` : 'Mọi thành viên đã có trên cây.')
      await load({ root: null, direction, depth })
    } catch (e) { setNotice(errText(e, 'Không tạo được cây từ danh sách thành viên.')) } finally { setBootstrapBusy(false) }
  }

  // ── Trạng thái ngoài cây ─────────────────────────────────────────────────
  if (enabled === null) return <PageLoader />
  if (!enabled) {
    return <EmptyState icon="🌳" title="Cây dòng họ sắp ra mắt" message="Tính năng này chưa được mở cho dòng họ của bạn. Chúng tôi sẽ thông báo khi sẵn sàng." action={<Button variant="outline" onClick={() => navigate('/family-group')}>Về trang Dòng họ</Button>} />
  }
  if (!gid) return <EmptyState icon="🌳" title="Chưa có dòng họ" message="Hãy tạo hoặc tham gia một gia đình trước khi xem cây dòng họ." action={<Button onClick={() => navigate('/create-family')}>Tạo / tham gia gia đình</Button>} />
  if (isElder) {
    return (
      <div className="space-y-4">
        <PageHeader title="Cây gia đình" backTo="/elder-home" backLabel="Về trang chủ" />
        <ElderTreeView gid={gid} />
      </div>
    )
  }

  const selected = selectedId ? people.get(selectedId) ?? null : null
  const gens = (data?.persons ?? []).map(p => p.generation).filter((g): g is number => typeof g === 'number')
  const genCount = gens.length ? Math.max(...gens) - Math.min(...gens) + 1 : 0
  const branchName = (id: string | null): string | undefined => branches.find(b => b.id === id)?.name

  return (
    <div className="space-y-4">
      <PageHeader
        title="Cây dòng họ"
        subtitle={data ? `Dòng họ có ${data.total_persons} người${genCount > 1 ? ` · ${genCount} đời` : ''}${branches.length > 1 ? ` · ${branches.length} nhánh` : ''}${data.truncated ? ' · đang hiện một phần' : ''}` : undefined}
        backTo="/family-group"
        backLabel="Dòng họ"
        icon={<Icon name="users" size={28} />}
        actions={
          <div className="flex gap-2">
            {isGroupAdmin && <Button size="sm" onClick={() => setAddFirst(true)}>＋ Thêm người</Button>}
            <Button variant="outline" size="sm" onClick={() => setExportOpen(true)}>Xuất / In</Button>
            {isGroupAdmin && <Button variant="outline" size="sm" onClick={() => navigate('/family-tree/build')}>Dựng cây nhanh</Button>}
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
        onMe={myPersonId ? () => { if (layout?.byPerson.has(myPersonId)) { setSelectedId(myPersonId); centerOn(myPersonId) } else focusOn(myPersonId) } : undefined}
        focusMode={!!focusRoot}
      />

      {notice && <p role="status" className="text-sm font-medium text-secondary bg-secondary-light rounded-xl px-3 py-2">{notice}</p>}
      {data?.truncated && <p role="status" className="text-sm font-medium text-secondary bg-secondary-light rounded-xl px-3 py-2">Cây rất lớn nên chỉ hiện một phần. Hãy chọn một người rồi bấm “Chỉ xem quanh người này” để xem kỹ từng nhánh.</p>}

      {loading && !data && <PageLoader message="Đang vẽ cây dòng họ…" />}
      {error && (
        <EmptyState icon="🌳" title="Chưa xem được cây" message={error} action={<Button onClick={() => void load({ root: focusRoot, direction, depth })}>Thử lại</Button>} />
      )}

      {!error && data && data.persons.length === 0 && (
        <EmptyState
          icon="🌱"
          title="Cây dòng họ còn trống"
          message={isGroupAdmin ? 'Bắt đầu bằng cách tạo cây từ danh sách thành viên đang có trong dòng họ. Sau đó bạn nối cha mẹ, con cái, vợ chồng.' : 'Quản trị dòng họ chưa dựng cây. Bạn sẽ thấy cây ở đây khi đã có người.'}
          action={isGroupAdmin ? <div className="flex flex-wrap justify-center gap-2"><Button loading={bootstrapBusy} onClick={() => void bootstrap()}>Bắt đầu dựng cây</Button><Button variant="outline" onClick={() => setAddFirst(true)}>Thêm người đầu tiên</Button><Button variant="outline" onClick={() => navigate('/family-tree/build')}>Dựng cây từng bước</Button></div> : undefined}
        />
      )}

      {!error && layout && layout.nodes.length > 0 && (
        <div className="space-y-4">
          <div className="relative">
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
              reserveRight={selected ? 372 : 0}
              className="h-[60vh] lg:h-[68vh] min-h-[380px]"
            />
            {selected && (
              // Điện thoại: ngăn kéo từ dưới lên (không phải cuộn xuống tìm). Màn hình lớn: bảng nổi ở góc phải vùng vẽ — vùng vẽ luôn rộng hết cỡ.
              <div className="fixed inset-x-0 bottom-0 z-40 max-h-[56vh] overflow-auto rounded-t-3xl bg-bg p-3 shadow-[0_-10px_30px_rgba(0,0,0,0.18)] lg:absolute lg:inset-auto lg:right-3 lg:top-3 lg:bottom-3 lg:z-30 lg:w-[22rem] lg:max-h-none lg:overflow-auto lg:rounded-2xl lg:bg-transparent lg:p-0 lg:shadow-none">
              <PersonQuickPanel
                gid={gid}
                person={selected}
                myPersonId={myPersonId}
                branchName={branchName(selected.family_id)}
                onFocus={focusOn}
                onClose={() => setSelectedId(null)}
                onOpenProfile={id => navigate(`/family-tree/people/${id}`)}
                hasParents={data?.parents.some(e => e.child_id === selected.id) ?? false}
                onChanged={() => void load({ root: focusRoot, direction, depth })}
                version={data}
              />
              </div>
            )}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {tipHidden ? (
              <button type="button" onClick={() => setTip(false)} className="w-full text-left bg-surface border border-border rounded-2xl px-4 py-3 text-sm font-semibold text-primary hover:bg-primary-light">💡 Xem gợi ý cách dùng cây</button>
            ) : (
              <div className="bg-surface border border-border rounded-2xl p-4 text-[15px] text-ink-soft space-y-2.5">
                <p className="font-bold text-ink text-base">💡 Cách xem cây</p>
                <p><span aria-hidden="true">👆</span> <strong>Bấm vào một người</strong> để xem thông tin và biết mình gọi người đó là gì.</p>
                <p><span aria-hidden="true">✋</span> <strong>Kéo</strong> để di chuyển; <strong>cuộn chuột</strong> hoặc <strong>chụm hai ngón</strong> để phóng to, thu nhỏ.</p>
                <p><span aria-hidden="true">➕</span> Nút <strong>+3</strong> dưới thẻ: bấm để mở thêm con cháu; <strong>−</strong> để thu gọn.</p>
                <button type="button" onClick={() => setTip(true)} className="mt-1 min-h-[40px] px-4 rounded-xl border border-border bg-bg font-semibold text-ink hover:bg-primary-light">Đã hiểu, ẩn đi</button>
              </div>
            )}
            <div className="bg-surface border border-border rounded-2xl p-3.5 text-[13px] text-ink-soft space-y-1" aria-label="Chú giải">
              <p className="font-semibold text-ink text-sm">Chú giải</p>
              <p><span className="inline-block w-3 h-3 rounded-sm bg-sky-500 align-middle mr-1.5" aria-hidden="true" />Viền xanh: Nam · <span className="inline-block w-3 h-3 rounded-sm bg-rose-400 align-middle mx-1.5" aria-hidden="true" />viền hồng: Nữ</p>
              <p><span aria-hidden="true" className="text-primary font-bold">♥</span> Hai thẻ nối nhau: vợ chồng · <span aria-hidden="true" className="font-bold">×</span> đã kết thúc (nét đứt)</p>
              <p>Dải màu và chữ <strong>Đời N</strong> bên trái: thế hệ thứ N của dòng họ</p>
              <p>Nét liền: con ruột · nét đứt: con nuôi / con riêng</p>
              <p>Thẻ nền xám nhạt: người đã mất</p>
            </div>
          </div>
        </div>
      )}
<ExportDialog open={exportOpen} gid={gid} isGroupAdmin={isGroupAdmin} onClose={() => setExportOpen(false)} />
<PersonForm open={addFirst} gid={gid} branches={branches.map(b => ({ id: b.id, name: b.name }))} defaultFamilyId={currentFamily?.id} onClose={() => setAddFirst(false)} onSaved={() => void load({ root: null, direction, depth })} />
    </div>
  )
}
