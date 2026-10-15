import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { Card } from '../../components/Card'
import { Button } from '../../components/Button'
import { Textarea, Select } from '../../components/Input'
import { GreetingDraftPanel } from '../../components/GreetingDraftPanel'
import { Avatar } from '../../components/Avatar'
import { PageHeader } from '../../components/PageHeader'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { familyService, FamilyMember } from '../../services/familyService'
import { greetingService, GreetingTemplate } from '../../services/greetingService'
import { memoryService } from '../../services/memoryService'
import { toast } from '../../store/useToastStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { GREETING_OCCASIONS, GREETING_STYLES, EVENT_TYPES } from '../../config/constants'

// event_type slug (từ CalendarPage URL) → occasion tiếng Việt (hiển thị trong chat + select)
const EVENT_TYPE_TO_OCCASION: Record<string, string> = Object.fromEntries(
  Object.entries(EVENT_TYPES).map(([k, v]) => [k, v.label])
)

export default function SendGreetingPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { currentFamily, members, setMembers } = useFamilyStore()
  const me = useAuthStore(s => s.user)

  // Pre-fill từ URL params khi navigate từ EventDetail hoặc MemoryDetail
  const prefillEventId = searchParams.get('event_id') ?? ''
  const prefillEventTitle = searchParams.get('event_title') ?? ''
  // occasion có thể là slug tiếng Anh (event_type từ CalendarPage) hoặc chuỗi tiếng Việt thật;
  // chuẩn hoá về tiếng Việt để phù hợp với GREETING_OCCASIONS trong select và hiển thị trong chat.
  const prefillOccasion = EVENT_TYPE_TO_OCCASION[searchParams.get('occasion') ?? ''] ?? (searchParams.get('occasion') ?? '')

  const [membersLoading, setMembersLoading] = useState(members.length === 0)
  const [selected, setSelected] = useState<string[]>([])
  const [content, setContent] = useState(searchParams.get('text') ?? '')
  const [occasion, setOccasion] = useState(prefillOccasion)
  const [templates, setTemplates] = useState<GreetingTemplate[]>([])
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [sentSuccess, setSentSuccess] = useState(false)
  const [creatingMemory, setCreatingMemory] = useState(false)

  // Tải danh sách thành viên (vào thẳng trang thì store thường rỗng vì members không được persist)
  useEffect(() => {
    if (!currentFamily) { setMembersLoading(false); return }
    if (members.length > 0) { setMembersLoading(false); return }
    familyService.getMembers(currentFamily.id)
      .then(r => setMembers(r.data.data.members))
      .catch(() => {})
      .finally(() => setMembersLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentFamily])

  // Bug thật: trước đây gọi getTemplates() KHÔNG tham số, chỉ 1 lần lúc mount — nút mẫu nhanh sau
  // đó lọc theo `style` trên TOÀN BỘ danh sách (mọi dịp lễ trộn lẫn), nên chọn "Trung Thu" rồi bấm
  // "Ấm áp" vẫn ra mẫu Sinh nhật (mẫu đầu tiên có style='warm' trong danh sách chưa lọc). Server đã
  // hỗ trợ sẵn query param `occasion` — chỉ cần gọi lại đúng tham số mỗi khi đổi dịp lễ.
  useEffect(() => {
    greetingService.getTemplates(occasion || undefined).then(r => setTemplates(r.data.data.templates)).catch(() => {})
  }, [occasion])

  // Người nhận khả dụng = mọi thành viên trừ chính mình
  const recipients = members.filter(m => m.user_id !== me?.id)
  const allSelected = recipients.length > 0 && selected.length === recipients.length

  // Đến từ trang Hồ sơ thành viên (nút "Gửi lời chúc" ở đó) — chọn sẵn đúng người này, con cháu chỉ
  // cần viết nội dung thay vì phải tick lại từ danh sách. Chỉ áp dụng lần đầu (selected rỗng) để
  // không ghi đè lựa chọn người dùng đã tự đổi.
  useEffect(() => {
    const to = searchParams.get('to')
    if (to && selected.length === 0 && recipients.some(m => m.user_id === to)) setSelected([to])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, members])

  const toggle = (uid: string) =>
    setSelected(prev => prev.includes(uid) ? prev.filter(x => x !== uid) : [...prev, uid])

  const toggleAll = () =>
    setSelected(allSelected ? [] : recipients.map(m => m.user_id))

  // Bug thật: trước đây dùng Promise.all — 1 trong N request thất bại (mạng chập chờn) làm reject
  // TOÀN BỘ, kể cả khi các request khác đã insert thành công ở server (mỗi request độc lập, không
  // transaction chung, không idempotency key — xem greeting.ts). UI chỉ hiện 1 lỗi chung, không biết
  // bao nhiêu người đã nhận. Người dùng bấm "Gửi lại" với nguyên `selected` cũ, gửi trùng lần nữa cho
  // cả những người đã nhận thành công lần đầu. Đổi sang Promise.allSettled, chỉ giữ lại trong
  // `selected` những người thật sự thất bại — nút gửi lại chỉ gửi cho đúng nhóm đó.
  const handleSubmit = async () => {
    const errs: Record<string, string> = {}
    if (selected.length === 0) errs.receiver = 'Chọn ít nhất 1 người nhận'
    if (!content.trim()) errs.content = 'Vui lòng nhập nội dung'
    setErrors(errs)
    if (Object.keys(errs).length > 0 || !currentFamily) return

    setLoading(true)
    const targets = Array.from(new Set(selected))
    const results = await Promise.allSettled(
      targets.map(rid =>
        greetingService.sendGreeting(currentFamily.id, { receiver_id: rid, content: content.trim(), occasion: occasion || undefined, event_id: prefillEventId || null }),
      ),
    )
    const failedIds = targets.filter((_, i) => results[i].status === 'rejected')
    setLoading(false)
    if (failedIds.length === 0) { setSentSuccess(true); return }
    setSelected(failedIds)
    const okCount = targets.length - failedIds.length
    setErrors({
      form: okCount > 0
        ? `Đã gửi thành công ${okCount}/${targets.length} người. Còn ${failedIds.length} người gửi thất bại — bấm "Gửi lời chúc" để thử lại (chỉ gửi cho những người này).`
        : 'Không thể gửi lời chúc. Vui lòng thử lại.',
    })
  }

  const occasionOptions = ['', ...GREETING_OCCASIONS].map(o => ({ value: o, label: o || '— Dịp lễ (tuỳ chọn) —' }))

  // P13: sau khi gửi thành công — hỏi có muốn lưu thành kỷ niệm không
  if (sentSuccess) {
    const d = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    const memTitle = occasion ? `Lời chúc ${occasion}` : 'Lời chúc gia đình'

    const quickSaveAsMemory = async () => {
      if (!currentFamily || creatingMemory) return
      setCreatingMemory(true)
      try {
        const res = await memoryService.createMemory(currentFamily.id, {
          title: memTitle,
          event_date: today,
          event_id: prefillEventId || undefined,
          visibility_scope: 'family',
        })
        navigate(`/memories/${res.data.data.memory.id}`, { state: { justCreated: true } })
      } catch (err) {
        toast.error(getFriendlyErrorMessage(err, 'Không thể tạo, vui lòng thử lại.'))
        setCreatingMemory(false)
      }
    }

    return (
      <div className="page-container max-w-xl animate-fade-in space-y-6">
        <PageHeader icon={<Icon name="mail-heart" size={22} />} title="Gửi lời chúc" subtitle="" backTo="/greetings" backLabel="Quay lại Lời chúc" />
        <div className="text-center space-y-6 py-8">
          <p className="text-5xl animate-bounce-subtle">💌</p>
          <div className="space-y-1">
            <p className="text-xl font-bold text-ink">Đã gửi thành công!</p>
            <p className="text-sm text-muted">Người thân sẽ nhận được lời chúc của bạn.</p>
          </div>
          <div className="flex flex-col gap-3 max-w-xs mx-auto">
            <Button loading={creatingMemory} onClick={quickSaveAsMemory}>
              <Icon name="camera" size={16} /> Lưu thành kỷ niệm
            </Button>
            <Button variant="outline" onClick={() => navigate('/greetings')}>
              Về trang Lời chúc
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="page-container max-w-xl animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name="mail-heart" size={22} />}
        title="Gửi lời chúc"
        subtitle="Gửi những thông điệp yêu thương, ấm áp tới người thân yêu"
        backTo="/greetings"
        backLabel="Quay lại Lời chúc"
      />

      {prefillEventId && (
        <div className="rounded-2xl bg-secondary-light border border-secondary/30 px-4 py-3 flex items-center gap-3">
          <Icon name="calendar" size={18} className="text-secondary flex-shrink-0" />
          <p className="text-sm font-semibold text-secondary-dark flex-1">
            Lời chúc cho sự kiện: <span className="font-bold">{prefillEventTitle || 'Sự kiện lịch'}</span>
          </p>
        </div>
      )}

      <Card padding="lg" className="bg-surface space-y-5">
        {/* Người nhận — chọn nhiều */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-sm font-bold text-ink-soft ml-0.5">
              Người nhận * {selected.length > 0 && <span className="text-primary">· đã chọn {selected.length}</span>}
            </label>
            {recipients.length > 0 && (
              <button
                type="button"
                onClick={toggleAll}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-[transform,background-color,color,border-color] active:scale-95 border ${
                  allSelected ? 'bg-primary text-white border-primary' : 'bg-primary-light text-primary border-primary/20 hover:bg-primary/10'
                }`}
              >
                {allSelected ? '✓ Cả gia đình' : '👨‍👩‍👧 Cả gia đình'}
              </button>
            )}
          </div>

          {membersLoading ? (
            <p className="text-sm font-medium text-muted py-3 text-center">Đang tải danh sách thành viên…</p>
          ) : recipients.length === 0 ? (
            <p className="text-sm font-medium text-muted bg-warm-50 rounded-2xl py-4 px-4 text-center border border-dashed border-border/60">
              Chưa có thành viên nào khác trong gia đình để gửi lời chúc.
            </p>
          ) : (
            <div className="grid gap-2 stagger-list">
              {recipients.map(m => {
                const on = selected.includes(m.user_id)
                return (
                  <button
                    key={m.user_id}
                    type="button"
                    onClick={() => toggle(m.user_id)}
                    className={`flex items-center gap-3 p-3 rounded-2xl border-2 transition-[transform,border-color,background-color] active:scale-[0.99] text-left ${
                      on ? 'border-primary bg-primary-light' : 'border-border/70 bg-surface hover:bg-warm-50'
                    }`}
                  >
                    <span className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 border-2 transition-[background-color,border-color,color] ${
                      on ? 'bg-primary border-primary text-white' : 'border-border bg-surface'
                    }`}>
                      {on && <span className="text-xs font-black">✓</span>}
                    </span>
                    <Avatar src={m.avatar_url} name={m.name} size="sm" ring />
                    <span className="flex-1 min-w-0 font-bold text-ink truncate">{m.name}</span>
                    <RoleBadge role={m.role} />
                  </button>
                )
              })}
            </div>
          )}
          {errors.receiver && <p className="text-xs font-medium text-danger ml-0.5">{errors.receiver}</p>}
        </div>

        <Select
          label="Dịp lễ (tùy chọn)"
          value={occasion}
          onChange={e => setOccasion(e.target.value)}
          options={occasionOptions}
        />

        {/* Templates */}
        {templates.length > 0 && (
          <div className="space-y-2.5">
            <label className="text-sm font-bold text-ink-soft block ml-0.5">💡 Chọn mẫu lời chúc nhanh</label>
            <div className="flex flex-wrap gap-2">
              {GREETING_STYLES.map(s => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    const t = templates.find(t => t.style === s.id)
                    if (t) setContent(t.content)
                  }}
                  className="px-3.5 py-2 rounded-xl border border-border/80 text-xs font-bold text-ink-soft bg-warm-50 hover:bg-primary-light hover:border-primary hover:text-primary transition-[transform,background-color,border-color,color] active:scale-95 cursor-pointer"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {currentFamily && (
          <GreetingDraftPanel
            familyId={currentFamily.id}
            receiverId={selected[0]}
            occasion={occasion || prefillEventTitle || undefined}
            eventId={prefillEventId || undefined}
            onPick={setContent}
          />
        )}

        <Textarea
          label="Nội dung lời chúc *"
          placeholder="Hãy viết những lời chúc đong đầy yêu thương..."
          value={content}
          onChange={e => setContent(e.target.value)}
          rows={5}
          error={errors.content}
        />

        {/* Tóm tắt người nhận */}
        {selected.length > 0 && (
          <div className="p-4 bg-gradient-to-r from-primary-light/50 to-primary-light/20 rounded-2xl border border-primary/10 space-y-2">
            <p className="text-sm font-medium text-ink-soft">
              Lời chúc sẽ được gửi tới <strong>{selected.length} người</strong>:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {recipients.filter(m => selected.includes(m.user_id)).map(m => (
                <span key={m.user_id} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface border border-primary/15 text-xs font-bold text-primary">
                  {m.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {errors.form && <p className="text-sm font-semibold text-danger">{errors.form}</p>}

        <div className="flex gap-4 pt-4">
          <Button type="button" variant="outline" onClick={() => navigate(-1)} className="flex-1">
            Hủy bỏ
          </Button>
          <Button type="button" loading={loading} className="flex-1" onClick={handleSubmit}>
            <Icon name="mail-heart" size={16} /> Gửi lời chúc{selected.length > 1 ? ` (${selected.length})` : ''}
          </Button>
        </div>
      </Card>
    </div>
  )
}

function RoleBadge({ role }: { role: FamilyMember['role'] }) {
  return role === 'elder' ? (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-light text-secondary-dark border border-secondary/20 text-[11px] font-bold flex-shrink-0">👵 Người thân</span>
  ) : (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary-light text-primary border border-primary/10 text-[11px] font-bold flex-shrink-0">🧑 Con cháu</span>
  )
}
