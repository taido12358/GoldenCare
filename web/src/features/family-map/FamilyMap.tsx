import { memo, type CSSProperties, type KeyboardEvent } from 'react'
import type { Household } from './buildHouseholds'
import type { Decor } from './decorations'
import { roadPath, type MapLayout } from './layoutHouseholds'
import { Areca, Bamboo, Compass, GenTag, Ground, HouseBody, MapDefs, Paddy, Pond, Road, Tree, YouPin } from './mapAssets'

export interface MapHouseView {
  household: Household
  name: string
  living: number
  hasYou: boolean
}

interface FamilyMapProps {
  layout: MapLayout
  houses: MapHouseView[]
  decorations: Decor[]
  selectedId: string | null
  /** Nhà vừa tách — vẽ đường dần + nhà bật lên (§9). */
  freshId: string | null
  /** Nhà trên đường về nhà tổ của nhà đang chọn — đường của chúng sáng cam. */
  routeIds: Set<string>
  /** Ô đất trống: chỗ nhà mới dự kiến mọc (khi chọn nhà có con đủ 18 tuổi ở cùng). */
  slots: Array<{ x: number; y: number }>
  onSelect: (id: string) => void
  title: string
  style?: CSSProperties
}

/**
 * Bản đồ làng — SVG thuần, khung logic 960×640 (rộng/cao hơn khi cây lớn), scale bằng CSS.
 * Thứ tự lớp §7: nền cỏ · sông & ao · ruộng · tre & cây · nhãn đời & la bàn · đường · ô đất trống · nhà (y tăng dần) · biển tên · ghim Bạn.
 */
export const FamilyMap = memo(function FamilyMap({ layout, houses, decorations, selectedId, freshId, routeIds, slots, onSelect, title, style }: FamilyMapProps) {
  const { minX, width, height, maxGen, genY } = layout
  const pos = layout.houses
  const ordered = [...houses].sort((a, b) => (pos.get(a.household.id)?.y ?? 0) - (pos.get(b.household.id)?.y ?? 0))
  const onKey = (e: KeyboardEvent<SVGGElement>, id: string): void => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(id) }
  }

  return (
    <svg viewBox={`${minX} 0 ${width} ${height}`} role="group" aria-label={title} className="block h-auto select-none" style={style}>
      <MapDefs />
      <Ground minX={minX} width={width} height={height} />
      {decorations.filter(d => d.kind === 'pond').map((d, i) => d.kind === 'pond' && <Pond key={`p${i}`} {...d} />)}
      {decorations.filter(d => d.kind === 'paddy').map((d, i) => d.kind === 'paddy' && <Paddy key={`r${i}`} points={d.points} />)}
      {decorations.map((d, i) => {
        if (d.kind === 'bamboo') return <Bamboo key={`b${i}`} {...d} />
        if (d.kind === 'tree') return <Tree key={`t${i}`} {...d} />
        if (d.kind === 'areca') return <Areca key={`a${i}`} {...d} />
        return null
      })}
      {Array.from({ length: maxGen }, (_, i) => i + 1).map(g => <GenTag key={g} x={minX} y={genY(g)} gen={g} />)}
      <Compass x={minX + width - 55} y={118} />

      {houses.filter(h => h.household.parentHouseholdId).map(h => {
        const from = pos.get(h.household.parentHouseholdId as string), to = pos.get(h.household.id)
        if (!from || !to) return null
        return <Road key={`road-${h.household.id}`} d={roadPath(from, to)} on={routeIds.has(h.household.id)} fresh={h.household.id === freshId} />
      })}

      {slots.map(s => <ellipse key={`slot-${s.x}-${s.y}`} className="fm-slot" cx={s.x} cy={s.y} rx="52" ry="16" />)}

      {ordered.map(({ household: h, name, living, hasYou }) => {
        const p = pos.get(h.id)
        if (!p) return null
        const py = 16 * p.scale + 4
        const cls = `fm-house${h.id === selectedId ? ' fm-sel' : ''}${h.id === freshId ? ' fm-fresh' : ''}`
        return (
          <g key={h.id} className={cls} transform={`translate(${p.x} ${p.y})`} role="button" tabIndex={0}
            aria-label={`${name}, ${living} người đang ở`} aria-pressed={h.id === selectedId}
            onClick={() => onSelect(h.id)} onKeyDown={e => onKey(e, h.id)}>
            <ellipse className="fm-glow" cx="0" cy="4" rx={64 * p.scale} ry={20 * p.scale} />
            <rect className="fm-focus" x={-p.signW / 2 - 6} y={-78 * p.scale} width={p.signW + 12} height={78 * p.scale + py + 46} rx="16" />
            <g className="fm-body" transform={`scale(${p.scale})`}><HouseBody ancestral={h.isAncestral} /></g>
            <g className="fm-lbl" filter="url(#fm-soft)"><rect className="fm-sign" x={-p.signW / 2} y={py} width={p.signW} height="40" rx="12" /></g>
            <g className="fm-lbl" aria-hidden>
              <text className="fm-name" x="0" y={py + 17} textAnchor="middle">{name}</text>
              <text className="fm-sub" x="0" y={py + 32} textAnchor="middle">{living} người đang ở</text>
            </g>
            {hasYou && <YouPin scale={p.scale} />}
          </g>
        )
      })}
      <rect x={minX} y="0" width={width} height={height} filter="url(#fm-grain)" pointerEvents="none" />
      <title>{title}</title>
      <desc>{`Bản đồ làng: ${houses.length} ngôi nhà, mỗi nhà là một gia đình; đường nối nhà con về nhà bố mẹ.`}</desc>
    </svg>
  )
})
