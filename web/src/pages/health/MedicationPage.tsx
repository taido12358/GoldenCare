import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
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
import { SubPageHeader } from '../../components/SubPageHeader'
import { Skeleton } from '../../components/Skeleton'
import { StateEmpty, StateError } from '../../components/StateBlocks'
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

  // Lỗi tải ≠ "chưa có thuốc": hiện trạng thái lỗi có nút Thử lại thay vì danh sách rỗng.
  const [medsError, setMedsError] = useState(false)
  const reloadMeds = useCallback(() => {
    if (!selectedUserId) { setLoading(false); return }
    setLoading(true)
    healthService.getMedications(selectedUserId)
      .then(r => { setMeds(r.data.data.medications); setMedsError(false) })
      .catch(() => { setMeds([]); setMedsError(true) })
      .finally(() => setLoading(false))
    loadToday()
  }, [selectedUserId, loadToday])

  useEffect(() => { reloadMeds() }, [reloadMeds])

  const isOwnSchedule = !!user && selectedUserId === user.id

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
          const { thumbnail } = await resizePhotoForUpload(photoFile)
          const presigned = await memoryService.getPresignedUrl({
            family_id: currentFamily.id, file_name: 'medication.jpg',
            file_size_bytes: thumbnail.blob.size, content_type: 'image/jpeg',
          })
          const { upload_url, public_url } = presigned.data.data
          await putToPresignedUrl(upload_url, thumbnail.blob)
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
      const { thumbnail } = await resizePhotoForUpload(scanFile)
      const presigned = await memoryService.getPresignedUrl({
        family_id: currentFamily.id, file_name: 'prescription.jpg',
        file_size_bytes: thumbnail.blob.size, content_type: 'image/jpeg',
      })
      const { upload_url, public_url } = presigned.data.data
      await putToPresignedUrl(upload_url, thumbnail.blob)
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

  // Ông bà dùng màn "Sức khoẻ của tôi" chữ lớn (ràng buộc ii) — trang quản lý này dành cho con cháu/phụ huynh.
  if (user?.role === 'elder') return <Navigate to="/health" replace />

  const card = 'bg-surface border border-border rounded-4xl p-5 md:p-6'
  const taken = todayLogs.filter(l => l.status === 'taken').length

  // Thiết kế `08 · Sức khoẻ` → "Quản lý thuốc": hai cột, [Danh sách thuốc] ↓ g12 r28; khối Quét đơn thuốc có điều kiện.
  return (
    <div className="max-w-[1176px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6">
      <SubPageHeader
        backTo="/health"
        backLabel="Quay lại Sức khoẻ"
        icon="pill"
        title="Quản lý uống thuốc"
        subtitle="Lên lịch nhắc uống thuốc và theo dõi việc uống thuốc của gia đình"
        actions={<Button size="sm" onClick={() => setShowAdd(true)} disabled={atMedLimit}><Icon name="plus" size={18} /> Thêm lịch thuốc</Button>}
      />

      {atMedLimit && (
        <div className="rounded-2.5xl bg-secondary-light px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
          <p className="flex-1 text-sm font-semibold text-secondary-dark flex items-start gap-2">
            <Icon name="lock" size={18} className="flex-shrink-0 mt-px" /> Gói Miễn phí có 1 lịch uống thuốc. Lịch đã có vẫn nhắc bình thường.
          </p>
          <button type="button" onClick={() => navigate('/subscription')} className="self-start sm:self-auto min-h-[40px] px-4 rounded-full bg-primary text-on-primary text-sm font-extrabold">Xem gói</button>
        </div>
      )}

      {/* Chọn người */}
      {members.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none" role="group" aria-label="Xem lịch thuốc của">
          {members.map((m, mi) => (
            <button
              key={m.user_id}
              type="button"
              onClick={() => setSelectedUserId(m.user_id)}
              aria-pressed={selectedUserId === m.user_id}
              className={`flex-shrink-0 min-h-[40px] px-4 rounded-full text-sm font-bold transition-all duration-200 animate-scale-in hover:-translate-y-0.5 ${
                selectedUserId === m.user_id ? 'bg-primary text-on-primary btn-3d [--lip:rgb(var(--color-primary-lip))]' : 'bg-surface border border-border text-ink-soft hover:bg-warm-50 hover:shadow-sm'
              }`}
              style={{ animationDelay: `${mi * 40}ms`, opacity: 0 }}
            >
              {m.user_id === user?.id ? 'Tôi' : m.name}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-5" aria-busy="true">
          <div className="space-y-3">{[0, 1, 2].map(i => <Skeleton key={i} className="h-28 w-full !rounded-4xl" />)}</div>
          <Skeleton className="h-64 w-full !rounded-4xl" />
        </div>
      ) : medsError ? (
        <StateError title="Chưa tải được lịch thuốc" onRetry={reloadMeds} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start">
          {/* Cột trái: Hôm nay + Danh sách thuốc */}
          <div className="space-y-5 min-w-0 animate-slide-up" style={{ animationDelay: '80ms', opacity: 0 }}>
            {todayLogs.length > 0 && (
              <section className={`${card} space-y-4`} aria-labelledby="med-today">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 id="med-today" className="font-display text-lg font-extrabold text-ink">Hôm nay</h2>
                    <p className="text-xs font-bold text-ink-soft mt-0.5">Đã uống {taken}/{todayLogs.length} liều</p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-extrabold ${taken >= todayLogs.length ? 'bg-sage-light text-sage-dark' : 'bg-secondary-light text-secondary-dark'}`}>
                    {taken >= todayLogs.length ? 'Đã uống đủ' : `Còn ${todayLogs.length - taken} liều`}
                  </span>
                </div>
                <ul className="space-y-2">
                  {todayLogs.map((l, i) => (
                    <li key={l.id} className="flex flex-wrap items-center gap-3 rounded-2.5xl bg-warm-50 px-4 py-3 animate-slide-up" style={{ animationDelay: `${i * 40}ms`, opacity: 0 }}>
                      <span className="font-display text-lg font-extrabold text-ink w-14 flex-shrink-0">{l.scheduled_time.slice(0, 5)}</span>
                      <span className="flex-1 min-w-[120px]">
                        <span className="block text-[15px] font-bold text-ink truncate">{l.medication_name}</span>
                        {l.dosage && <span className="block text-xs text-ink-soft">{l.dosage}</span>}
                      </span>
                      {isOwnSchedule ? (
                        <span className="flex gap-2 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => handleLog(l.id, 'skipped')}
                            disabled={busy === l.id}
                            aria-pressed={l.status === 'skipped'}
                            className={`min-h-[40px] px-3 rounded-full text-xs font-bold disabled:opacity-50 ${l.status === 'skipped' ? 'bg-ink-soft text-surface' : 'bg-surface border border-border text-ink-soft hover:bg-warm-100'}`}
                          >
                            Bỏ qua
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLog(l.id, 'taken')}
                            disabled={busy === l.id}
                            aria-pressed={l.status === 'taken'}
                            className={`min-h-[40px] px-3 rounded-full text-xs font-extrabold inline-flex items-center gap-1 disabled:opacity-50 ${l.status === 'taken' ? 'bg-sage text-white' : 'bg-sage-light text-sage-dark hover:brightness-95'}`}
                          >
                            <Icon name="check" size={14} weight="bold" /> Đã uống
                          </button>
                        </span>
                      ) : (
                        <span className={`px-3 py-1 rounded-full text-xs font-extrabold flex-shrink-0 ${l.status === 'taken' ? 'bg-sage-light text-sage-dark' : l.status === 'skipped' ? 'bg-warm-100 text-ink-soft' : l.status === 'missed' ? 'bg-danger-light text-danger' : 'bg-secondary-light text-secondary-dark'}`}>
                          {l.status === 'taken' ? 'Đã uống' : l.status === 'skipped' ? 'Đã bỏ qua' : l.status === 'missed' ? 'Đã lỡ' : 'Chưa uống'}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="space-y-3" aria-labelledby="med-list">
              <h2 id="med-list" className="font-display text-lg font-extrabold text-ink">Danh sách thuốc{meds.length > 0 && <span className="text-ink-soft font-bold"> · {meds.length}</span>}</h2>
              {meds.length === 0 ? (
                <StateEmpty
                  icon="pill"
                  title="Chưa có lịch uống thuốc nào"
                  message="Thêm lịch để ứng dụng nhắc uống thuốc đúng giờ."
                  actionLabel="Thêm lịch thuốc đầu tiên"
                  onAction={atMedLimit ? undefined : () => setShowAdd(true)}
                />
              ) : (
                <ul className="space-y-3">
                  {meds.map((m, i) => {
                    const dosesPerDay = m.reminder_times.length || 1
                    const daysLeft = m.quantity_remaining !== null ? Math.floor(m.quantity_remaining / dosesPerDay) : null
                    const isLow = daysLeft !== null && daysLeft <= 3
                    return (
                      <li key={m.id} className="animate-slide-up" style={{ animationDelay: `${i * 50}ms`, opacity: 0 }}><div className={`${card} flex items-start gap-4 ${!m.is_active ? 'opacity-70' : ''}`}>
                        {m.photo_url ? (
                          <img src={m.photo_url} alt={`Ảnh thuốc ${m.medication_name}`} className="w-12 h-12 rounded-2xl object-cover flex-shrink-0 border border-border" loading="lazy" />
                        ) : (
                          <span className="w-12 h-12 rounded-2xl bg-sage-light text-sage-dark flex items-center justify-center flex-shrink-0"><Icon name="pill" size={24} /></span>
                        )}
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-start justify-between gap-3">
                            <h3 className="font-display font-extrabold text-ink text-base md:text-lg leading-snug">{m.medication_name}</h3>
                            {isOwnSchedule ? (
                              <div className="flex items-center gap-2 flex-shrink-0">
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={m.is_active}
                                  aria-label={m.is_active ? 'Tắt nhắc thuốc' : 'Bật nhắc thuốc'}
                                  onClick={() => handleToggle(m)}
                                  disabled={busy === m.id}
                                  className={`w-11 h-6 rounded-full transition-colors relative disabled:opacity-50 ${m.is_active ? 'bg-sage' : 'bg-warm-200'}`}
                                >
                                  <span className={`w-4 h-4 rounded-full bg-white shadow absolute top-1 left-1 transition-transform ${m.is_active ? 'translate-x-5' : ''}`} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(m.id)}
                                  disabled={busy === m.id}
                                  aria-label={`Xoá ${m.medication_name}`}
                                  className="w-9 h-9 rounded-xl hover:bg-danger-light text-ink-soft hover:text-danger flex items-center justify-center disabled:opacity-50"
                                >
                                  <Icon name="trash" size={18} />
                                </button>
                              </div>
                            ) : (
                              <span className={`px-2.5 py-1 rounded-full text-xs font-bold flex-shrink-0 ${m.is_active ? 'bg-sage-light text-sage-dark' : 'bg-warm-100 text-ink-soft'}`}>
                                {m.is_active ? 'Đang dùng' : 'Đã tắt'}
                              </span>
                            )}
                          </div>
                          {m.dosage && <p className="text-sm font-semibold text-ink-soft">Liều lượng: {m.dosage}</p>}
                          {m.quantity_remaining !== null && daysLeft !== null && (
                            <p className={`text-sm font-bold flex items-center gap-1.5 ${isLow ? 'text-danger' : 'text-ink-soft'}`}>
                              {isLow && <Icon name="warning" size={16} className="flex-shrink-0" />}
                              Còn {m.quantity_remaining}{m.quantity_total ? ` / ${m.quantity_total}` : ''} liều · {m.quantity_remaining === 0 ? 'đã hết thuốc' : daysLeft > 0 ? `khoảng ${daysLeft} ngày` : 'sắp hết'}
                              {isLow && m.quantity_remaining > 0 ? ' — nhớ mua thêm' : ''}
                            </p>
                          )}
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {m.reminder_times.map(t => (
                              <span key={t} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-info-light text-info text-xs font-bold">
                                <Icon name="clock" size={14} /> {t}
                              </span>
                            ))}
                          </div>
                          {m.notes && (
                            <p className="text-xs text-ink-soft bg-warm-50 p-2.5 rounded-xl mt-2 leading-relaxed flex items-start gap-1.5">
                              <Icon name="note" size={14} className="flex-shrink-0 mt-0.5" /> {m.notes}
                            </p>
                          )}
                        </div>
                      </div></li>
                    )
                  })}
                </ul>
              )}
            </section>
          </div>

          {/* Cột phải: Tuân thủ + Quét đơn thuốc */}
          <div className="space-y-5 min-w-0 animate-slide-up" style={{ animationDelay: '130ms', opacity: 0 }}>
            <section className={card} aria-labelledby="med-adh">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h2 id="med-adh" className="font-display text-lg font-extrabold text-ink">Tuân thủ uống thuốc</h2>
                <div className="flex gap-1" role="group" aria-label="Khoảng thời gian">
                  {([7, 30] as const).map(d => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setAdherenceDays(d)}
                      aria-pressed={adherenceDays === d}
                      className={`min-h-[32px] px-2.5 rounded-xl text-xs font-extrabold transition-colors ${adherenceDays === d ? 'bg-primary text-on-primary' : 'bg-warm-50 text-ink-soft hover:bg-warm-100'}`}
                    >
                      {d} ngày
                    </button>
                  ))}
                </div>
              </div>
              {adherence && adherence.daily.some(d => d.total > 0) ? (
                <>
                  {adherence.overall_percent !== null && (
                    <p className="font-display text-[32px] font-extrabold text-ink leading-none mb-3 animate-number-pop" style={{ animationDelay: '100ms' }}>
                      {adherence.overall_percent}<span className="text-lg font-bold text-ink-soft">%</span>
                    </p>
                  )}
                  <div className="flex items-end gap-0.5 h-14" role="img" aria-label={`Biểu đồ tuân thủ uống thuốc ${adherence.days} ngày`}>
                    {adherence.daily.map(d => (
                      <div key={d.date} className="flex-1 flex flex-col justify-end h-full" title={`${d.date.slice(8, 10)}/${d.date.slice(5, 7)}: ${d.percent === null ? 'không có lịch' : `${d.percent}% (${d.taken}/${d.total} liều)`}`}>
                        {d.percent === null ? <div className="h-1 bg-warm-200 rounded-full" /> : <div className="bg-sage rounded-t" style={{ height: `${Math.max(7, d.percent)}%` }} />}
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between mt-1.5 text-[11px] font-semibold text-ink-soft">
                    <span>{adherence.from.slice(8, 10)}/{adherence.from.slice(5, 7)}</span>
                    <span>{adherence.to.slice(8, 10)}/{adherence.to.slice(5, 7)}</span>
                  </div>
                  {(() => {
                    const missedTotal = adherence.daily.reduce((s, d) => s + d.missed, 0)
                    return missedTotal > 0 ? (
                      <p className="text-xs font-bold text-danger mt-2.5 flex items-center gap-1"><Icon name="warning" size={14} /> {missedTotal} liều đã lỡ trong {adherence.days} ngày qua</p>
                    ) : null
                  })()}
                </>
              ) : (
                <p className="rounded-2.5xl bg-warm-50 px-4 py-4 text-sm text-ink-soft">Chưa có liều nào trong {adherenceDays} ngày qua để tính.</p>
              )}
            </section>

            {/* Chỉ render khi ai.prescription_scan === true (production đang tắt). Kết quả quét luôn là bản nháp. */}
            {scanAvailable && (
              <section className="rounded-2.5xl bg-secondary-light px-5 py-5 space-y-2" aria-labelledby="med-scan">
                <h2 id="med-scan" className="font-sans text-base font-extrabold text-secondary-dark flex items-center gap-2"><Icon name="scan" size={22} /> Quét đơn thuốc</h2>
                <p className="text-sm text-ink-soft">Chụp đơn thuốc để điền nhanh. Kết quả luôn là <b>bản nháp</b> — bạn xem lại từng dòng rồi mới lưu.</p>
                <Button size="sm" variant="outline" onClick={() => setShowScan(true)}><Icon name="camera" size={18} /> Chụp đơn thuốc</Button>
              </section>
            )}
          </div>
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
            {scanFile && <p className="text-xs text-sage-dark mt-1 font-semibold inline-flex items-center gap-1"><Icon name="check" size={14} /> {scanFile.name}</p>}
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
