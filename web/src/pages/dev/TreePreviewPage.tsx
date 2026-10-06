import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { TreeCanvas } from '../../components/familyTree/TreeCanvas'
import { PersonQuickPanel } from '../../components/familyTree/PersonQuickPanel'
import { layoutTree } from '../../utils/treeLayout'
import { largeSampleTree, sampleTree } from '../../dev/sampleTree'
import type { TreeDirection } from '../../services/familyTreeService'

/** Trang xem trước cây với dữ liệu mẫu — chỉ có khi chạy dev (`npm run dev`), không vào bản build. `?n=500&dir=both&root=ca`. */
export default function TreePreviewPage() {
  const [sp] = useSearchParams()
  const n = Number(sp.get('n') ?? 0)
  const dir = (sp.get('dir') as TreeDirection | null) ?? 'descendants'
  const data = useMemo(() => (n > 30 ? largeSampleTree(n) : sampleTree()), [n])
  const rootId = sp.get('root') ?? data.root_id ?? ''
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set((sp.get('collapse') ?? '').split(',').filter(Boolean)))
  const [selected, setSelected] = useState<string | null>(sp.get('sel'))
  const layout = useMemo(() => layoutTree({
    persons: data.persons.map(p => ({ id: p.id, gender: p.gender, birthKey: p.birth_date })),
    parents: data.parents, unions: data.unions, rootId, direction: dir, collapsed,
  }), [data, rootId, dir, collapsed])
  const people = useMemo(() => new Map(data.persons.map(p => [p.id, p] as const)), [data])
  const childCount = useMemo(() => { const m = new Map<string, number>(); for (const e of data.parents) m.set(e.parent_id, (m.get(e.parent_id) ?? 0) + 1); return m }, [data])
  const sel = selected ? people.get(selected) : null
  return (
    <div className="p-4 space-y-3 bg-bg min-h-screen">
      <p className="text-sm text-muted">Xem trước cây (dữ liệu mẫu) — {layout.nodes.length} thẻ</p>
      <div className="grid gap-4 lg:grid-cols-[1fr,320px]">
        <TreeCanvas layout={layout} people={people} selectedId={selected} highlightFamilyId={sp.get('branch')} childCount={childCount}
          onSelect={id => setSelected(id)} onToggle={id => setCollapsed(prev => { const x = new Set(prev); if (x.has(id)) x.delete(id); else x.add(id); return x })}
          fit={{ nonce: 0 }} focus={{ personId: sp.get('focus'), nonce: 1 }} className="h-[78vh]" />
        {sel && <PersonQuickPanel gid="dev" person={sel} myPersonId={null} onFocus={() => {}} onClose={() => setSelected(null)} />}
      </div>
    </div>
  )
}
