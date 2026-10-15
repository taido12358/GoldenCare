import { useEffect, useState } from 'react'
import { useFamilyStore } from '../../store/useFamilyStore'
import { digestService, type WeeklyDigest } from '../../services/digestService'
import { PageHeader } from '../../components/PageHeader'
import { PageLoader } from '../../components/Spinner'
import { EmptyState } from '../../components/EmptyState'
import { Card } from '../../components/Card'
import { Icon } from '../../components/Icon'

const fmtDM = (iso: string): string => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

function Tile({ label, value, tone = 'ink' }: { label: string; value: string; tone?: 'ink' | 'warn' | 'good' }) {
  const cls = tone === 'warn' ? 'text-danger' : tone === 'good' ? 'text-success' : 'text-ink'
  return (
    <div className="rounded-2xl border border-border/60 bg-surface px-4 py-3">
      <p className="text-xs font-semibold text-muted">{label}</p>
      <p className={`text-xl font-bold ${cls}`}>{value}</p>
    </div>
  )
}

/** Bản tin tuần cho con cháu: đoạn văn (AI hoặc mẫu) + thẻ số liệu do hệ thống tính (không phụ thuộc đoạn văn). */
export default function DigestPage() {
  const { currentFamily } = useFamilyStore()
  const [digests, setDigests] = useState<WeeklyDigest[] | null>(null)

  useEffect(() => {
    if (!currentFamily) return
    let alive = true
    digestService.list(currentFamily.id).then(r => { if (alive) setDigests(r.data.data.digests) }).catch(() => { if (alive) setDigests([]) })
    return () => { alive = false }
  }, [currentFamily])

  if (digests === null) return <PageLoader />

  return (
    <div className="page-container animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name="file-text" size={22} />}
        title="Bản tin tuần"
        subtitle="Tóm tắt tình hình người thân và gia đình mỗi Chủ Nhật. Chỉ hiển thị cho con cháu."
        backTo="/home"
        backLabel="Quay lại Trang chủ"
      />
      {digests.length === 0 ? (
        <EmptyState icon={<Icon name="file-text" size={36} className="text-primary" />} title="Chưa có bản tin nào" message="Bản tin đầu tiên sẽ được gửi vào tối Chủ Nhật khi gia đình có người thân đã đồng ý chia sẻ thông tin sức khỏe." />
      ) : digests.map(d => (
        <Card key={d.id} padding="lg" className="space-y-4 bg-surface border border-border/60">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-ink">Tuần {fmtDM(d.week_start)} – {fmtDM(addDays(d.week_start, 6))}</h2>
            {d.source === 'ai' && <span className="text-xs font-semibold text-muted">Do AI diễn đạt</span>}
          </div>
          <p className="text-ink-soft leading-relaxed whitespace-pre-line text-[15px]">{d.text}</p>
          {d.stats.elders.map(e => {
            const resolved = e.meds.taken + e.meds.missed + e.meds.skipped
            return (
              <div key={e.alias} className="space-y-2">
                <p className="text-sm font-bold text-ink">{e.name}</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <Tile label="Uống thuốc" value={resolved > 0 ? `${e.meds.taken}/${resolved} liều` : 'Chưa có lịch'} tone={e.meds.missed >= 3 ? 'warn' : resolved > 0 ? 'good' : 'ink'} />
                  <Tile label="Bỏ lỡ" value={`${e.meds.missed} liều`} tone={e.meds.missed > 0 ? 'warn' : 'ink'} />
                  <Tile label="Báo trạng thái" value={`${e.checkins.total} lần`} tone={e.checkins.call_me > 0 ? 'warn' : 'ink'} />
                  <Tile label="Mở ứng dụng" value={`${e.active_days}/7 ngày`} />
                </div>
              </div>
            )
          })}
          <div className="grid grid-cols-2 gap-2">
            <Tile label="Kỷ niệm mới" value={String(d.stats.memories_added)} />
            <Tile label="Lời chúc đã gửi" value={String(d.stats.greetings_sent)} />
          </div>
        </Card>
      ))}
    </div>
  )
}
