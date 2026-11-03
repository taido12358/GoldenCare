import React, { useEffect, useState } from 'react'
import { useFamilyStore } from '../../store/useFamilyStore'
import { digestService, type WeeklyDigest } from '../../services/digestService'
import { SubPageHeader } from '../../components/SubPageHeader'
import { Skeleton } from '../../components/Skeleton'
import { StateEmpty, StateError } from '../../components/StateBlocks'
import { Card } from '../../components/Card'
import { Icon } from '../../components/Icon'

const fmtDM = (iso: string): string => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

function Tile({ label, value, tone = 'ink', delay = 0 }: { label: string; value: string; tone?: 'ink' | 'warn' | 'good'; delay?: number }) {
  const cls = tone === 'warn' ? 'text-danger' : tone === 'good' ? 'text-success' : 'text-ink'
  return (
    <div className="rounded-2xl border border-border/60 bg-surface px-4 py-3 animate-scale-in hover:-translate-y-0.5 transition-transform duration-200" style={{ animationDelay: `${delay}ms`, opacity: 0 }}>
      <p className="text-xs font-semibold text-muted">{label}</p>
      <p className={`text-xl font-bold ${cls}`}>{value}</p>
    </div>
  )
}

/** Bản tin tuần cho con cháu: đoạn văn (AI hoặc mẫu) + thẻ số liệu do hệ thống tính (không phụ thuộc đoạn văn). */
export default function DigestPage() {
  const { currentFamily } = useFamilyStore()
  const [digests, setDigests] = useState<WeeklyDigest[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    if (!currentFamily) return
    let alive = true
    setFailed(false)
    // Lỗi tải ≠ "chưa có bản tin": hiện trạng thái lỗi có Thử lại.
    digestService.list(currentFamily.id).then(r => { if (alive) setDigests(r.data.data.digests) }).catch(() => { if (alive) { setFailed(true); setDigests([]) } })
    return () => { alive = false }
  }, [currentFamily, reload])

  const header = <SubPageHeader backTo="/settings" backLabel="Quay lại Cài đặt" icon="file-text" title="Bản tin tuần" subtitle="Tóm tắt tình hình người thân và gia đình mỗi Chủ Nhật" />
  const privacy = (
    <p className="rounded-2xl bg-sage-light px-4 py-3 text-sm text-sage-dark flex items-start gap-2">
      <Icon name="shield" size={18} className="flex-shrink-0 mt-px" />
      <span><strong>Riêng tư:</strong> bản tin chỉ hiện cho con cháu, không gửi cho ông bà, và chỉ gồm người đã đồng ý chia sẻ sức khoẻ.</span>
    </p>
  )

  if (digests === null) {
    return <div className="max-w-[960px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6">{header}<div className="space-y-4" aria-busy="true">{[0, 1].map(i => <Skeleton key={i} className="h-48 w-full !rounded-4xl" />)}</div></div>
  }

  return (
    <div className="max-w-[960px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6 animate-fade-in">
      {header}
      {privacy}
      {failed ? (
        <StateError title="Chưa tải được bản tin" onRetry={() => { setDigests(null); setReload(n => n + 1) }} />
      ) : digests.length === 0 ? (
        <StateEmpty icon="file-text" title="Chưa có bản tin nào" message="Bản tin đầu tiên gửi vào tối Chủ Nhật khi gia đình có người thân đã đồng ý chia sẻ sức khoẻ." />
      ) : digests.map((d, i) => (
        <Card key={d.id} padding="lg" className="space-y-4 bg-surface border border-border/60 animate-slide-up" style={{ animationDelay: `${i * 60}ms`, opacity: 0 } as React.CSSProperties}>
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
                  <Tile delay={40} label="Uống thuốc" value={resolved > 0 ? `${e.meds.taken}/${resolved} liều` : 'Chưa có lịch'} tone={e.meds.missed >= 3 ? 'warn' : resolved > 0 ? 'good' : 'ink'} />
                  <Tile delay={80} label="Bỏ lỡ" value={`${e.meds.missed} liều`} tone={e.meds.missed > 0 ? 'warn' : 'ink'} />
                  <Tile delay={120} label="Báo trạng thái" value={`${e.checkins.total} lần`} tone={e.checkins.call_me > 0 ? 'warn' : 'ink'} />
                  <Tile delay={160} label="Mở ứng dụng" value={`${e.active_days}/7 ngày`} />
                </div>
              </div>
            )
          })}
          <div className="grid grid-cols-2 gap-2">
            <Tile delay={40} label="Kỷ niệm mới" value={String(d.stats.memories_added)} />
            <Tile delay={90} label="Lời chúc đã gửi" value={String(d.stats.greetings_sent)} />
          </div>
        </Card>
      ))}
    </div>
  )
}
