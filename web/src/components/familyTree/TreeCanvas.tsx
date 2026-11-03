import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { TreeLayout } from '../../utils/treeLayout'
import type { AddRelativeMode, TreePerson } from '../../services/familyTreeService'
import { PersonCard, type TreeRelation } from './PersonCard'
import { Icon, type IconName } from '../Icon'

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
  /** bề rộng (px) bảng thông tin đang nổi bên phải — khi căn giữa một người, chừa phần này để thẻ không bị che */
  reserveRight?: number
  focus: { personId: string | null; nonce: number }
  /** thanh "+ Cha mẹ · Vợ/chồng · Con · Anh chị em" hiện ngay dưới thẻ đang chọn (chỉ khi được phép sửa) */
  addBar?: { personId: string; onAdd: (mode: AddRelativeMode) => void } | null
  /** người vừa được thêm: thẻ nháy sáng vài giây để dễ thấy */
  pulseId?: string | null
  /** chiều cao (px) bảng thông tin dạng ngăn kéo phía dưới (màn hình hẹp) — chừa chỗ để thẻ đang chọn không bị che */
  reserveBottom?: number
  /** quan hệ trực tiếp với người xem (trang tính từ parents/unions so với người của tôi) */
  relations?: Map<string, TreeRelation>
  className?: string
}

interface View { x: number; y: number; k: number }
const MIN_K = 0.04
const MAX_K = 2.2
/** mức thu phóng nhỏ nhất mà chữ trên thẻ còn đọc thoải mái khi mở cây */
const READABLE_K = 0.85
const CULL_ABOVE = 250

/**
 * Khung vẽ cây: kéo (chuột/cảm ứng), thu phóng (cuộn chuột, chụm 2 ngón, nút, phím +/−), phím mũi tên để dịch.
 * Thẻ là phần tử HTML (dễ truy cập), đường nối là một SVG chung. Trong lúc kéo chỉ đổi `transform` bằng ref (không render lại
 * React); cây lớn (> 250 thẻ) chỉ dựng các thẻ đang trong khung nhìn.
 */
export function TreeCanvas({ layout, people, selectedId, highlightFamilyId, childCount, onSelect, onToggle, fit, focus, homeId, reserveRight = 0, reserveBottom = 0, addBar = null, pulseId = null, relations, className = '' }: TreeCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const view = useRef<View>({ x: 0, y: 0, k: 1 })
  const [zoomPct, setZoomPct] = useState(100)
  const [visible, setVisible] = useState<Set<string> | null>(null)
  const rafRef = useRef<number | null>(null)
  const culling = layout.nodes.length > CULL_ABOVE
  // Dùng ref (không đưa vào deps): bảng thông tin mở/đóng KHÔNG được làm cây tự căn lại giữa người cũ.
  const reserveRef = useRef(reserveRight)
  reserveRef.current = reserveRight
  const reserveBottomRef = useRef(reserveBottom)
  reserveBottomRef.current = reserveBottom

  // Chỉ báo "còn N người ngoài khung" (trái/phải/trên/dưới) — cây có nhiều nhánh tách rời thì người dùng biết còn gì ở ngoài.
  const [off, setOff] = useState({ l: 0, r: 0, t: 0, b: 0 })
  const nodesRef = useRef(layout.nodes); nodesRef.current = layout.nodes
  const addBarRef = useRef(addBar); addBarRef.current = addBar

  const apply = useCallback(() => {
    const w = worldRef.current
    const { x: vx, y: vy, k } = view.current
    if (w) {
      w.style.transform = `translate(${vx}px, ${vy}px) scale(${k})`
      w.style.setProperty('--inv-k', String(1 / k)) // để thanh thêm người thân giữ cỡ chạm cố định dù cây đang thu phóng
    }
    const host = hostRef.current
    if (!host) return
    // Nhãn "Đời N" dính mép trái khung: chỉ đổi vị trí dọc theo cây (không render lại React khi kéo)
    host.querySelectorAll<HTMLElement>('[data-row-y]').forEach(el => { el.style.transform = `translateY(${vy + (Number(el.dataset.rowY) - 10) * k}px)` })
    const W = host.clientWidth; const H = host.clientHeight
    if (!W || !H) return
    let l = 0, r = 0, t = 0, b = 0
    for (const n of nodesRef.current) {
      if (n.ghost) continue
      if ((n.x + n.w) * k + vx < 0) l++
      else if (n.x * k + vx > W) r++
      if ((n.y + n.h) * k + vy < 0) t++
      else if (n.y * k + vy > H) b++
    }
    setOff(prev => (prev.l === l && prev.r === r && prev.t === t && prev.b === b ? prev : { l, r, t, b }))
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
      // Cây thấp hơn khung: căn dọc cả cây để thấy trọn mọi đời (không cắt hàng trên cùng); cây cao: đưa người đích lên giữa-trên.
      const fitsY = layout.height * k <= r.height - 16
      const y = fitsY ? (r.height - layout.height * k) / 2 : r.height * (mine ? 0.42 : 0.2) - target.y * k
      setView({ k, x: r.width / 2 - (target.x + target.w / 2) * k, y }, true)
    }
    updateVisible()
  }, [layout.width, layout.height, layout.nodes, layout.byPerson, homeId, setView, updateVisible])

  const centerOn = useCallback((personId: string) => {
    const host = hostRef.current; const n = layout.byPerson.get(personId); if (!host || !n) return
    const r = host.getBoundingClientRect()
    const k = Math.min(1, Math.max(0.6, view.current.k))
    const free = r.width > 900 ? r.width - reserveRef.current : r.width // màn hình hẹp: bảng thông tin là ngăn kéo phía dưới, không chiếm ngang
    const freeH = r.width > 900 ? r.height : Math.max(160, r.height - reserveBottomRef.current)
    setView({ k, x: free / 2 - (n.x + n.w / 2) * k, y: freeH / 2 - (n.y + n.h / 2) * k - (addBarRef.current ? 24 : 0) }, true)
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

  // Mỗi hàng thẻ = một đời: dải nền xen kẽ + nhãn "Đời N" để nhìn là biết thế hệ (đời theo dữ liệu thật của dòng họ, không tính lại khi mở rộng nhánh).
  const rows = useMemo(() => {
    const m = new Map<number, { y: number; h: number; gen: number }>()
    for (const n of layout.nodes) {
      if (n.ghost) continue
      const g = people.get(n.personId)?.generation
      if (g === undefined) continue
      const cur = m.get(n.y)
      if (!cur || g < cur.gen) m.set(n.y, { y: n.y, h: n.h, gen: g })
    }
    return [...m.values()].sort((a, b) => a.y - b.y)
  }, [layout.nodes, people])

  const panToward = useCallback((side: 'l' | 'r' | 't' | 'b') => {
    const host = hostRef.current; if (!host) return
    const v = view.current; const W = host.clientWidth; const H = host.clientHeight
    setView({ ...v, x: v.x + (side === 'l' ? W * 0.7 : side === 'r' ? -W * 0.7 : 0), y: v.y + (side === 't' ? H * 0.7 : side === 'b' ? -H * 0.7 : 0) }, true)
    updateVisible()
  }, [setView, updateVisible])

  const shown = useMemo(() => (visible ? layout.nodes.filter(n => visible.has(n.key)) : layout.nodes), [layout.nodes, visible])

  return (
    <div
      ref={hostRef}
      role="application"
      aria-label="Sơ đồ cây gia đình. Kéo để di chuyển, cuộn chuột hoặc phím cộng/trừ để thu phóng, phím số 0 để xem toàn bộ."
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      className={`relative overflow-hidden touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-2xl bg-bg border border-border cursor-grab active:cursor-grabbing ${className}`}
    >
      <div ref={worldRef} style={{ position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', willChange: 'transform', width: layout.width, height: layout.height }}>
        {rows.length > 1 && rows.map(r => (
          <div key={r.y} aria-hidden="true" style={{ position: 'absolute', left: 0, top: r.y - 14, width: layout.width, height: r.h + 28, pointerEvents: 'none' }}
            className={r.gen % 2 === 0 ? 'bg-primary/[0.045]' : ''} />
        ))}
        <svg width={layout.width} height={layout.height} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} aria-hidden="true">
          {layout.edges.map(e => {
            if (e.kind === 'union') {
              const m = /^M([\d.-]+) ([\d.-]+) L([\d.-]+) ([\d.-]+)/.exec(e.d)
              return (
                <g key={e.key}>
                  <path d={e.d} fill="none" stroke="rgb(var(--color-tree-edge))" strokeWidth={3} strokeLinecap="round" strokeDasharray={e.ended ? '5 4' : undefined} />
                  {m && (
                    <g transform={`translate(${(Number(m[1]) + Number(m[3])) / 2} ${Number(m[2])})`}>
                      <circle r={11} fill="rgb(var(--color-surface))" stroke="rgb(var(--color-primary))" strokeWidth={2.5} strokeDasharray={e.ended ? '3 3' : undefined} />
                      <text y={4.5} textAnchor="middle" fontSize={13} fill={e.ended ? 'rgb(var(--color-muted))' : 'rgb(var(--color-primary))'}>{e.ended ? '×' : '♥'}</text>
                    </g>
                  )}
                </g>
              )
            }
            return <path key={e.key} d={e.d} fill="none" stroke="rgb(var(--color-tree-edge))" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={e.secondary || e.soft ? '6 5' : undefined} />
          })}
        </svg>
        {addBar && (() => {
          const n = layout.byPerson.get(addBar.personId)
          if (!n) return null
          const items: { mode: AddRelativeMode; label: string; icon: IconName }[] = [
            { mode: 'add-parent', label: 'Cha mẹ', icon: 'plus' },
            { mode: 'add-spouse', label: 'Vợ/chồng', icon: 'plus' },
            { mode: 'add-child', label: 'Con', icon: 'plus' },
            { mode: 'add-sibling', label: 'Anh chị em', icon: 'plus' },
          ]
          return (
            <div
              role="group" aria-label="Thêm người thân"
              style={{ position: 'absolute', left: n.x + n.w / 2, top: n.y + n.h + 30, transform: 'translateX(-50%) scale(var(--inv-k, 1))', transformOrigin: 'top center', zIndex: 15 }}
              className="flex items-center gap-1 sm:gap-1.5 rounded-2xl bg-surface/95 border border-primary/30 p-1 sm:p-1.5 shadow-lg backdrop-blur"
            >
              {items.map(it => (
                <button key={it.mode} type="button" onClick={() => addBar.onAdd(it.mode)}
                  className="inline-flex items-center gap-1 sm:gap-1.5 min-h-[44px] px-2 sm:px-3 rounded-xl text-[13px] sm:text-sm font-bold text-primary bg-primary-light/60 hover:bg-primary hover:text-white whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  <Icon name={it.icon} size={14} weight="bold" className="hidden sm:inline" /> <span className="sm:hidden" aria-hidden="true">+</span>{it.label}
                </button>
              ))}
            </div>
          )
        })()}
        {shown.map(n => {
          const p = people.get(n.personId)
          if (!p) return null
          return (
            <PersonCard
              key={n.key}
              person={p}
              x={n.x} y={n.y} w={n.w} h={n.h}
              selected={selectedId === n.personId && !n.ghost}
              pulse={pulseId === n.personId && !n.ghost}
              ghost={n.ghost}
              spouse={n.spouse}
              dimmed={!!highlightFamilyId && p.family_id !== highlightFamilyId}
              hasChildren={(childCount.get(n.personId) ?? 0) > 0 && !n.spouse && !n.up}
              childCount={childCount.get(n.personId) ?? 0}
              hasHidden={n.hasHidden}
              collapsed={n.collapsed}
              relation={relations?.get(n.personId)}
              onSelect={onSelect}
              onToggle={onToggle}
            />
          )
        })}
      </div>
      {rows.length > 1 && (
        <div aria-hidden="true" className="absolute left-0 top-0 h-full w-full pointer-events-none overflow-hidden">
          {rows.map(r => (
            <span key={r.y} data-row-y={r.y} style={{ position: 'absolute', left: 8, top: 0, transform: `translateY(${view.current.y + (r.y - 10) * view.current.k}px)` }}
              className="text-[12px] font-bold text-ink-soft bg-bg/85 border border-border/70 rounded-md px-1.5 py-0.5 select-none">Đời {r.gen + 1}</span>
          ))}
        </div>
      )}
      {([['l', '←', 'trái', 'left-2 top-1/2 -translate-y-1/2'], ['r', '→', 'phải', 'right-16 top-1/2 -translate-y-1/2'], ['t', '↑', 'phía trên', 'left-1/2 top-2 -translate-x-1/2'], ['b', '↓', 'phía dưới', 'left-1/2 bottom-16 -translate-x-1/2']] as const).map(([side, glyph, label, pos]) => off[side] > 0 && (
        <button key={side} type="button" onClick={() => panToward(side)} aria-label={`Còn ${off[side]} người ở ${label}, bấm để xem`}
          className={`absolute ${pos} z-10 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-surface/95 pl-3 pr-2.5 py-2 text-sm font-bold text-primary shadow-lg hover:bg-primary-light hover:border-primary/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors backdrop-blur-sm`}>
          <span aria-hidden="true" className="text-xs leading-none opacity-70">{glyph}</span>
          <span>Còn {off[side]} người</span>
          <span className="w-5 h-5 rounded-full bg-primary text-white text-[11px] font-extrabold flex items-center justify-center">{off[side] > 9 ? '9+' : off[side]}</span>
        </button>
      ))}
      <div className="absolute right-3 bottom-3 flex items-center gap-1.5 text-xs">
        <button type="button" aria-label="Thu nhỏ" title="Thu nhỏ" onClick={() => { const r = hostRef.current!.getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, 1 / 1.25) }} className="w-11 h-11 text-xl rounded-xl bg-surface border border-border font-bold text-ink-soft shadow-sm hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-md transition-all duration-150">−</button>
        <span className="min-w-[3rem] text-center font-semibold text-muted tabular-nums" aria-live="off">{zoomPct}%</span>
        <button type="button" aria-label="Phóng to" title="Phóng to" onClick={() => { const r = hostRef.current!.getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, 1.25) }} className="w-11 h-11 text-xl rounded-xl bg-surface border border-border font-bold text-ink-soft shadow-sm hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-md transition-all duration-150">+</button>
        <button type="button" aria-label="Xem toàn bộ cây" onClick={() => fitAll(true)} className="h-11 px-3.5 text-sm rounded-xl bg-surface border border-border font-semibold text-ink-soft shadow-sm hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-md transition-all duration-150">Xem toàn bộ</button>
      </div>
    </div>
  )
}
