import { useEffect, useMemo, useState } from 'react'
import { Avatar } from '../Avatar'
import { EmptyState } from '../EmptyState'
import { Icon } from '../Icon'
import { PageLoader } from '../Spinner'
import { TreeData, TreePerson, familyTreeService, lifeSpan } from '../../services/familyTreeService'

/**
 * "Cây gia đình của tôi" cho Ông bà (ADR-0010): chữ to, chỉ 3 tầng quanh chính ông bà (cha mẹ – anh chị em – vợ chồng – con – cháu),
 * không kéo thả, không thao tác phức tạp. Cần đã được gắn vào một nút trên cây.
 */
export function ElderTreeView({ gid }: { gid: string }) {
  const [data, setData] = useState<TreeData | null>(null)
  const [meId, setMeId] = useState<string | null | undefined>(undefined)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    familyTreeService.getMyPerson(gid)
      .then(async r => {
        if (!alive) return
        const id = r.data.data.person_id
        setMeId(id)
        if (id) {
          const t = await familyTreeService.getTree(gid, { root: id, direction: 'both', depth: 2 })
          if (alive) setData(t.data.data)
        }
      })
      .catch(() => { if (alive) setError('Không tải được cây gia đình. Bạn thử lại sau nhé.') })
    return () => { alive = false }
  }, [gid])

  const groups = useMemo(() => {
    if (!data || !meId) return []
    const by = new Map<string, TreePerson>(data.persons.map(p => [p.id, p]))
    const parentsOf = (id: string): string[] => data.parents.filter(e => e.child_id === id).map(e => e.parent_id)
    const childrenOf = (id: string): string[] => data.parents.filter(e => e.parent_id === id).map(e => e.child_id)
    const parents = parentsOf(meId)
    const siblings = [...new Set(parents.flatMap(childrenOf))].filter(id => id !== meId)
    const spouses = data.unions.filter(u => u.person_a_id === meId || u.person_b_id === meId).map(u => (u.person_a_id === meId ? u.person_b_id : u.person_a_id))
    const children = childrenOf(meId)
    const grandchildren = [...new Set(children.flatMap(childrenOf))]
    const pick = (ids: string[]): TreePerson[] => ids.map(id => by.get(id)).filter((p): p is TreePerson => !!p)
    return [
      { title: 'Cha mẹ của bạn', people: pick(parents) },
      { title: 'Vợ / chồng', people: pick(spouses) },
      { title: 'Anh chị em', people: pick(siblings) },
      { title: 'Con của bạn', people: pick(children) },
      { title: 'Cháu của bạn', people: pick(grandchildren) },
    ].filter(g => g.people.length)
  }, [data, meId])

  if (error) return <EmptyState icon={<Icon name="users" size={36} className="text-primary" />} title="Chưa xem được cây" message={error} />
  if (meId === undefined || (meId && !data)) return <PageLoader message="Đang mở cây gia đình…" />
  if (!meId) return <EmptyState icon={<Icon name="users" size={36} className="text-primary" />} title="Cây gia đình" message="Con cháu chưa gắn bạn vào cây gia đình. Hãy nhờ con cháu giúp nhé." />
  const me = data?.persons.find(p => p.id === meId)

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <h2 className="text-2xl font-extrabold text-ink">Người thân của {me?.display_name ?? 'bạn'}</h2>
      {groups.length === 0 && <EmptyState icon={<Icon name="users" size={36} className="text-primary" />} title="Chưa có người thân trên cây" message="Con cháu sẽ thêm người thân vào cây giúp bạn." />}
      {groups.map(g => (
        <section key={g.title} aria-labelledby={`g-${g.title}`}>
          <h2 id={`g-${g.title}`} className="text-xl font-bold text-ink-soft mb-3">{g.title}</h2>
          <ul className="space-y-3">
            {g.people.map(p => (
              <li key={p.id} className="flex items-center gap-4 bg-surface border border-border rounded-2xl p-4 shadow-card min-h-[88px]">
                <Avatar src={p.avatar_url} name={p.display_name} size="xl" />
                <div className="min-w-0">
                  <p className="text-2xl font-bold text-ink leading-tight">{p.display_name}</p>
                  <p className="text-lg text-muted">{p.is_deceased ? '† ' : ''}{lifeSpan(p) || (p.gender === 'male' ? 'Nam' : p.gender === 'female' ? 'Nữ' : '')}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
