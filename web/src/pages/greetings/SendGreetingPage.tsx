import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Skeleton } from '../../components/Skeleton'
import { Icon } from '../../components/Icon'
import { Button } from '../../components/Button'
import { Textarea, Select } from '../../components/Input'
import { GreetingDraftPanel } from '../../components/GreetingDraftPanel'
import { Avatar } from '../../components/Avatar'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { familyService, FamilyMember } from '../../services/familyService'
import { greetingService, GreetingTemplate } from '../../services/greetingService'
import { memoryService } from '../../services/memoryService'
import { toast } from '../../store/useToastStore'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { GREETING_OCCASIONS, GREETING_STYLES, EVENT_TYPES, LIMITS } from '../../config/constants'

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

  const occasionOptions = ['', ...GREETING_OCCASIONS].map(o => ({ value: o, label: o || 'Không chọn dịp' }))
  const tooLong = content.trim().length > LIMITS.greetingMaxChars
  const card = 'bg-surface border border-border rounded-4xl p-5 md:p-6 space-y-3'
  const backLink = (
    <Link to="/greetings" className="inline-flex items-center gap-1.5 text-[13px] font-extrabold text-primary-dark hover:underline">
      <Icon name="arrow-left" size={18} /> Quay lại Lời chúc
    </Link>
  )

  // Sau khi gửi thành công — hỏi có muốn lưu thành kỷ niệm không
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
      <div className="max-w-[720px] mx-auto px-4 md:px-6 py-6 md:py-7 space-y-6">
        {backLink}
        <section className="bg-surface border border-border rounded-4xl p-6 md:p-10 text-center space-y-4">
          <span className="mx-auto inline-flex h-14 w-20 items-center justify-center rounded-full bg-sage-light text-sage-dark"><Icon name="check-circle" size={32} /></span>
          <h1 className="font-display text-[26px] font-extrabold text-ink">Đã gửi lời chúc</h1>
          <p className="text-base text-ink-soft">Người thân sẽ thấy lời chúc của bạn ngay khi mở ứng dụng.</p>
          <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
            <Button variant="outline" onClick={() => navigate('/greetings')}>Về trang Lời chúc</Button>
            <Button loading={creatingMemory} onClick={quickSaveAsMemory}><Icon name="camera" size={18} /> Lưu thành kỷ niệm</Button>
          </div>
        </section>
      </div>
    )
  }

  // Thiết kế `07 · Lời chúc & Chat` → "Gửi lời chúc".
  return (
    <div className="max-w-[1176px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6">
      <div className="space-y-3">
        {backLink}
        <div className="flex items-center gap-3 animate-slide-down">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-light text-primary-dark"><Icon name="mail-heart" size={24} /></span>
          <div>
            <h1 className="font-display text-[26px] md:text-[30px] font-extrabold text-ink leading-tight">Gửi lời chúc</h1>
            <p className="text-sm text-ink-soft">Gửi những lời yêu thương, ấm áp tới người thân.</p>
          </div>
        </div>
      </div>

      {prefillEventId && (
        <p className="rounded-2xl bg-secondary-light px-4 py-3 flex items-center gap-3 text-sm font-semibold text-secondary-dark">
          <Icon name="calendar" size={20} className="flex-shrink-0" /> Lời chúc cho sự kiện: <span className="font-bold">{prefillEventTitle || 'Sự kiện lịch'}</span>
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-6 items-start">
        {/* Người nhận */}
        <section className={`${card} animate-slide-up`} style={{ animationDelay: '80ms', opacity: 0 }} aria-labelledby="sg-recipients">
          <div className="flex items-center justify-between gap-3">
            <h2 id="sg-recipients" className="font-display text-lg font-extrabold text-ink">
              Người nhận {selected.length > 0 && <span className="text-primary-dark font-bold">· {selected.length}</span>}
            </h2>
            {recipients.length > 0 && (
              <button
                type="button"
                onClick={toggleAll}
                aria-pressed={allSelected}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all duration-200 ${allSelected ? 'bg-primary text-on-primary btn-3d [--lip:rgb(var(--color-primary-lip))]' : 'bg-primary-light text-primary-dark hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm'}`}
              >
                <Icon name="users" size={16} /> Cả gia đình
              </button>
            )}
          </div>
          {membersLoading ? (
            <div className="space-y-2" aria-busy="true">{[0, 1, 2].map(i => <Skeleton key={i} className="h-14 w-full !rounded-2xl" />)}</div>
          ) : recipients.length === 0 ? (
            <p className="rounded-2xl bg-warm-50 px-4 py-4 text-sm text-ink-soft">Chưa có thành viên nào khác trong gia đình để gửi lời chúc.</p>
          ) : (
            <ul className="space-y-2" role="group" aria-label="Chọn người nhận">
              {recipients.map((m, i) => {
                const on = selected.includes(m.user_id)
                return (
                  <li key={m.user_id} className="animate-slide-up" style={{ animationDelay: `${i * 35}ms`, opacity: 0 }}>
                    <button
                      type="button"
                      onClick={() => toggle(m.user_id)}
                      aria-pressed={on}
                      className={`w-full flex items-center gap-3 p-3 rounded-2xl border-2 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm ${on ? 'border-primary bg-primary-light' : 'border-border hover:bg-warm-50'}`}
                    >
                      <span className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 border-2 ${on ? 'bg-primary border-primary text-on-primary' : 'border-border bg-surface'}`}>
                        {on && <Icon name="check" size={16} weight="bold" />}
                      </span>
                      <Avatar src={m.avatar_url} name={m.name} size="sm" />
                      <span className="flex-1 min-w-0 font-bold text-ink truncate">{m.name}</span>
                      <RoleBadge role={m.role} />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          {errors.receiver && <p role="alert" className="text-sm font-semibold text-danger">{errors.receiver}</p>}
        </section>

        <div className="space-y-6 min-w-0 animate-slide-up" style={{ animationDelay: '130ms', opacity: 0 }}>
          {/* Mẫu lời chúc */}
          <section className={card} aria-labelledby="sg-templates">
            <h2 id="sg-templates" className="font-display text-lg font-extrabold text-ink">Mẫu lời chúc</h2>
            <Select aria-label="Dịp lễ" value={occasion} onChange={e => setOccasion(e.target.value)} options={occasionOptions} />
            {templates.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {GREETING_STYLES.map((s, si) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => { const t = templates.find(t => t.style === s.id); if (t) setContent(t.content) }}
                    className="px-3.5 py-2 rounded-full bg-warm-50 text-xs font-bold text-ink-soft hover:bg-primary-light hover:text-primary-dark hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 animate-scale-in"
                    style={{ animationDelay: `${si * 40}ms`, opacity: 0 }}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Khối AI — chỉ hiện khi ai.greeting_draft === true (production đang tắt) */}
          {currentFamily && (
            <GreetingDraftPanel
              familyId={currentFamily.id}
              receiverId={selected[0]}
              occasion={occasion || prefillEventTitle || undefined}
              eventId={prefillEventId || undefined}
              onPick={setContent}
            />
          )}

          {/* Nội dung */}
          <section className={card} aria-labelledby="sg-content">
            <h2 id="sg-content" className="font-display text-lg font-extrabold text-ink">Nội dung lời chúc</h2>
            <Textarea
              aria-label="Nội dung lời chúc"
              placeholder="Viết những lời chúc đong đầy yêu thương…"
              value={content}
              onChange={e => setContent(e.target.value)}
              rows={6}
              error={errors.content}
              className="!bg-bg"
            />
            <p className={`text-right text-xs font-semibold ${tooLong ? 'text-danger' : 'text-ink-soft'}`}>
              {content.trim().length}/{LIMITS.greetingMaxChars} ký tự
            </p>
          </section>

          {errors.form && <p role="alert" className="text-sm font-semibold text-danger">{errors.form}</p>}

          <div className="flex gap-3">
            <Button type="button" variant="outline" onClick={() => navigate(-1)} className="flex-1">Huỷ</Button>
            <Button type="button" loading={loading} disabled={tooLong} className="flex-[2]" onClick={handleSubmit}>
              <Icon name="mail-heart" size={18} /> {selected.length > 0 ? `Gửi lời chúc cho ${selected.length} người` : 'Gửi lời chúc'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

function RoleBadge({ role }: { role: FamilyMember['role'] }) {
  return role === 'elder' ? (
    <span className="px-2.5 py-0.5 rounded-full bg-secondary-light text-secondary-dark text-[11px] font-bold flex-shrink-0">Ông bà</span>
  ) : (
    <span className="px-2.5 py-0.5 rounded-full bg-primary-light text-primary-dark text-[11px] font-bold flex-shrink-0">Con cháu</span>
  )
}
