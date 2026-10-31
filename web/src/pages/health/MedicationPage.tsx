import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Card } from '../../components/Card'
import { healthService, Medication, TodayMedLog, AdherenceResult, PrescriptionMedication } from '../../services/healthService'
import { useCurrentPlan } from '../../hooks/usePlanGate'
import { memoryService } from '../../services/memoryService'
import { resizePhotoForUpload } from '../../utils/imageResize'
import { putToPresignedUrl } from '../../services/uploadService'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { Button } from '../../components/Button'
import { Input, Textarea } from '../../components/Input'
import { Modal } from '../../components/Modal'
import { ConfirmModal } from '../../components/ConfirmModal'
import { Badge } from '../../components/Badge'
import { PageLoader } from '../../components/Spinner'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'
import { Icon } from '../../components/Icon'
import { toast } from '../../store/useToastStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { useAppConfig } from '../../hooks/useAppConfig'

// Ngày LOCAL "YYYY-MM-DD" — không dùng toISOString() (ngày UTC, lệch 1 ngày lúc 0h–7h sáng VN)
function ymd(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

// Dọn ô nhập giờ tự do trước khi gửi lên server — server đòi đúng "HH:MM" 2 chữ số (regex chặt để
// dữ liệu lưu nhất quán), nhưng người dùng gõ tay rất dễ thiếu số 0 đầu ("8:00") hoặc để dư dấu
// phẩy cuối ("8:00, 20:00,") sinh ra phần tử rỗng — cả 2 trước đây bị server từ chối 400 dù ý định
// người dùng rõ ràng hợp lệ. Bỏ qua phần tử rỗng, tự thêm số 0 đầu cho giờ/phút 1 chữ số; chuỗi
// thật sự sai định dạng (vd chữ) vẫn giữ nguyên để server báo lỗi cụ thể như bình thường.
function normalizeReminderTimes(raw: string): string[] {
  return raw
    .split(',')
    .map(t => t.trim())
    .filter(Boolean)
    .map(t => {
      const m = t.match(/^(\d{1,2}):(\d{1,2})$/)
      if (!m) return t
      return `${m[1].padStart(2, '0')}:${m[2].padStart(2, '0')}`
    })
}

export default function MedicationPage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { members, currentFamily } = useFamilyStore()
  const plan = useCurrentPlan()
  const [searchParams] = useSearchParams()
  const [meds, setMeds] = useState<Medication[]>([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ medication_name: '', dosage: '', reminder_times: '08:00', start_date: ymd(new Date()), notes: '', quantity: '' })
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  // Cho phép mở thẳng vào lịch thuốc của 1 thành viên khác qua ?user_id=... (vd từ "Nhiệm vụ hôm
  // nay" ở Trang chủ) — chỉ chấp nhận nếu ID đó thật sự là thành viên trong gia đình đang xem,
  // tránh tin thẳng giá trị tuỳ ý từ URL.
  const requestedUserId = searchParams.get('user_id')
  const initialUserId = (requestedUserId && members.some(m => m.user_id === requestedUserId))
    ? requestedUserId
    : (user?.id ?? '')
  const [selectedUserId, setSelectedUserId] = useState(initialUserId)
  const [todayLogs, setTodayLogs] = useState<TodayMedLog[]>([])
  const [adherence, setAdherence] = useState<AdherenceResult | null>(null)
  const [adherenceDays, setAdherenceDays] = useState<7 | 30>(7)
  const today = ymd(new Date())
  // Theo dõi id đang xử lý (log/thuốc) để chặn double-click gửi trùng request — trước
  // đây handleLog/handleToggle/handleDelete không có guard nào (khác AdminDashboardPage
  // đã dùng đúng pattern `busy` này).
  const [busy, setBusy] = useState<string | null>(null)

  // Quét đơn thuốc bằng ảnh (chỉ hiện khi hệ thống đã bật tính năng — dữ liệu sức khoẻ gửi tới AI)
  const appConfig = useAppConfig()
  const scanAvailable = !!appConfig?.ai?.prescription_scan
  const [showScan, setShowScan] = useState(false)
  const [scanFile, setScanFile] = useState<File | null>(null)
  const [scanLoading, setScanLoading] = useState(false)
  const [scanResult, setScanResult] = useState<{ scanId: string } | null>(null)
  const [reviewMeds, setReviewMeds] = useState<PrescriptionMedication[]>([])
  const [confirmingReview, setConfirmingReview] = useState(false)
  const scanFileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!selectedUserId) return
    healthService.getAdherence(selectedUserId, adherenceDays)
      .then(r => setAdherence(r.data.data))
      .catch(() => setAdherence(null))
  }, [selectedUserId, adherenceDays])

  // Bug thật: trước đây .catch(() => {}) không xoá todayLogs/meds cũ — chuyển thành viên đang xem
  // (member-pill selector) rồi API của người MỚI lỗi mạng sẽ để nguyên lịch thuốc của người CŨ
  // hiển thị dưới ngữ cảnh "đang xem" người mới, dễ hiểu nhầm là lịch thuốc của người đang chọn.
  // Nghiêm trọng hơn các trang khác vì đây là dữ liệu sức khoẻ/thuốc men. Xoá về rỗng khi lỗi, cùng
  // cách getAdherence ở trên đã làm đúng (setAdherence(null)).
  const loadToday = useCallback(() => {
    if (!selectedUserId) return
    healthService.getMedicationsToday(selectedUserId, today).then(r => setTodayLogs(r.data.data.logs)).catch(() => setTodayLogs([]))
  }, [selectedUserId, today])

  useEffect(() => {
    if (!selectedUserId) { setLoading(false); return }
    setLoading(true)
    healthService.getMedications(selectedUserId).then(r => setMeds(r.data.data.medications)).catch(() => setMeds([])).finally(() => setLoading(false))
    loadToday()
  }, [selectedUserId, loadToday])

  const isOwnSchedule = !!user && selectedUserId === user.id
  // Ông bà tự vào đây tick lịch của chính mình vẫn dùng chung UI "chữ gọn" với Con cháu quản lý hộ
  // — trong khi trang chủ riêng cho Ông bà đã có chữ/nút to hơn hẳn (VoiceReminderCard cũng theo
  // đúng pattern bật/tắt cỡ chữ qua prop `elder`). Theo góp ý Gemini UI/UX: phóng to riêng khu vực
  // "Hôm nay" — nơi Ông bà thật sự bấm "Đã uống"/"Bỏ qua" — khi người đang xem CHÍNH LÀ Ông bà và
  // đang xem lịch của chính mình, không đổi gì cho Con cháu hay khi xem lịch người khác.
  const isElderSelf = isOwnSchedule && user?.role === 'elder'

  const handleLog = async (logId: string, status: 'taken' | 'skipped') => {
    if (!isOwnSchedule || busy === logId) return
    setBusy(logId)
    setTodayLogs(prev => prev.map(l => l.id === logId ? { ...l, status } : l))
    try { await healthService.updateMedicationLog(logId, status) } catch { loadToday() }
    finally { setBusy(null) }
  }

  const handleAdd = async () => {
    if (!form.medication_name.trim() || !user) return
    setSaving(true)
    try {
      // Upload ảnh viên thuốc (nếu có) — nén nhỏ bằng Canvas rồi PUT qua presigned URL.
      let photoUrl: string | null = null
      if (photoFile && currentFamily) {
        try {
          const { thumbnail, outputType, outputExt } = await resizePhotoForUpload(photoFile)
          const presigned = await memoryService.getPresignedUrl({
            family_id: currentFamily.id, file_name: `medication${outputExt}`,
            file_size_bytes: thumbnail.blob.size, content_type: outputType,
          })
          const { upload_url, public_url } = presigned.data.data
          await putToPresignedUrl(upload_url, thumbnail.blob, outputType)
          photoUrl = public_url
        } catch { /* ảnh hỏng không chặn việc lưu lịch thuốc */ }
      }
      const res = await healthService.createMedication({
        user_id: selectedUserId, medication_name: form.medication_name.trim(),
        dosage: form.dosage || undefined,
        reminder_times: normalizeReminderTimes(form.reminder_times),
        start_date: form.start_date,
        notes: form.notes || undefined,
        quantity_total: form.quantity.trim() ? Math.max(1, parseInt(form.quantity.trim(), 10) || 1) : null,
        photo_url: photoUrl,
      })
      setMeds(prev => [res.data.data.medication, ...prev])
      setShowAdd(false)
      setForm({ medication_name: '', dosage: '', reminder_times: '08:00', start_date: ymd(new Date()), notes: '', quantity: '' })
      setPhotoFile(null)
      loadToday()
    } catch (err) {
      // Trước đây bắt lỗi rồi luôn hiện toast chung "Không thể thêm thuốc" — server thật ra đã trả
      // về lý do cụ thể (vd giờ uống sai định dạng "8:00" thay vì "08:00"), bị bỏ qua hoàn toàn nên
      // người dùng không biết sửa gì mà thử lại. Phát hiện khi test nhập giờ lệch định dạng qua UI.
      toast.error(getFriendlyErrorMessage(err, 'Không thể thêm thuốc. Vui lòng thử lại.'))
    }
    finally { setSaving(false) }
  }

  // Chỉ được bật/tắt/xoá lịch thuốc của CHÍNH mình từ đây — quản lý thuốc của người khác (vd con
  // cháu quản lý thuốc ông bà) nên đi qua màn hình xác nhận riêng, tránh bấm nhầm tắt/xoá lịch
  // thuốc của người khác chỉ bằng 1 click khi đang xem chung danh sách thành viên.
  const handleToggle = async (med: Medication) => {
    if (!isOwnSchedule || busy === med.id) return
    setBusy(med.id)
    setMeds(prev => prev.map(m => m.id === med.id ? { ...m, is_active: !m.is_active } : m))
    try {
      await healthService.updateMedication(med.id, { is_active: !med.is_active })
    } catch (err) {
      setMeds(prev => prev.map(m => m.id === med.id ? { ...m, is_active: med.is_active } : m))
      toast.error(getFriendlyErrorMessage(err, 'Không thể cập nhật thuốc. Vui lòng thử lại.'))
    } finally {
      setBusy(null)
    }
  }

  // Bug thật: trước đây dùng `confirm()` gốc trình duyệt — cùng lớp lỗi đã sửa ở
  // MemoryDetailPage.tsx/CalendarPage.tsx/EventDetailPage.tsx (không đồng bộ ConfirmModal, chặn
  // hoàn toàn trình duyệt cho tới khi tự đóng).
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)
  const handleDelete = (id: string) => {
    if (!isOwnSchedule || busy === id) return
    setPendingDeleteId(id)
  }
  const doDelete = async () => {
    const id = pendingDeleteId
    if (!id) return
    setPendingDeleteId(null)
    setBusy(id)
    const prevMeds = meds
    setMeds(prev => prev.filter(m => m.id !== id))
    try {
      await healthService.deleteMedication(id)
    } catch (err) {
      setMeds(prevMeds)
      toast.error(getFriendlyErrorMessage(err, 'Không thể xoá thuốc. Vui lòng thử lại.'))
    } finally {
      setBusy(null)
    }
  }

  const atMedLimit = plan === 'free' && meds.length >= 1

  const handleScan = async () => {
    if (!scanFile || !currentFamily || !user) return
    setScanLoading(true)
    try {
      const { thumbnail, outputType, outputExt } = await resizePhotoForUpload(scanFile)
      const presigned = await memoryService.getPresignedUrl({
        family_id: currentFamily.id, file_name: `prescription${outputExt}`,
        file_size_bytes: thumbnail.blob.size, content_type: outputType,
      })
      const { upload_url, public_url } = presigned.data.data
      await putToPresignedUrl(upload_url, thumbnail.blob, outputType)
      const res = await healthService.scanPrescriptionImage(selectedUserId, public_url, currentFamily.id)
      const { scan_id, medications } = res.data.data
      setScanResult({ scanId: scan_id })
      setReviewMeds(medications.map(m => ({ ...m, start_date: m.start_date ?? ymd(new Date()) })))
      setShowScan(false)
      setScanFile(null)
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Không quét được đơn thuốc. Thử lại hoặc nhập tay.'))
    } finally {
      setScanLoading(false)
    }
  }

  const handleConfirmReview = async () => {
    if (!scanResult) return
    setConfirmingReview(true)
    try {
      await healthService.confirmPrescriptionScan(scanResult.scanId, reviewMeds)
      toast.success(`Đã lưu ${reviewMeds.length} lịch uống thuốc`)
      setScanResult(null)
      setReviewMeds([])
      healthService.getMedications(selectedUserId).then(r => setMeds(r.data.data.medications)).catch(() => {})
      loadToday()
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Không thể lưu. Vui lòng thử lại.'))
    } finally {
      setConfirmingReview(false)
    }
  }

  return (
    <div className="page-container animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name="pill" size={22} />}
        title="Quản lý uống thuốc"
        subtitle="Lên lịch nhắc nhở uống thuốc và theo dõi tiến độ của gia đình"
        backTo="/health"
        backLabel="Quay lại Sức khỏe"
        actions={
          <div className="flex gap-2">
            {scanAvailable && (
              <Button size="sm" variant="outline" onClick={() => setShowScan(true)}>
                📷 Quét đơn thuốc
              </Button>
            )}
            <Button size="sm" onClick={() => setShowAdd(true)} disabled={atMedLimit}>
              <span>+</span> Thêm
            </Button>
          </div>
        }
      />

      {atMedLimit && (
        <div className="rounded-2xl bg-warning-light border border-warning/30 px-4 py-3 flex items-start gap-3">
          <Icon name="lock" size={18} className="text-warning flex-shrink-0 mt-0.5" />
          <p className="text-sm font-semibold text-warning-dark flex-1">
            Gói Miễn phí chỉ cho phép 1 lịch uống thuốc.{' '}
            <button onClick={() => navigate('/subscription')} className="underline font-bold">Nâng cấp lên BASIC</button> để thêm không giới hạn.
          </p>
        </div>
      )}

      {/* Member selector */}
      {members.length > 1 && (
        <div className="flex gap-2.5 mb-2 overflow-x-auto pb-2 scrollbar-none">
          {members.map(m => (
            <button 
              key={m.user_id} 
              onClick={() => setSelectedUserId(m.user_id)}
              className={`flex-shrink-0 px-4 py-2 rounded-2xl text-sm font-bold border-2 transition-[transform,background-color,border-color,color,box-shadow] duration-200 active:scale-95 cursor-pointer ${
                selectedUserId === m.user_id 
                  ? 'bg-primary border-primary text-white shadow-sm shadow-primary/10' 
                  : 'border-border bg-surface text-ink-soft hover:bg-warm-50'
              }`}
            >
              <Icon name="user" size={13} className="inline mr-1 -mt-0.5" /> {m.name}
            </button>
          ))}
        </div>
      )}

      {/* ── Biểu đồ tuân thủ 7/30 ngày ── */}
      {adherence && adherence.daily.some(d => d.total > 0) && (
        <Card padding="lg" className="bg-surface border border-border/60">
          <div className="flex items-center justify-between mb-3">
            <p className="font-extrabold text-ink">Tuân thủ uống thuốc</p>
            <div className="flex gap-1.5">
              {([7, 30] as const).map(d => (
                <button
                  key={d}
                  onClick={() => setAdherenceDays(d)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold border transition-colors ${
                    adherenceDays === d
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-ink-soft border-border hover:bg-warm-50'
                  }`}
                >
                  {d} ngày
                </button>
              ))}
            </div>
          </div>
          {adherence.overall_percent !== null && (
            <p className="text-3xl font-black text-ink mb-3">
              {adherence.overall_percent}<span className="text-lg font-bold text-muted">%</span>
            </p>
          )}
          <div className="flex items-end gap-0.5 h-14" role="img" aria-label={`Biểu đồ tuân thủ uống thuốc ${adherence.days} ngày`}>
            {adherence.daily.map(d => (
              <div key={d.date} className="flex-1 flex flex-col justify-end h-full" title={`${d.date.slice(8, 10)}/${d.date.slice(5, 7)}: ${d.percent === null ? 'không có lịch' : `${d.percent}% (${d.taken}/${d.total} liều)`}`}>
                {d.percent === null ? (
                  <div className="h-1 bg-warm-200 rounded-full" />
                ) : (
                  <div className="bg-primary rounded-t" style={{ height: `${Math.max(7, d.percent)}%` }} />
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-1.5">
            <span className="text-[11px] font-semibold text-muted">{adherence.from.slice(8, 10)}/{adherence.from.slice(5, 7)}</span>
            <span className="text-[11px] font-semibold text-muted">{adherence.to.slice(8, 10)}/{adherence.to.slice(5, 7)}</span>
          </div>
          {(() => {
            const missedTotal = adherence.daily.reduce((s, d) => s + d.missed, 0)
            return missedTotal > 0 ? (
              <p className="text-xs font-bold text-danger mt-2.5 inline-flex items-center gap-1"><Icon name="warning" size={13} /> {missedTotal} liều bỏ lỡ trong {adherence.days} ngày qua</p>
            ) : null
          })()}
        </Card>
      )}

      {/* ── Lịch uống thuốc HÔM NAY ── */}
      {todayLogs.length > 0 && (() => {
        const taken = todayLogs.filter(l => l.status === 'taken').length
        const pct = Math.round((taken / todayLogs.length) * 100)
        return (
          <Card padding="lg" className="bg-surface border border-border/60">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="font-extrabold text-ink flex items-center gap-1.5"><Icon name="calendar" size={16} /> Hôm nay</p>
                <p className="text-xs font-bold text-muted mt-0.5">Đã uống {taken}/{todayLogs.length} liều · tuân thủ {pct}%</p>
              </div>
              <span className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-extrabold border ${taken >= todayLogs.length ? 'bg-success-light text-success border-success/20' : 'bg-secondary-light text-secondary-dark border-secondary/20'}`}>
                {taken >= todayLogs.length ? <><Icon name="check" size={12} /> Hoàn thành</> : `Còn ${todayLogs.length - taken} liều`}
              </span>
            </div>
            <div className="w-full bg-warm-100 rounded-full h-2 overflow-hidden mb-4">
              {/* scaleX thay vì animate width — width đổi gây reflow mỗi frame trong suốt 500ms,
                  scaleX chỉ tốn compositor (GPU) nên mượt hơn. */}
              <div className="h-full w-full origin-left bg-success rounded-full transition-transform duration-500" style={{ transform: `scaleX(${pct / 100})` }} />
            </div>
            <div className="grid gap-2.5">
              {todayLogs.map(l => (
                <div key={l.id} className={`flex items-center gap-3 rounded-2xl border ${isElderSelf ? 'p-4' : 'p-3'} ${l.status === 'taken' ? 'bg-success-light/50 border-success/20' : l.status === 'skipped' ? 'bg-warm-50 border-border/50 opacity-70' : l.status === 'missed' ? 'bg-danger-light/40 border-danger/30' : 'bg-surface border-border/60'}`}>
                  <span className={`w-12 text-center font-black text-ink-soft flex-shrink-0 ${isElderSelf ? 'text-lg' : 'text-sm'}`}>{l.scheduled_time}</span>
                  <div className="flex-1 min-w-0">
                    <p className={`font-bold text-ink truncate ${isElderSelf ? 'text-lg' : 'text-sm'}`}>{l.medication_name}</p>
                    {l.dosage && <p className={`font-semibold text-muted ${isElderSelf ? 'text-sm' : 'text-xs'}`}>{l.dosage}</p>}
                  </div>
                  <div className={`flex flex-shrink-0 ${isElderSelf ? 'gap-3' : 'gap-2'}`}>
                    {isOwnSchedule ? (
                      <>
                        <button
                          onClick={() => handleLog(l.id, 'skipped')}
                          disabled={busy === l.id}
                          className={`rounded-xl font-bold transition-[transform,background-color,color] active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${isElderSelf ? 'px-4 py-2.5 text-sm' : 'px-3 py-1.5 text-xs'} ${l.status === 'skipped' ? 'bg-warm-300 text-ink' : 'bg-warm-100 text-muted hover:bg-warm-200'}`}
                        >
                          Bỏ qua
                        </button>
                        <button
                          onClick={() => handleLog(l.id, 'taken')}
                          disabled={busy === l.id}
                          className={`rounded-xl font-bold transition-[transform,background-color,color] active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${isElderSelf ? 'px-4 py-2.5 text-sm' : 'px-3 py-1.5 text-xs'} ${l.status === 'taken' ? 'bg-success text-white' : 'bg-success/10 text-success hover:bg-success/20'}`}
                        >
                          <Icon name="check" size={12} className="inline -mt-0.5" /> Đã uống
                        </button>
                      </>
                    ) : (
                      <span className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 ${l.status === 'taken' ? 'bg-success/10 text-success' : l.status === 'skipped' ? 'bg-warm-100 text-muted' : l.status === 'missed' ? 'bg-danger-light text-danger' : 'bg-secondary-light text-secondary-dark'}`}>
                        {l.status === 'taken' ? <><Icon name="check" size={12} /> Đã uống</> : l.status === 'skipped' ? 'Đã bỏ qua' : l.status === 'missed' ? <><Icon name="warning" size={12} /> Bỏ lỡ</> : 'Chưa uống'}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )
      })()}

      {loading ? (
        <PageLoader />
      ) : meds.length === 0 ? (
        <EmptyState
          icon={<Icon name="pill" size={36} />}
          title="Chưa có lịch uống thuốc nào"
          message="Hãy lên lịch để hệ thống tự động nhắc nhở uống thuốc đúng giờ."
          action={<Button onClick={() => setShowAdd(true)} size="sm" disabled={atMedLimit}>Thêm lịch thuốc đầu tiên</Button>}
        />
      ) : (
        <div className="grid gap-4">
          {meds.map(m => (
            <div 
              key={m.id} 
              className={`bg-surface rounded-3xl border border-border/70 p-5 shadow-card transition-[transform,box-shadow,border-color,opacity,background-color] duration-300 flex items-start gap-4 hover-lift ${
                !m.is_active ? 'opacity-60 bg-warm-50/50' : ''
              }`}
            >
              {m.photo_url ? (
                <img src={m.photo_url} alt={`Ảnh thuốc ${m.medication_name}`} className="w-12 h-12 rounded-2xl object-cover flex-shrink-0 border border-border/60" loading="lazy" />
              ) : (
                <div className="w-12 h-12 rounded-2xl bg-success-light text-success flex items-center justify-center flex-shrink-0">
                  <Icon name="pill" size={24} />
                </div>
              )}
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-start justify-between gap-4">
                  <h3 className="font-extrabold text-ink text-base md:text-lg leading-snug">{m.medication_name}</h3>
                  {isOwnSchedule ? (
                    <div className="flex items-center gap-3.5 flex-shrink-0">
                      <button
                        onClick={() => handleToggle(m)}
                        disabled={busy === m.id}
                        className={`w-11 h-6 rounded-full transition-colors relative flex items-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                          m.is_active ? 'bg-success' : 'bg-warm-200'
                        }`}
                      >
                        <div className={`w-4 h-4 rounded-full bg-white shadow absolute transition-transform top-1 left-1 ${
                          m.is_active ? 'translate-x-5' : 'translate-x-0'
                        }`} />
                      </button>
                      <button
                        onClick={() => handleDelete(m.id)}
                        disabled={busy === m.id}
                        className="w-7 h-7 rounded-lg bg-warm-50 hover:bg-danger-light text-muted hover:text-danger flex items-center justify-center transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Icon name="x" size={14} />
                      </button>
                    </div>
                  ) : (
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold flex-shrink-0 ${m.is_active ? 'bg-success-light text-success' : 'bg-warm-100 text-muted'}`}>
                      {m.is_active ? 'Đang dùng' : 'Đã tắt'}
                    </span>
                  )}
                </div>
                {m.dosage && <p className="text-sm font-bold text-ink-soft">Liều lượng: {m.dosage}</p>}
                {m.quantity_remaining !== null && (() => {
                  const dosesPerDay = m.reminder_times.length || 1
                  const daysLeft = Math.floor(m.quantity_remaining / dosesPerDay)
                  const isLow = daysLeft <= 3
                  return (
                    <p className={`text-sm font-bold ${isLow ? 'text-danger' : 'text-ink-soft'}`}>
                      Còn {m.quantity_remaining} liều {m.quantity_total ? `/ ${m.quantity_total}` : ''} · {daysLeft > 0 ? `~${daysLeft} ngày` : 'hết rồi'}
                      {isLow && m.quantity_remaining > 0 ? ' ⚠️ Sắp hết, nhớ mua thêm!' : ''}
                      {m.quantity_remaining === 0 ? ' — Đã hết thuốc!' : ''}
                    </p>
                  )
                })()}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {m.reminder_times.map(t => (
                    <Badge key={t} color="blue">
                      <Icon name="clock" size={12} /> Nhắc uống lúc {t}
                    </Badge>
                  ))}
                </div>
                {m.notes && (
                  <p className="text-xs text-ink-soft bg-warm-50 p-2.5 rounded-xl border border-dashed border-border/60 mt-2 leading-relaxed inline-flex items-start gap-1">
                    <Icon name="note" size={13} className="flex-shrink-0 mt-0.5" /> Ghi chú: {m.notes}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Thêm lịch uống thuốc mới">
        <div className="space-y-4 pt-2">
          <Input 
            label="Tên loại thuốc *" 
            placeholder="Ví dụ: Vitamin D3, Thuốc huyết áp..." 
            value={form.medication_name} 
            onChange={e => setForm(f => ({ ...f, medication_name: e.target.value }))} 
            autoFocus 
          />
          <Input 
            label="Liều lượng sử dụng" 
            placeholder="Ví dụ: 1 viên / lần, 5ml..." 
            value={form.dosage} 
            onChange={e => setForm(f => ({ ...f, dosage: e.target.value }))} 
          />
          <Input 
            label="Khung giờ nhắc nhở (cách nhau bằng dấu phẩy)" 
            placeholder="Ví dụ: 08:00, 20:00" 
            value={form.reminder_times} 
            onChange={e => setForm(f => ({ ...f, reminder_times: e.target.value }))} 
            hint="Nhập định dạng 24h, cách nhau bằng dấu phẩy"
          />
          <Input
            label="Ngày bắt đầu"
            type="date"
            value={form.start_date}
            onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))}
          />
          <Input
            label="Tổng số liều trong hộp (để trống nếu không theo dõi)"
            type="number"
            placeholder="Ví dụ: 30"
            value={form.quantity}
            onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))}
            hint="Hệ thống tự trừ dần mỗi lần đánh dấu đã uống và báo khi sắp hết"
          />
          <div>
            <label className="block text-sm font-bold text-ink-soft mb-1.5">Ảnh viên thuốc (giúp người thân nhận diện)</label>
            <input
              type="file"
              accept="image/*"
              onChange={e => setPhotoFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-ink-soft file:mr-3 file:px-4 file:py-2 file:rounded-xl file:border-0 file:bg-primary-light file:text-primary file:font-bold file:cursor-pointer"
            />
            {photoFile && <p className="text-xs text-muted mt-1">Đã chọn: {photoFile.name}</p>}
          </div>
          <Textarea 
            label="Ghi chú thêm" 
            placeholder="Ví dụ: Uống sau khi ăn no, tránh uống chung với trà..." 
            value={form.notes} 
            onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} 
            rows={3} 
          />
          
          <div className="flex gap-4 pt-4">
            <Button variant="outline" onClick={() => setShowAdd(false)} className="flex-1">
              Hủy bỏ
            </Button>
            <Button onClick={handleAdd} loading={saving} className="flex-1">
              Lưu lịch thuốc
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal quét ảnh đơn thuốc */}
      <Modal open={showScan} onClose={() => { setShowScan(false); setScanFile(null) }} title="Quét đơn thuốc bằng ảnh">
        <div className="space-y-4 pt-2">
          <p className="text-sm text-ink-soft leading-relaxed">
            Chụp ảnh rõ nét, đủ sáng toàn bộ đơn thuốc. AI sẽ tự nhận dạng tên thuốc, liều lượng và giờ uống — bạn có thể sửa lại trước khi lưu.
          </p>
          <div>
            <label className="block text-sm font-bold text-ink-soft mb-1.5">Ảnh đơn thuốc *</label>
            <input
              ref={scanFileRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={e => setScanFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-ink-soft file:mr-3 file:px-4 file:py-2 file:rounded-xl file:border-0 file:bg-primary-light file:text-primary file:font-bold file:cursor-pointer"
            />
            {scanFile && <p className="text-xs text-success mt-1 font-semibold">✓ {scanFile.name}</p>}
          </div>
          <p className="text-xs text-ink-faint">Ảnh chỉ dùng để nhận dạng thuốc, không lưu trên hồ sơ sức khỏe.</p>
          <div className="flex gap-3 pt-2">
            <Button variant="outline" onClick={() => { setShowScan(false); setScanFile(null) }} className="flex-1">Hủy</Button>
            <Button onClick={handleScan} loading={scanLoading} disabled={!scanFile} className="flex-1">
              {scanLoading ? 'Đang nhận dạng...' : 'Quét ngay'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal xem lại & chỉnh sửa kết quả quét */}
      <Modal
        open={!!scanResult}
        onClose={() => { setScanResult(null); setReviewMeds([]) }}
        title={`Xem lại đơn thuốc · ${reviewMeds.length} thuốc`}
      >
        <div className="space-y-4 pt-2 max-h-[60vh] overflow-y-auto pr-1">
          <p className="text-sm text-ink-soft">Kiểm tra và sửa lại nếu cần trước khi lưu lịch uống thuốc.</p>
          {reviewMeds.map((m, i) => (
            <div key={i} className="border border-border/60 rounded-2xl p-4 space-y-3 bg-warm-50/50">
              <div className="flex items-center justify-between gap-2">
                {m.confidence && (
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${
                    m.confidence === 'high' ? 'bg-success-light text-success' :
                    m.confidence === 'medium' ? 'bg-warning/10 text-warning' : 'bg-danger/10 text-danger'
                  }`}>
                    {m.confidence === 'high' ? 'Rõ' : m.confidence === 'medium' ? 'Khá rõ' : 'Mờ'}
                  </span>
                )}
                <button
                  onClick={() => setReviewMeds(prev => prev.filter((_, j) => j !== i))}
                  className="ml-auto text-xs text-danger font-semibold hover:underline"
                >
                  Xoá
                </button>
              </div>
              <Input
                label="Tên thuốc *"
                value={m.medication_name}
                onChange={e => setReviewMeds(prev => prev.map((x, j) => j === i ? { ...x, medication_name: e.target.value } : x))}
              />
              <Input
                label="Liều lượng"
                value={m.dosage ?? ''}
                onChange={e => setReviewMeds(prev => prev.map((x, j) => j === i ? { ...x, dosage: e.target.value || null } : x))}
              />
              <Input
                label="Giờ uống (phân cách bằng dấu phẩy)"
                value={m.reminder_times.join(', ')}
                onChange={e => setReviewMeds(prev => prev.map((x, j) => j === i ? { ...x, reminder_times: e.target.value.split(',').map(t => t.trim()).filter(Boolean) } : x))}
              />
              <div className="grid grid-cols-2 gap-3">
                <Input label="Ngày bắt đầu" type="date" value={m.start_date ?? ymd(new Date())}
                  onChange={e => setReviewMeds(prev => prev.map((x, j) => j === i ? { ...x, start_date: e.target.value } : x))} />
                <Input label="Ngày kết thúc" type="date" value={m.end_date ?? ''}
                  onChange={e => setReviewMeds(prev => prev.map((x, j) => j === i ? { ...x, end_date: e.target.value || null } : x))} />
              </div>
            </div>
          ))}
          {reviewMeds.length === 0 && (
            <p className="text-sm text-danger text-center py-4">Không còn thuốc nào. Hủy bỏ hoặc thêm thủ công.</p>
          )}
        </div>
        <div className="flex gap-3 pt-4 border-t border-border/50 mt-4">
          <Button variant="outline" onClick={() => { setScanResult(null); setReviewMeds([]) }} className="flex-1">Hủy</Button>
          <Button onClick={handleConfirmReview} loading={confirmingReview} disabled={reviewMeds.length === 0} className="flex-1">
            Lưu {reviewMeds.length} lịch thuốc
          </Button>
        </div>
      </Modal>

      <ConfirmModal
        open={pendingDeleteId !== null}
        title="Xoá thuốc"
        message="Xoá lịch thuốc này? Không thể hoàn tác."
        confirmLabel="Xoá thuốc"
        danger
        onConfirm={doDelete}
        onCancel={() => setPendingDeleteId(null)}
      />
    </div>
  )
}
