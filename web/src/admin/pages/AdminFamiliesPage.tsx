import { useEffect, useState } from 'react'
import { Card } from '../../components/Card'
import { Badge } from '../../components/Badge'
import { Icon } from '../../components/Icon'
import { PageLoader } from '../../components/Spinner'
import { adminService, type AdminFamily } from '../adminService'
import { fmt, fmtBytes, planLabel } from '../adminUtils'

export default function AdminFamiliesPage() {
  const [families, setFamilies] = useState<AdminFamily[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    adminService.getFamilies()
      .then(r => setFamilies(r.data.data.families))
      .catch(() => setError('Không tải được danh sách gia đình.'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <PageLoader />

  return (
    <div className="space-y-[26px]">
      <h1 className="text-[26px] leading-tight font-display font-extrabold text-primary tracking-tight animate-slide-down" style={{ opacity: 0 }}>Gia đình ({fmt(families.length)})</h1>
      <Card padding="md">
        {error && <p className="text-danger font-semibold text-sm mb-4">{error}</p>}
        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full text-sm min-w-[560px]">
            <thead>
              <tr className="text-left text-xs font-semibold text-primary border-b border-border">
                <th className="py-3 pr-3">Tên gia đình</th>
                <th className="py-3 pr-3">Thành viên</th>
                <th className="py-3 pr-3">Gói</th>
                <th className="py-3 pr-3">Dung lượng</th>
                <th className="py-3">Ngày tạo</th>
              </tr>
            </thead>
            <tbody>
              {families.map((f, i) => {
                // Đang trả phí = có expires_at trong tương lai (checkout thật luôn set +30 ngày) — KHÔNG dùng
                // plan!=='free': gia đình vừa trả 129.000đ cho gói Basic vẫn có plan='free'.
                const isPaying = !!f.expires_at && new Date(f.expires_at) > new Date()
                return (
                  <tr
                    key={f.id}
                    className="border-b border-border/60 animate-slide-up transition-colors duration-150 hover:bg-warm-50/60"
                    style={{ animationDelay: `${i * 35}ms`, opacity: 0 }}
                  >
                    <td className="py-3 pr-3 font-semibold text-ink">{f.name}</td>
                    <td className="py-3 pr-3 font-semibold text-ink-soft">{f.member_count}</td>
                    <td className="py-3 pr-3">
                      <Badge color={isPaying ? 'yellow' : 'gray'}>
                        {isPaying && <Icon name="crown" size={12} weight="fill" />}{planLabel(f.plan)}
                      </Badge>
                    </td>
                    <td className="py-3 pr-3 text-xs font-medium text-ink-soft">
                      {fmtBytes(Number(f.storage_used_bytes ?? 0))} / {fmtBytes(Number(f.storage_limit_bytes ?? 0))}
                    </td>
                    <td className="py-3 text-xs font-medium text-ink-soft">{f.created_at}</td>
                  </tr>
                )
              })}
              {families.length === 0 && !error && (
                <tr><td colSpan={5} className="py-10 text-center text-ink-soft font-medium">Chưa có gia đình nào.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
