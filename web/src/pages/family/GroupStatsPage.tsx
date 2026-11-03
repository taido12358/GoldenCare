import React, { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { EmptyState } from '../../components/EmptyState'
import { Icon } from '../../components/Icon'
import { PageHeader } from '../../components/PageHeader'
import { PageLoader } from '../../components/Spinner'
import { familyGroupService, GroupStatsBranch, GroupStatsTotals } from '../../services/familyGroupService'
import { familyService } from '../../services/familyService'
import { useFamilyStore } from '../../store/useFamilyStore'

/**
 * "Thống kê dòng họ" (ADR-0013) — chỉ Trưởng họ (group_admin) xem, gate ở server bằng
 * requireGroupRole('group_admin') nên 403 ở đây nghĩa đúng là "không phải Trưởng họ", không cần tự
 * kiểm tra group_role riêng trước khi gọi.
 */
export default function GroupStatsPage() {
  const { currentFamily, setCurrentFamily } = useFamilyStore()
  const [totals, setTotals] = useState<GroupStatsTotals | null>(null)
  const [branches, setBranches] = useState<GroupStatsBranch[]>([])
  const [loading, setLoading] = useState(true)
  const [forbidden, setForbidden] = useState(false)
  const [error, setError] = useState(false)

  const load = useCallback(async (gid: string) => {
    setError(false)
    setForbidden(false)
    try {
      const res = await familyGroupService.getStats(gid)
      setTotals(res.data.data.totals)
      setBranches(res.data.data.branches)
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 403) setForbidden(true)
      else setError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  const init = useCallback(async () => {
    if (!currentFamily) { setLoading(false); return }
    if (currentFamily.family_group_id) { void load(currentFamily.family_group_id); return }
    setLoading(true)
    try {
      const r = await familyService.getDetail(currentFamily.id)
      setCurrentFamily({ ...currentFamily, ...r.data.data.family })
      if (r.data.data.family.family_group_id) void load(r.data.data.family.family_group_id)
      else { setError(true); setLoading(false) }
    } catch {
      setError(true); setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentFamily?.id, currentFamily?.family_group_id, load])

  useEffect(() => { void init() }, [init])

  if (loading) return <PageLoader />

  if (forbidden) {
    return (
      <div className="page-container animate-fade-in">
        <EmptyState icon={<Icon name="lock" size={36} className="text-muted" />} title="Chỉ Trưởng họ mới xem được trang này" message="Liên hệ Trưởng họ của dòng họ nếu bạn cần xem thống kê." />
      </div>
    )
  }

  if (error || !totals) {
    return (
      <div className="page-container animate-fade-in">
        <EmptyState icon={<Icon name="warning" size={36} className="text-warning" />} title="Không tải được thống kê" message="Có lỗi xảy ra, vui lòng thử lại." action={<Button onClick={() => { setLoading(true); void init() }} variant="outline">Thử lại</Button>} />
      </div>
    )
  }

  return (
    <div className="page-container animate-fade-in space-y-6 max-w-3xl">
      <PageHeader
        icon={<Icon name="chart-bar" size={22} />}
        title="Thống kê dòng họ"
        subtitle="So sánh hoạt động giữa các nhánh"
        backTo="/family-group"
      />

      <Card padding="lg" className="bg-gradient-to-br from-primary-mid to-primary-dark text-white">
        <p className="text-xs font-bold uppercase tracking-wider text-white/70 mb-3">Toàn dòng họ</p>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          {[
            { v: totals.family_count, l: 'Nhánh' },
            { v: totals.member_count, l: 'Thành viên' },
            { v: totals.elder_count, l: 'Người thân' },
            { v: totals.memory_count, l: 'Kỷ niệm' },
            { v: totals.event_count, l: 'Sự kiện' },
          ].map((t, i) => (
            <div key={t.l} className="animate-scale-in" style={{ animationDelay: `${80 + i * 55}ms`, opacity: 0 }}>
              <p className="text-2xl font-extrabold animate-number-pop" style={{ animationDelay: `${200 + i * 55}ms` }}>{t.v}</p>
              <p className="text-xs text-white/70">{t.l}</p>
            </div>
          ))}
        </div>
      </Card>

      {branches.length === 0 ? (
        <EmptyState icon={<Icon name="users" size={36} className="text-primary" />} title="Dòng họ chưa có nhánh nào" />
      ) : (
        <div className="grid gap-3.5 stagger-list">
          {branches.map((b, i) => (
            <Card key={b.id} padding="md" className="animate-slide-up" style={{ animationDelay: `${i * 40}ms`, opacity: 0 } as React.CSSProperties}>
              <p className="font-extrabold text-ink truncate mb-1.5">{b.name}</p>
              <p className="text-xs font-medium text-muted inline-flex items-center flex-wrap gap-x-1">
                {b.member_count} thành viên · <Icon name="user" size={12} /> {b.elder_count} người thân · <Icon name="camera" size={12} /> {b.memory_count} kỷ niệm · <Icon name="calendar" size={12} /> {b.event_count} sự kiện
              </p>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
