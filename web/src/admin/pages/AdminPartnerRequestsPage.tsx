import { useEffect, useState } from 'react'
import { Card } from '../../components/Card'
import { PageLoader } from '../../components/Spinner'
import { Icon } from '../../components/Icon'
import { adminService, type AdminPartnerRequest } from '../adminService'
import { fmt } from '../adminUtils'

const STATUS_LABEL: Record<AdminPartnerRequest['status'], string> = {
  new:       'Mới',
  contacted: 'Đã liên hệ',
  closed:    'Đã đóng',
}
const STATUS_CLASS: Record<AdminPartnerRequest['status'], string> = {
  new:       'bg-blue-100 text-blue-700',
  contacted: 'bg-amber-100 text-amber-700',
  closed:    'bg-green-100 text-green-700',
}

function StatusBadge({ status }: { status: AdminPartnerRequest['status'] }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${STATUS_CLASS[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  )
}

interface DetailModalProps {
  req: AdminPartnerRequest
  onClose: () => void
  onSaved: (updated: AdminPartnerRequest) => void
}

function DetailModal({ req, onClose, onSaved }: DetailModalProps) {
  const [status, setStatus] = useState<AdminPartnerRequest['status']>(req.status)
  const [note, setNote]     = useState(req.note ?? '')
  const [saving, setSaving] = useState(false)
  const [err, setErr]       = useState('')

  const handleSave = async () => {
    setSaving(true); setErr('')
    try {
      const r = await adminService.updatePartnerRequest(req.id, status, note || undefined)
      onSaved(r.data.data.request)
      onClose()
    } catch { setErr('Lưu thất bại. Vui lòng thử lại.') }
    finally  { setSaving(false) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50" onClick={onClose}>
      <div
        className="bg-surface w-full max-w-lg rounded-[20px] p-6 shadow-2xl space-y-5"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-ink">{req.full_name}</h2>
            <p className="text-xs text-ink-soft mt-0.5">{req.org_name}</p>
          </div>
          <button onClick={onClose} className="p-1.5 text-ink-soft hover:text-ink">
            <Icon name="x" size={20} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div><p className="text-xs text-ink-faint mb-0.5">Email</p><p className="font-medium text-ink break-all">{req.email}</p></div>
          <div><p className="text-xs text-ink-faint mb-0.5">Điện thoại</p><p className="font-medium text-ink">{req.phone}</p></div>
          <div className="col-span-2"><p className="text-xs text-ink-faint mb-0.5">Ngày gửi</p><p className="font-medium text-ink">{req.created_at}</p></div>
        </div>

        <div>
          <p className="text-xs text-ink-faint mb-1">Nội dung hợp tác</p>
          <p className="text-sm text-ink leading-relaxed whitespace-pre-wrap bg-warm-50 rounded-xl p-3">{req.message}</p>
        </div>

        <div>
          <label className="text-xs text-ink-faint block mb-1">Trạng thái</label>
          <div className="flex gap-2">
            {(['new', 'contacted', 'closed'] as const).map(s => (
              <button
                key={s}
                onClick={() => setStatus(s)}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  status === s ? 'bg-primary text-white border-primary' : 'border-border text-ink hover:bg-warm-50'
                }`}
              >
                {STATUS_LABEL[s]}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs text-ink-faint block mb-1">Ghi chú nội bộ</label>
          <textarea
            value={note}
            onChange={e => setNote(e.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="Ghi chú về lần liên hệ, kết quả trao đổi..."
            className="w-full text-sm border border-border rounded-xl px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-primary/30 bg-surface"
          />
        </div>

        {err && <p className="text-xs text-danger font-medium">{err}</p>}

        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-semibold text-ink-soft hover:bg-warm-50 border border-border transition-colors">
            Huỷ
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2 rounded-xl text-sm font-semibold bg-primary text-white hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {saving ? 'Đang lưu…' : 'Lưu'}
          </button>
        </div>
      </div>
    </div>
  )
}

type FilterStatus = '' | 'new' | 'contacted' | 'closed'

export default function AdminPartnerRequestsPage() {
  const [requests, setRequests] = useState<AdminPartnerRequest[]>([])
  const [total, setTotal]       = useState(0)
  const [page, setPage]         = useState(1)
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('')
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState('')
  const [selected, setSelected] = useState<AdminPartnerRequest | null>(null)

  const load = (p = page, s = filterStatus) => {
    setLoading(true); setError('')
    adminService.getPartnerRequests(p, s)
      .then(r => { setRequests(r.data.data.requests); setTotal(r.data.data.pagination.total) })
      .catch(() => setError('Không tải được danh sách.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load(1, filterStatus) }, [filterStatus])

  const handleFilterChange = (s: FilterStatus) => { setFilterStatus(s); setPage(1) }

  const handleSaved = (updated: AdminPartnerRequest) => {
    setRequests(prev => prev.map(r => r.id === updated.id ? updated : r))
  }

  const countNew = requests.filter(r => r.status === 'new').length

  if (loading && requests.length === 0) return <PageLoader />

  return (
    <div className="space-y-[26px] animate-fade-in">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[26px] leading-tight font-semibold text-primary tracking-tight">Yêu cầu hợp tác</h1>
          <p className="text-sm text-ink-soft mt-1">
            {fmt(total)} yêu cầu{countNew > 0 ? ` · ${countNew} mới chưa xử lý` : ''}
          </p>
        </div>
        <button
          onClick={() => load(page, filterStatus)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-surface border border-border text-sm font-semibold text-ink hover:bg-warm-50 transition-colors"
        >
          <Icon name="refresh" size={16} />
          Làm mới
        </button>
      </div>

      {error && <Card padding="md" className="text-danger font-semibold">{error}</Card>}

      {/* Filter tabs */}
      <div className="flex gap-2 flex-wrap">
        {(['', 'new', 'contacted', 'closed'] as FilterStatus[]).map(s => (
          <button
            key={s}
            onClick={() => handleFilterChange(s)}
            className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors ${
              filterStatus === s
                ? 'bg-primary text-white'
                : 'bg-surface border border-border text-ink-soft hover:bg-warm-50'
            }`}
          >
            {s === '' ? 'Tất cả' : STATUS_LABEL[s]}
          </button>
        ))}
      </div>

      <Card padding="none">
        {requests.length === 0 && !loading ? (
          <div className="py-16 text-center text-ink-soft text-sm">Chưa có yêu cầu nào.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-bold text-ink-soft uppercase tracking-wider border-b border-border">
                  <th className="px-5 py-3">Người gửi</th>
                  <th className="px-5 py-3">Đơn vị</th>
                  <th className="px-5 py-3 hidden md:table-cell">Liên hệ</th>
                  <th className="px-5 py-3">Trạng thái</th>
                  <th className="px-5 py-3 hidden lg:table-cell">Ngày gửi</th>
                  <th className="px-5 py-3 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {requests.map(r => (
                  <tr key={r.id} className="hover:bg-warm-50 transition-colors cursor-pointer" onClick={() => setSelected(r)}>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-ink">{r.full_name}</p>
                      {r.note && <p className="text-xs text-ink-faint mt-0.5 truncate max-w-[180px]">{r.note}</p>}
                    </td>
                    <td className="px-5 py-3.5 text-ink-soft max-w-[160px] truncate">{r.org_name}</td>
                    <td className="px-5 py-3.5 hidden md:table-cell">
                      <p className="text-ink-soft">{r.email}</p>
                      <p className="text-xs text-ink-faint">{r.phone}</p>
                    </td>
                    <td className="px-5 py-3.5"><StatusBadge status={r.status} /></td>
                    <td className="px-5 py-3.5 hidden lg:table-cell text-ink-faint">{r.created_at}</td>
                    <td className="px-5 py-3.5 text-ink-faint"><Icon name="chevron-right" size={16} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Pagination */}
      {total > 20 && (
        <div className="flex items-center justify-center gap-3">
          <button
            disabled={page === 1}
            onClick={() => { const p = page - 1; setPage(p); load(p) }}
            className="px-4 py-2 rounded-xl text-sm font-semibold border border-border text-ink disabled:opacity-40 hover:bg-warm-50 transition-colors"
          >
            ← Trước
          </button>
          <span className="text-sm text-ink-soft">Trang {page} / {Math.ceil(total / 20)}</span>
          <button
            disabled={page >= Math.ceil(total / 20)}
            onClick={() => { const p = page + 1; setPage(p); load(p) }}
            className="px-4 py-2 rounded-xl text-sm font-semibold border border-border text-ink disabled:opacity-40 hover:bg-warm-50 transition-colors"
          >
            Sau →
          </button>
        </div>
      )}

      {selected && <DetailModal req={selected} onClose={() => setSelected(null)} onSaved={handleSaved} />}
    </div>
  )
}
