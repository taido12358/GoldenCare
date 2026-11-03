import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Avatar } from '../Avatar'
import { Icon } from '../Icon'
import { Skeleton } from '../Skeleton'
import { StateEmptyElder, StateErrorElder } from '../StateBlocks'
import { TreeData, TreePerson, familyTreeService, lifeSpan } from '../../services/familyTreeService'

const GEN_NAMES = ['Đời thứ nhất', 'Đời thứ hai', 'Đời thứ ba', 'Đời thứ tư', 'Đời thứ năm']

interface Row { title: string; people: { person: TreePerson; relation: string }[]; mine: boolean }

/**
 * Gia phả cho Ông bà (thiết kế `09 · Gia đình & Gia phả` → "Gia phả — Ông bà"): KHÔNG vẽ canvas — liệt kê theo từng đời,
 * chữ ≥ 24px, mỗi người ghi rõ quan hệ với người xem, nút "Xem ảnh" ≥ 64px. Không kéo thả, không thu phóng, luôn nền sáng.
 * Chỉ đọc quan hệ trực tiếp từ dữ liệu (cha mẹ – vợ chồng – anh chị em – con – cháu), không suy đoán danh xưng xa hơn.
 */
export function ElderTreeView({ gid, xung }: { gid: string; xung: string }) {
  const [data, setData] = useState<TreeData | null>(null)
  const [meId, setMeId] = useState<string | null | undefined>(undefined)
  const [error, setError] = useState(false)
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    let alive = true
    setError(false)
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
      .catch(() => { if (alive) setError(true) })
    return () => { alive = false }
  }, [gid, nonce])

  const rows = useMemo<Row[]>(() => {
    if (!data || !meId) return []
    const by = new Map<string, TreePerson>(data.persons.map(p => [p.id, p]))
    const parentsOf = (id: string): string[] => data.parents.filter(e => e.child_id === id).map(e => e.parent_id)
    const childrenOf = (id: string): string[] => data.parents.filter(e => e.parent_id === id).map(e => e.child_id)
    const parents = parentsOf(meId)
    const siblings = [...new Set(parents.flatMap(childrenOf))].filter(id => id !== meId)
    const spouses = data.unions.filter(u => u.person_a_id === meId || u.person_b_id === meId).map(u => (u.person_a_id === meId ? u.person_b_id : u.person_a_id))
    const children = [...new Set(childrenOf(meId))]
    const grandchildren = [...new Set(children.flatMap(childrenOf))]
    const pick = (ids: string[], rel: (p: TreePerson) => string) =>
      ids.map(id => by.get(id)).filter((p): p is TreePerson => !!p).map(p => ({ person: p, relation: rel(p) }))
    const me = by.get(meId)
    const raw: { people: Row['people']; mine: boolean }[] = [
      { people: pick(parents, p => (p.gender === 'female' ? 'Mẹ' : p.gender === 'male' ? 'Cha' : 'Cha mẹ')), mine: false },
      {
        people: [
          ...(me ? [{ person: me, relation: `Chính ${xung}` }] : []),
          ...pick(spouses, p => (p.gender === 'female' ? 'Vợ' : p.gender === 'male' ? 'Chồng' : 'Vợ / chồng')),
          ...pick(siblings, () => 'Anh chị em'),
        ],
        mine: true,
      },
      { people: pick(children, () => 'Con'), mine: false },
      { people: pick(grandchildren, () => 'Cháu'), mine: false },
    ]
    return raw.filter(r => r.people.length).map((r, i) => ({ ...r, title: GEN_NAMES[i] ?? `Đời thứ ${i + 1}` }))
  }, [data, meId, xung])

  if (error) return <StateErrorElder title="Chưa xem được gia phả" onRetry={() => { setMeId(undefined); setData(null); setNonce(n => n + 1) }} />
  if (meId === undefined || (meId && !data)) {
    return <div className="space-y-6" aria-busy="true">{[0, 1, 2].map(i => <Skeleton key={i} className="h-40 w-full !rounded-5xl" />)}</div>
  }
  if (!meId) return <StateEmptyElder icon="share" title="Chưa có tên trên gia phả" message={`Con cháu chưa gắn ${xung} vào gia phả. ${xung.charAt(0).toUpperCase() + xung.slice(1)} nhờ con cháu giúp nhé.`} />

  const myRow = rows.findIndex(r => r.mine)
  const Xung = xung.charAt(0).toUpperCase() + xung.slice(1)

  return (
    <div className="space-y-6">
      <p className="text-2xl md:text-[26px] font-bold text-ink-soft">
        {myRow >= 0 ? `${Xung} đang ở ${rows[myRow].title.toLowerCase()}. ` : ''}Bấm vào một người để xem ảnh của người đó.
      </p>
      {rows.length <= 1 && rows[0]?.people.length === 1 && (
        <p className="text-2xl text-ink-soft">Con cháu sẽ thêm người thân vào gia phả giúp {xung}.</p>
      )}
      {rows.map((r, ri) => (
        <section key={r.title} aria-labelledby={`gen-${r.title}`} className="bg-surface border border-border rounded-5xl px-5 md:px-6 py-6 space-y-4 animate-slide-up" style={{ animationDelay: `${ri * 60}ms`, opacity: 0 }}>
          <h2 id={`gen-${r.title}`} className="font-display text-[28px] font-extrabold text-ink">{r.title}</h2>
          <ul className="space-y-4">
            {r.people.map(({ person: p, relation }, pi) => (
              <li key={p.id} className={`rounded-[20px] px-4 py-4 min-h-[96px] flex flex-col sm:flex-row sm:items-center gap-4 animate-scale-in hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 ${p.is_me ? 'bg-primary-light' : 'bg-warm-50'}`} style={{ animationDelay: `${ri * 60 + pi * 40}ms`, opacity: 0 }}>
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <Avatar src={p.avatar_url} name={p.display_name} size="xl" className={p.is_deceased ? 'grayscale' : ''} />
                  <div className="min-w-0">
                    <p className="font-display text-[26px] font-bold text-ink leading-tight">{p.display_name}</p>
                    <p className="text-2xl text-ink-soft">
                      {relation}{lifeSpan(p) ? ` · ${lifeSpan(p)}` : ''}{p.is_deceased ? ' · đã mất' : ''}
                    </p>
                  </div>
                </div>
                <Link
                  to={`/memories?person=${p.id}`}
                  className="min-h-[64px] px-6 rounded-3xl bg-surface border-2 border-primary text-primary-dark text-2xl font-extrabold inline-flex items-center justify-center gap-2 flex-shrink-0"
                >
                  <Icon name="image" size={28} /> Xem ảnh
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
