import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type TouchEvent } from 'react'
import { createPortal } from 'react-dom'
import type { TreeData } from '../../services/familyTreeTypes'
import { Icon } from '../../components/Icon'
import { toast } from '../../store/useToastStore'
import { buildHouseholds, householdName, livingCount, routeToAncestral, type LivesWith, type PersonId } from './buildHouseholds'
import { houseBox, layoutHouseholds, roadPath, type PlacedHouse } from './layoutHouseholds'
import { generateDecorations } from './decorations'
import { FamilyMap, type MapHouseView } from './FamilyMap'
import { ADULT_AGE, HouseholdPanel } from './HouseholdPanel'
import { mc } from './mapAssets'

/** true khi màn hình khớp `query`. */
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

const MIN_PX = 680 / 960 // bản đồ không nhỏ hơn 680px (chữ trên biển tên còn đọc được)
const MOBILE_ZOOM = 1.35 // mở màn trên điện thoại: phóng vào nhà của người dùng
const ZOOM_MIN = 1, ZOOM_MAX = 3

interface FamilyMapViewProps {
  data: TreeData
  gid: string
  myPersonId: string | null
  canEdit: Record<string, boolean>
  ensureCanEdit: (personId: string) => void
  /** Mở luồng thêm vợ/chồng có sẵn của app cho người này. */
  onMarry: (personId: PersonId) => void
  /** Người vừa thêm vợ/chồng xong — bản đồ dựng nhà mới cho họ thì chạy hiệu ứng tách nhà + toast. */
  marriedPersonId: string | null
  onMarriedShown: () => void
  onOpenPerson: (personId: PersonId) => void
}

/**
 * Bản đồ dòng họ (BAN_DO_DONG_HO.md §9–§10): bản đồ + bảng chi tiết nhà.
 * ≥1024: bản đồ trái + bảng phải 380 · 768: bản đồ trên, bảng dưới, minimap góc trên phải ·
 * <768: bản đồ kéo/phóng, mở màn phóng vào nhà mình, bảng là bottom sheet, minimap góc dưới trái.
 */
export function FamilyMapView({ data, gid, myPersonId, canEdit, ensureCanEdit, onMarry, marriedPersonId, onMarriedShown, onOpenPerson }: FamilyMapViewProps) {
  const isDesktop = useMedia('(min-width: 1024px)')
  const isMobile = !useMedia('(min-width: 768px)')
  const now = new Date().getFullYear()

  // TODO(ban-do-dong-ho) §3.2: backend chưa có trường livesWith — ghi đè "ở chung bố mẹ / ra ở riêng" lưu tạm trên máy.
  const lwKey = `gm-map-liveswith-${gid}`
  const [livesWith, setLivesWith] = useState<Record<PersonId, LivesWith>>(() => {
    try { return JSON.parse(localStorage.getItem(lwKey) ?? '{}') as Record<PersonId, LivesWith> } catch { return {} }
  })
  const setLw = useCallback((pid: PersonId, v: LivesWith) => {
    setLivesWith(prev => {
      const next = { ...prev, [pid]: v }
      try { localStorage.setItem(lwKey, JSON.stringify(next)) } catch { /* không lưu được thì chỉ đổi trong phiên */ }
      return next
    })
  }, [lwKey])

  const model = useMemo(() => buildHouseholds(data, { myPersonId, livesWith }), [data, myPersonId, livesWith])
  const names = useMemo(() => new Map(model.households.map(h => [h.id, householdName(h, model.persons)] as const)), [model])
  const layout = useMemo(() => layoutHouseholds(model.households, names), [model, names])
  const views: MapHouseView[] = useMemo(() => model.households.map(h => ({
    household: h,
    name: names.get(h.id) ?? '',
    living: livingCount(h, model.persons),
    hasYou: [h.head, h.spouse, ...h.children, ...h.childSpouses].some(id => !!id && model.persons.get(id)?.isCurrentUser),
  })), [model, names])
  const ancestral = model.households.find(h => h.isAncestral) ?? model.households[0] ?? null
  const decorations = useMemo(() => generateDecorations({
    seed: gid,
    layout,
    roads: model.households.filter(h => h.parentHouseholdId).map(h => ({ from: layout.houses.get(h.parentHouseholdId as string) as PlacedHouse, to: layout.houses.get(h.id) as PlacedHouse })).filter(r => r.from && r.to),
    ancestral: ancestral ? layout.houses.get(ancestral.id) ?? null : null,
  }), [gid, layout, model, ancestral])

  const myHouseId = (myPersonId && model.homeOf.get(myPersonId)) || ancestral?.id || null
  const [selectedId, setSelectedId] = useState<string | null>(myHouseId)
  const [freshId, setFreshId] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  // Người dùng chưa tự chọn nhà nào thì luôn đứng ở nhà của mình — `myPersonId` có thể về sau dữ liệu cây (gọi API riêng).
  const userPicked = useRef(false)
  useEffect(() => {
    if (!userPicked.current || !selectedId || !model.households.some(h => h.id === selectedId)) setSelectedId(myHouseId)
  }, [model, selectedId, myHouseId])

  const selected = model.households.find(h => h.id === selectedId) ?? null
  const route = useMemo(() => (selected ? routeToAncestral(selected.id, model.households) : []), [selected, model])
  const routeIds = useMemo(() => new Set(route.map(h => h.id)), [route])

  // Con ≥ 18 tuổi đang ở cùng → nút "Lập gia đình" (cần quyền sửa: hỏi máy chủ một lần cho mỗi người).
  const adults = useMemo(() => (selected ? selected.children.filter(id => {
    const p = model.persons.get(id)
    return !!p && !p.isDeceased && !!p.birthYear && now - p.birthYear >= ADULT_AGE && livesWith[id] !== 'parents'
  }) : []), [selected, model, now, livesWith])
  useEffect(() => { adults.forEach(ensureCanEdit) }, [adults, ensureCanEdit])

  // Ô đất trống ở đời kế tiếp, cạnh nhà đang chọn, không đè nhà khác.
  const slots = useMemo(() => {
    if (!selected) return []
    const base = layout.houses.get(selected.id)
    if (!base) return []
    const y = layout.genY(selected.generation + 1)
    const taken = [...layout.houses.values()].filter(p => p.y === y).map(houseBox)
    const out: Array<{ x: number; y: number }> = []
    for (let i = 0; i < adults.length; i++) {
      for (const k of [0, 1, -1, 2, -2, 3, -3]) {
        const x = base.x + (k + (i % 2 ? 0.5 : 0)) * 150
        const box = { x1: x - 60, x2: x + 60 }
        if (x < layout.minX + 90 || x > layout.minX + layout.width - 70) continue
        if (taken.some(b => b.x1 < box.x2 && b.x2 > box.x1) || out.some(s => Math.abs(s.x - x) < 130)) continue
        out.push({ x, y }); break
      }
    }
    return out
  }, [selected, layout, adults])

  // Sau khi thêm vợ/chồng: nhà mới xuất hiện → đường vẽ dần, nhà bật lên, toast (§9).
  useEffect(() => {
    if (!marriedPersonId) return
    const h = model.households.find(x => x.head === marriedPersonId)
    if (!h) return
    userPicked.current = true
    setFreshId(h.id); setSelectedId(h.id)
    const p = model.persons.get(marriedPersonId)
    toast.success(`Đã tách nhà mới cho ${p?.shortName ?? ''}, nối đường về ${h.parentHouseholdId ? names.get(h.parentHouseholdId) : 'nhà tổ'}`)
    onMarriedShown()
  }, [marriedPersonId, model, names, onMarriedShown])
  // Hết hiệu ứng (đường vẽ 1s, nhà bật lên trễ 0.8s + 0.6s) thì bỏ trạng thái "mới".
  useEffect(() => {
    if (!freshId) return
    const t = window.setTimeout(() => setFreshId(null), 2200)
    return () => window.clearTimeout(t)
  }, [freshId])

  // ── Kích thước, phóng, kéo ────────────────────────────────────────────────
  const scroller = useRef<HTMLDivElement>(null)
  const [boxW, setBoxW] = useState(0)
  const [zoom, setZoom] = useState(isMobile ? MOBILE_ZOOM : 1)
  const [view, setView] = useState({ left: 0, top: 0, w: 0, h: 0, sw: 0 })
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    const ro = new ResizeObserver(() => setBoxW(el.clientWidth))
    ro.observe(el); setBoxW(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  const px = Math.max(MIN_PX, (boxW || 960) / 960) * zoom
  const svgW = Math.round(layout.width * px), svgH = Math.round(layout.height * px)

  const readView = useCallback(() => {
    const el = scroller.current
    if (el) setView({ left: el.scrollLeft, top: el.scrollTop, w: el.clientWidth, h: el.clientHeight, sw: el.scrollWidth })
  }, [])
  useEffect(readView, [svgW, svgH, readView])

  const centerOnHouse = useCallback((id: string | null, behavior: ScrollBehavior = 'auto') => {
    const el = scroller.current, p = id ? layout.houses.get(id) : null
    if (!el || !p) return
    el.scrollTo({ left: (p.x - layout.minX) * px - el.clientWidth / 2, top: (p.y - 40) * px - el.clientHeight / 2, behavior })
  }, [layout, px])
  // Mở màn: phóng vào nhà của người dùng (điện thoại) / căn giữa khi bản đồ rộng hơn khung.
  const opened = useRef<string | null>(null)
  useEffect(() => {
    // Căn lại khi biết nhà của mình (lần đầu, hoặc khi `myPersonId` về muộn) — trừ khi người dùng đã tự chọn/kéo.
    if (!boxW || !myHouseId || opened.current === myHouseId || userPicked.current) return
    opened.current = myHouseId
    requestAnimationFrame(() => centerOnHouse(myHouseId))
  }, [boxW, centerOnHouse, myHouseId])

  const zoomTo = useCallback((z: number) => {
    const el = scroller.current
    const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z))
    if (!el) { setZoom(next); return }
    const cx = (el.scrollLeft + el.clientWidth / 2) / (svgW || 1), cy = (el.scrollTop + el.clientHeight / 2) / (svgH || 1)
    setZoom(next)
    requestAnimationFrame(() => {
      el.scrollLeft = cx * el.scrollWidth - el.clientWidth / 2
      el.scrollTop = cy * el.scrollHeight - el.clientHeight / 2
    })
  }, [svgW, svgH])

  // Chụm hai ngón để phóng (kéo một ngón là cuộn gốc của vùng bản đồ).
  const pinch = useRef<{ d: number; z: number } | null>(null)
  const dist = (e: TouchEvent): number => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY)
  const onTouchStart = (e: TouchEvent): void => { if (e.touches.length === 2) pinch.current = { d: dist(e), z: zoom } }
  const onTouchMove = (e: TouchEvent): void => { if (e.touches.length === 2 && pinch.current) zoomTo(pinch.current.z * (dist(e) / pinch.current.d)) }
  const onTouchEnd = (): void => { pinch.current = null }

  const reset = (): void => {
    userPicked.current = false
    setSelectedId(myHouseId); setFreshId(null)
    const z = isMobile ? MOBILE_ZOOM : 1
    setZoom(z)
    requestAnimationFrame(() => centerOnHouse(myHouseId, 'smooth'))
    toast.info('Đã đặt lại bản đồ')
  }

  const pick = useCallback((id: string) => { userPicked.current = true; setSelectedId(id); setFreshId(null); if (isMobile) setSheetOpen(false) }, [isMobile])

  const overflowRight = view.left + view.w < view.sw - 2
  const showMinimap = !isDesktop

  const panel = selected ? (
    <HouseholdPanel
      household={selected}
      name={names.get(selected.id) ?? ''}
      route={route.map(h => ({ id: h.id, name: names.get(h.id) ?? '' }))}
      persons={model.persons}
      nameOf={id => names.get(id) ?? ''}
      now={now}
      canMarry={id => !!canEdit[id]}
      onMarry={onMarry}
      onLivesWith={setLw}
      onOpenPerson={onOpenPerson}
      stayingMarried={Object.entries(livesWith).filter(([, v]) => v === 'parents').map(([k]) => k)}
    />
  ) : null

  // Số đời tính theo người (con ở chung nhà bố mẹ thuộc đời kế tiếp), không theo số tầng nhà.
  const gens = model.households.reduce((g, h) => Math.max(g, h.generation + (h.children.length ? 1 : 0)), 0)
  const people = model.persons.size

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start animate-fade-in">
      <section aria-label="Bản đồ dòng họ" className="min-w-0 rounded-[20px] border border-border bg-surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border px-4 py-3">
          <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] font-semibold text-ink-soft" aria-label="Chú giải bản đồ">
            <li className="flex items-center gap-1.5"><svg width="26" height="8" aria-hidden><rect x="1" y="1" width="24" height="6" rx="3" style={{ fill: mc('road'), stroke: mc('road-edge') }} strokeWidth="2" /></svg>Đường nối nhà con về nhà bố mẹ</li>
            <li className="flex items-center gap-1.5"><svg width="26" height="8" aria-hidden><line x1="2" y1="4" x2="24" y2="4" style={{ stroke: mc('route') }} strokeWidth="4" strokeDasharray="6 4" strokeLinecap="round" /></svg>Đường về nhà tổ</li>
            <li className="flex items-center gap-1.5"><svg width="12" height="12" aria-hidden><circle cx="6" cy="6" r="4" style={{ fill: mc('route') }} /></svg>Bạn</li>
          </ul>
          <button type="button" onClick={reset} className="min-h-[40px] rounded-full border-[1.5px] border-primary px-4 text-[13px] font-extrabold text-primary-dark hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">Đặt lại bản đồ</button>
        </div>

        <div className="relative">
          <div
            ref={scroller}
            onScroll={readView}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
            className={`overflow-auto overscroll-contain ${isMobile ? 'max-h-[62vh]' : isDesktop ? 'max-h-[78vh]' : 'max-h-[70vh]'}`}
            style={{ backgroundColor: mc('grass'), touchAction: 'pan-x pan-y' }}
          >
            <FamilyMap
              layout={layout}
              houses={views}
              decorations={decorations}
              selectedId={selectedId}
              freshId={freshId}
              routeIds={routeIds}
              slots={slots}
              onSelect={pick}
              title={`Bản đồ làng các ngôi nhà trong dòng họ — ${views.length} ngôi nhà`}
              style={{ width: svgW || '100%', height: svgH || 'auto' }}
            />
          </div>

          {/* Dải mờ 40px ở mép phải: còn nội dung bên phải. */}
          {overflowRight && <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-10" style={{ background: `linear-gradient(to left, ${mc('grass')}, ${mc('grass', 0)})` }} />}

          <div className={`absolute ${isMobile ? 'right-3 bottom-3' : 'left-3 bottom-3'} flex flex-col gap-1.5`}>
            <button type="button" onClick={() => zoomTo(zoom * 1.25)} disabled={zoom >= ZOOM_MAX} aria-label="Phóng to bản đồ" className="h-10 w-10 rounded-xl border border-border bg-surface/95 text-ink shadow-sm flex items-center justify-center disabled:opacity-40"><Icon name="plus" size={18} /></button>
            <button type="button" onClick={() => zoomTo(zoom / 1.25)} disabled={zoom <= ZOOM_MIN} aria-label="Thu nhỏ bản đồ" className="h-10 w-10 rounded-xl border border-border bg-surface/95 text-ink shadow-sm flex items-center justify-center disabled:opacity-40"><Icon name="minus" size={18} /></button>
          </div>

          {showMinimap && (
            <Minimap
              className={isMobile ? 'left-3 bottom-3' : 'right-3 top-3'}
              layout={layout}
              views={views}
              selectedId={selectedId}
              rect={{ x: layout.minX + view.left / px, y: view.top / px, w: view.w / px, h: view.h / px }}
              onJump={(x, y) => { const el = scroller.current; if (el) el.scrollTo({ left: (x - layout.minX) * px - el.clientWidth / 2, top: y * px - el.clientHeight / 2, behavior: 'smooth' }) }}
            />
          )}
        </div>

        <p className="border-t border-border px-4 py-2.5 text-[13px] text-ink-soft">
          {gens} đời · {people} người · {views.length} ngôi nhà. Bấm vào một ngôi nhà để xem ai đang ở — người đã khuất chỉ hiện trong chi tiết nhà.
        </p>
      </section>

      {panel && !isMobile && (
        <aside aria-live="polite" className={`rounded-[20px] border border-border bg-surface p-5 min-w-0 ${isDesktop ? 'lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-auto' : ''}`}>{panel}</aside>
      )}

      {/* Điện thoại: bảng chi tiết là bottom sheet — gọn (tên nhà) hoặc mở rộng. Render qua portal: khung trang có transform
          (hiệu ứng chuyển trang) làm `fixed` bám theo trang thay vì màn hình; đặt ngay trên thanh điều hướng dưới (72px). */}
      {panel && isMobile && selected && <div aria-hidden className="h-24" />}
      {panel && isMobile && selected && createPortal(
        <div role="dialog" aria-label={`Chi tiết ${names.get(selected.id) ?? ''}`} className={`fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-40 rounded-t-3xl border-t border-border bg-surface shadow-[0_-10px_30px_rgb(var(--map-shadow)/0.18)] flex flex-col ${sheetOpen ? 'max-h-[calc(100vh-160px)]' : ''}`}>
          <button type="button" onClick={() => setSheetOpen(v => !v)} aria-expanded={sheetOpen} aria-label={sheetOpen ? 'Thu nhỏ chi tiết nhà' : 'Mở chi tiết nhà'} className="w-full flex flex-col items-center gap-1.5 pt-2 pb-3 px-4 flex-shrink-0">
            <span className="block w-12 h-1.5 rounded-full bg-border" />
            {!sheetOpen && (
              <span className="w-full flex items-center justify-between gap-3 text-left">
                <span className="min-w-0">
                  <span className="block text-xs font-extrabold uppercase tracking-[0.08em] text-primary-dark">Đời {selected.generation}</span>
                  <span className="block font-display text-lg font-bold text-ink truncate">{names.get(selected.id)} · {livingCount(selected, model.persons)} người đang ở</span>
                </span>
                <Icon name="caret-up" size={20} className="text-ink-soft flex-shrink-0" />
              </span>
            )}
          </button>
          {sheetOpen && <div className="overflow-auto px-4 pb-4">{panel}</div>}
        </div>,
        document.body,
      )}
    </div>
  )
}

function Minimap({ layout, views, selectedId, rect, onJump, className }: {
  layout: ReturnType<typeof layoutHouseholds>
  views: MapHouseView[]
  selectedId: string | null
  rect: { x: number; y: number; w: number; h: number }
  onJump: (x: number, y: number) => void
  className: string
}) {
  const W = 132, H = Math.round((W * layout.height) / layout.width)
  const ref = useRef<SVGSVGElement>(null)
  const jump = (e: MouseEvent<SVGSVGElement>): void => {
    const b = ref.current?.getBoundingClientRect()
    if (!b) return
    onJump(layout.minX + ((e.clientX - b.left) / b.width) * layout.width, ((e.clientY - b.top) / b.height) * layout.height)
  }
  return (
    <svg ref={ref} width={W} height={H} viewBox={`${layout.minX} 0 ${layout.width} ${layout.height}`} onClick={jump}
      role="img" aria-label="Bản đồ thu nhỏ — bấm để tới vùng đó"
      className={`absolute ${className} cursor-pointer rounded-xl border-2 border-surface shadow-md`} style={{ backgroundColor: mc('grass') }}>
      {views.filter(v => v.household.parentHouseholdId).map(v => {
        const a = layout.houses.get(v.household.parentHouseholdId as string), b = layout.houses.get(v.household.id)
        return a && b ? <path key={v.household.id} d={roadPath(a, b)} fill="none" style={{ stroke: mc('road-edge') }} strokeWidth="22" strokeLinecap="round" /> : null
      })}
      {views.map(v => {
        const p = layout.houses.get(v.household.id)
        return p ? <rect key={v.household.id} x={p.x - 34 * p.scale} y={p.y - 50 * p.scale} width={68 * p.scale} height={56 * p.scale} rx="10" style={{ fill: mc(v.household.id === selectedId ? 'route' : 'tile') }} /> : null
      })}
      <rect x={rect.x} y={rect.y} width={Math.min(rect.w, layout.width)} height={Math.min(rect.h, layout.height)} fill="none" style={{ stroke: mc('sign-text') }} strokeWidth="8" rx="12" />
    </svg>
  )
}
