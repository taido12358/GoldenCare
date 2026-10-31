import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FamilyMapView } from '../../features/family-map/FamilyMapView'
import { banDoSample } from '../../dev/sampleTree'
import type { TreeData } from '../../services/familyTreeService'

/**
 * Xem trước bản đồ dòng họ với dữ liệu mẫu BAN_DO_DONG_HO.md §13 — chỉ có khi chạy dev (`npm run dev`), không vào bản build.
 * "Lập gia đình" ở đây mô phỏng thêm vợ/chồng ngay trên máy (không gọi API). `?dark=1` để xem bản tối.
 */
export default function MapPreviewPage() {
  const [sp] = useSearchParams()
  const [data, setData] = useState<TreeData>(() => banDoSample())
  const [married, setMarried] = useState<string | null>(null)
  if (sp.get('dark') === '1') document.documentElement.classList.add('dark')

  const marry = useCallback((pid: string) => {
    setData(prev => {
      const sid = `sp_${pid}`
      const p = prev.persons.find(x => x.id === pid)
      if (!p || prev.persons.some(x => x.id === sid)) return prev
      return {
        ...prev,
        persons: [...prev.persons, { ...p, id: sid, given_name: 'Thảo', display_name: 'Lý Thị Thảo', family_name: 'Lý', gender: p.gender === 'male' ? 'female' : 'male', birth_date: String(Number(p.birth_date ?? 2000) + 1), is_me: false, has_account: false }],
        unions: [...prev.unions, { id: `u_${pid}`, person_a_id: pid, person_b_id: sid, kind: 'marriage', started_at: null, ended_at: null, end_reason: null }],
      }
    })
    setMarried(pid)
  }, [])

  return (
    <div className="min-h-screen bg-bg">
      <div className="max-w-[1376px] mx-auto px-4 md:px-6 lg:px-8 py-6 space-y-4">
        <p className="text-sm text-ink-soft">Xem trước bản đồ dòng họ (dữ liệu mẫu §13)</p>
        <FamilyMapView
          data={data}
          gid="dev-nguyen"
          myPersonId="minhanh"
          canEdit={Object.fromEntries(data.persons.map(p => [p.id, true]))}
          ensureCanEdit={() => {}}
          onMarry={marry}
          marriedPersonId={married}
          onMarriedShown={() => setMarried(null)}
          onOpenPerson={() => {}}
        />
      </div>
    </div>
  )
}
