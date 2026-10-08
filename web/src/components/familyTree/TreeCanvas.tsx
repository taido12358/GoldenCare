import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { TreeLayout } from '../../utils/treeLayout'
import type { TreePerson } from '../../services/familyTreeService'
import { PersonCard } from './PersonCard'

interface TreeCanvasProps {
  layout: TreeLayout
  people: Map<string, TreePerson>
  selectedId: string | null
  /** làm mờ thẻ không thuộc nhánh này (null = không lọc) */
  highlightFamilyId: string | null
  childCount: Map<string, number>
  onSelect: (personId: string, ghost: boolean) => void
  onToggle: (personId: string) => void
  /** Đổi `nonce` để yêu cầu: vừa khít toàn cây / cuộn tới một người */
  fit: { nonce: number }
  /** người của tôi: cây lớn mở ở mức đọc được, căn giữa vào người này (nếu không có thì vào gốc dòng họ) */
  homeId?: string | null
  focus: { personId: string | null; nonce: number }
  className?: string
}

interface View { x: number; y: number; k: number }
const MIN_K = 0.04
const MAX_K = 2.2
/** mức thu phóng nhỏ nhất mà chữ trên thẻ còn đọc thoải mái khi mở cây */
const READABLE_K = 0.65
const CULL_ABOVE = 250

/**
 * Khung vẽ cây: kéo (chuột/cảm ứng), thu phóng (cuộn chuột, chụm 2 ngón, nút, phím +/−), phím mũi tên để dịch.
 * Thẻ là phần tử HTML (dễ truy cập), đường nối là một SVG chung. Trong lúc kéo chỉ đổi `transform` bằng ref (không render lại
 * React); cây lớn (> 250 thẻ) chỉ dựng các thẻ đang trong khung nhìn.
 */
export function TreeCanvas({ layout, people, selectedId, highlightFamilyId, childCount, onSelect, onToggle, fit, focus, homeId, className = '' }: TreeCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const view = useRef<View>({ x: 0, y: 0, k: 1 })
  const [zoomPct, setZoomPct] = useState(100)
  const [visible, setVisible] = useState<Set<string> | null>(null)
  const rafRef = useRef<number | null>(null)
  const culling = layout.nodes.length > CULL_ABOVE

  const apply = useCallback(() => {
    const w = worldRef.current
    if (w) w.style.transform = `translate(${view.current.x}px, ${view.current.y}px) scale(${view.current.k})`
  }, [])

  const updateVisible = useCallback(() => {
    if (!culling) { setVisible(null); return }
    const host = hostRef.current; if (!host) return
    const { x, y, k } = view.current
    const r = host.getBoundingClientRect()
    const m = 240 / k
    const x0 = -x / k - m; const y0 = -y / k - m; const x1 = (r.width - x) / k + m; const y1 = (r.height - y) / k + m
    const s = new Set<string>()
    for (const n of layout.nodes) if (n.x + n.w >= x0 && n.x <= x1 && n.y + n.h >= y0 && n.y <= y1) s.add(n.key)
    setVisible(s)
  }, [culling, layout.nodes])

  const schedule = useCallback(() => {
    if (rafRef.current !== null) return
    rafRef.current = requestAnimationFrame(() => { rafRef.current = null; apply(); setZoomPct(Math.round(view.current.k * 100)) })
  }, [apply])

  // cập nhật tập thẻ hiển thị (cây lớn) — chậm hơn việc di chuyển để không giật
  const visTimer = useRef<number | null>(null)
  const scheduleVisible = useCallback(() => {
    if (!culling) return
    if (visTimer.current !== null) return
    visTimer.current = window.setTimeout(() => { visTimer.current = null; updateVisible() }, 90)
  }, [culling, updateVisible])

  const setView = useCallback((v: View, immediate = false) => {
    view.current = { x: v.x, y: v.y, k: Math.min(MAX_K, Math.max(MIN_K, v.k)) }
    if (immediate) { apply(); setZoomPct(Math.round(view.current.k * 100)) } else schedule()
    scheduleVisible()
  }, [apply, schedule, scheduleVisible])

  const zoomAt = useCallback((cx: number, cy: number, factor: number) => {
    const { x, y, k } = view.current
    const nk = Math.min(MAX_K, Math.max(MIN_K, k * factor))
    const f = nk / k
    setView({ x: cx - (cx - x) * f, y: cy - (cy - y) * f, k: nk })
  }, [setView])

  // all=true ("Xem toàn bộ"/phím 0): thu nhỏ cho thấy HẾT cây. all=false (mở trang): cây nhỏ phóng to tới 115%; cây lớn KHÔNG thu tới mức
  // chữ không đọc được — mở ở mức 65% và căn giữa vào "chỗ của tôi" (hoặc gốc dòng họ), người dùng kéo để xem tiếp.
  const fitAll = useCallback((all = false) => {
    const host = hostRef.current; if (!host || !layout.width) return
    const r = host.getBoundingClientRect()
    const kFit = Math.min(r.width / layout.width, r.height / layout.height) * 0.95
    if (all || kFit >= READABLE_K) {
      const k = Math.min(1.15, Math.max(MIN_K, kFit))
      setView({ k, x: (r.width - layout.width * k) / 2, y: Math.max(8, (r.height - layout.height * k) / 2) }, true)
    } else {
      const mine = homeId ? layout.byPerson.get(homeId) : undefined
      let target = mine
      if (!target) { // gốc: thẻ cao nhất, gần giữa nhất theo chiều ngang
        const top = Math.min(...layout.nodes.map(n => n.y))
        target = layout.nodes.filter(n => n.y === top).sort((a, b) => Math.abs(a.x + a.w / 2 - layout.width / 2) - Math.abs(b.x + b.w / 2 - layout.width / 2))[0]
      }
      if (!target) return
      const k = READABLE_K
      setView({ k, x: r.width / 2 - (target.x + target.w / 2) * k, y: r.height * (mine ? 0.42 : 0.2) - target.y * k }, true)
    }
    updateVisible()
  }, [layout.width, layout.height, layout.nodes, layout.byPerson, homeId, setView, updateVisible])

  const centerOn = useCallback((personId: string) => {
    const host = hostRef.current; const n = layout.byPerson.get(personId); if (!host || !n) return
    const r = host.getBoundingClientRect()
    const k = Math.min(1, Math.max(0.6, view.current.k))
    setView({ k, x: r.width / 2 - (n.x + n.w / 2) * k, y: r.height / 2 - (n.y + n.h / 2) * k }, true)
    updateVisible()
  }, [layout.byPerson, setView, updateVisible])

  // Vừa khít khi dữ liệu mới nạp hoặc khi được yêu cầu
  // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ vừa khít khi trang yêu cầu (đổi nonce), không tự nhảy khi mở rộng/thu gọn nhánh
  useLayoutEffect(() => { fitAll() }, [fit.nonce])
  useEffect(() => { if (focus.personId) centerOn(focus.personId) }, [focus.nonce, focus.personId, centerOn])
  useEffect(() => () => { if (rafRef.current !== null) cancelAnimationFrame(rafRef.current); if (visTimer.current !== null) clearTimeout(visTimer.current) }, [])

  // Cuộn chuột = thu phóng quanh con trỏ (cần listener không-passive để chặn cuộn trang)
  useEffect(() => {
    const host = hostRef.current; if (!host) return
    const onWheel = (e: WheelEvent): void => {
      e.preventDefault()
      const r = host.getBoundingClientRect()
      zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)))
    }
    host.addEventListener('wheel', onWheel, { passive: false })
    return () => host.removeEventListener('wheel', onWheel)
  }, [zoomAt])

  // Kéo + chụm
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ dist: number; mx: number; my: number } | null>(null)
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>): void => {
    if ((e.target as HTMLElement).closest('button')) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    ;(e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId)
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }
    }
  }
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>): void => {
    const p = pointers.current.get(e.pointerId); if (!p) return
    const dx = e.clientX - p.x; const dy = e.clientY - p.y
    p.x = e.clientX; p.y = e.clientY
    if (pointers.current.size === 1) setView({ ...view.current, x: view.current.x + dx, y: view.current.y + dy })
    else if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()]
      const dist = Math.hypot(a.x - b.x, a.y - b.y); const mx = (a.x + b.x) / 2; const my = (a.y + b.y) / 2
      const r = hostRef.current!.getBoundingClientRect()
      const f = dist / pinch.current.dist
      const { x, y, k } = view.current
      const nk = Math.min(MAX_K, Math.max(MIN_K, k * f)); const ff = nk / k
      const cx = mx - r.left; const cy = my - r.top
      setView({ k: nk, x: cx - (cx - x) * ff + (mx - pinch.current.mx), y: cy - (cy - y) * ff + (my - pinch.current.my) })
      pinch.current = { dist, mx, my }
    }
  }
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>): void => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinch.current = null
    updateVisible()
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if ((e.target as HTMLElement).closest('button')) return
    const step = 80; const v = view.current
    const r = hostRef.current!.getBoundingClientRect()
    switch (e.key) {
      case 'ArrowLeft': setView({ ...v, x: v.x + step }); break
      case 'ArrowRight': setView({ ...v, x: v.x - step }); break
      case 'ArrowUp': setView({ ...v, y: v.y + step }); break
      case 'ArrowDown': setView({ ...v, y: v.y - step }); break
      case '+': case '=': zoomAt(r.width / 2, r.height / 2, 1.2); break
      case '-': case '_': zoomAt(r.width / 2, r.height / 2, 1 / 1.2); break
      case '0': fitAll(true); break
      default: return
    }
    e.preventDefault()
  }

  const shown = useMemo(() => (visible ? layout.nodes.filter(n => visible.has(n.key)) : layout.nodes), [layout.nodes, visible])

  return (
    <div
      ref={hostRef}
      role="application"
      aria-label="Sơ đồ cây dòng họ. Kéo để di chuyển, cuộn chuột hoặc phím cộng/trừ để thu phóng, phím số 0 để xem toàn bộ."
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      className={`relative overflow-hidden touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-2xl bg-bg border border-border cursor-grab active:cursor-grabbing ${className}`}
    >
      <div ref={worldRef} style={{ position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', willChange: 'transform', width: layout.width, height: layout.height }}>
        <svg width={layout.width} height={layout.height} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} aria-hidden="true">
          {layout.edges.map(e => {
            if (e.kind === 'union') {
              const m = /^M([\d.-]+) ([\d.-]+) L([\d.-]+) ([\d.-]+)/.exec(e.d)
              return (
                <g key={e.key}>
                  <path d={e.d} fill="none" stroke="rgb(var(--color-primary))" strokeWidth={2} strokeDasharray={e.ended ? '4 4' : undefined} />
                  {m && <text x={(Number(m[1]) + Number(m[3])) / 2} y={Number(m[2]) - 4} textAnchor="middle" fontSize={12} fill="rgb(var(--color-primary))">{e.ended ? '⚮' : '⚭'}</text>}
                </g>
              )
            }
            return <path key={e.key} d={e.d} fill="none" stroke="rgb(var(--color-muted) / 0.6)" strokeWidth={1.5} strokeDasharray={e.secondary || e.soft ? '5 4' : undefined} />
          })}
        </svg>
        {shown.map(n => {
          const p = people.get(n.personId)
          if (!p) return null
          return (
            <PersonCard
              key={n.key}
              person={p}
              x={n.x} y={n.y} w={n.w} h={n.h}
              selected={selectedId === n.personId && !n.ghost}
              ghost={n.ghost}
              spouse={n.spouse}
              dimmed={!!highlightFamilyId && p.family_id !== highlightFamilyId}
              hasChildren={(childCount.get(n.personId) ?? 0) > 0 && !n.spouse && !n.up}
              childCount={childCount.get(n.personId) ?? 0}
              hasHidden={n.hasHidden}
              collapsed={n.collapsed}
              onSelect={onSelect}
              onToggle={onToggle}
            />
          )
        })}
      </div>
      <div className="absolute right-3 bottom-3 flex items-center gap-1.5 text-xs">
        <button type="button" aria-label="Thu nhỏ" title="Thu nhỏ" onClick={() => { const r = hostRef.current!.getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, 1 / 1.25) }} className="w-10 h-10 text-lg rounded-xl bg-surface border border-border font-bold text-ink-soft shadow-sm hover:bg-primary-light">−</button>
        <span className="min-w-[3rem] text-center font-semibold text-muted tabular-nums" aria-live="off">{zoomPct}%</span>
        <button type="button" aria-label="Phóng to" title="Phóng to" onClick={() => { const r = hostRef.current!.getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, 1.25) }} className="w-10 h-10 text-lg rounded-xl bg-surface border border-border font-bold text-ink-soft shadow-sm hover:bg-primary-light">+</button>
        <button type="button" aria-label="Xem toàn bộ cây" onClick={() => fitAll(true)} className="h-10 px-3.5 text-sm rounded-xl bg-surface border border-border font-semibold text-ink-soft shadow-sm hover:bg-primary-light">Xem toàn bộ</button>
      </div>
    </div>
  )
}
