import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { familyService } from '../../services/familyService'
import { healthService } from '../../services/healthService'
import { calendarService } from '../../services/calendarService'
import { memoryService } from '../../services/memoryService'
import { getPushState, enablePush } from '../../utils/webPushClient'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { Icon, type IconName } from '../../components/Icon'
import { PageLoader } from '../../components/Spinner'
import { Input } from '../../components/Input'
import { toast } from '../../store/useToastStore'

const STORAGE_KEY = 'gs_skipped_v2'
function getSkipped(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as string[]) } catch { return new Set() }
}
function addSkipped(id: string): void {
  const s = getSkipped(); s.add(id)
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...s])) } catch { /* */ }
}

interface StepState {
  id: string
  done: boolean
  skipped: boolean
  loading: boolean
}

type StepId = 'invite' | 'elder' | 'medication' | 'event' | 'memory' | 'push'

/**
 * Wizard 6 bước "Bắt đầu với Golden Memories" — mỗi bước gọi API thật, hiển thị
 * trạng thái thật, có CTA thực sự. Thay thế/bổ sung GettingStartedChecklist cho người
 * mới muốn được hướng dẫn từng bước.
 */
export default function GettingStartedPage() {
  const navigate = useNavigate()
  const { currentFamily, members, setMembers } = useFamilyStore()
  const { user } = useAuthStore()
  const [loading, setLoading] = useState(true)
  const [steps, setSteps] = useState<Record<StepId, StepState>>({
    invite:   { id: 'invite',   done: false, skipped: false, loading: false },
    elder:    { id: 'elder',    done: false, skipped: false, loading: false },
    medication:{ id: 'medication', done: false, skipped: false, loading: false },
    event:    { id: 'event',    done: false, skipped: false, loading: false },
    memory:   { id: 'memory',   done: false, skipped: false, loading: false },
    push:     { id: 'push',     done: false, skipped: false, loading: false },
  })
  // Inline add-elder form state
  const [elderName, setElderName] = useState('')
  const [elderPhone, setElderPhone] = useState('')
  const [addingElder, setAddingElder] = useState(false)
  const [showElderForm, setShowElderForm] = useState(false)
  // Inline add-event mini form
  const [eventTitle, setEventTitle] = useState('')
  const [eventDate, setEventDate] = useState('')
  const [addingEvent, setAddingEvent] = useState(false)
  const [showEventForm, setShowEventForm] = useState(false)
  const [creatingMemory, setCreatingMemory] = useState(false)
  const skipSet = useRef(getSkipped())

  const setStepDone = (id: StepId) =>
    setSteps(prev => ({ ...prev, [id]: { ...prev[id], done: true } }))
  const setStepSkipped = (id: StepId) => {
    addSkipped(id)
    setSteps(prev => ({ ...prev, [id]: { ...prev[id], skipped: true } }))
  }

  const load = useCallback(async () => {
    if (!currentFamily || !user) { setLoading(false); return }
    const skipped = skipSet.current
    const fid = currentFamily.id
    const uid = user.id

    const [
      membersRes,
      eventsRes,
      memoriesRes,
      pushState,
    ] = await Promise.allSettled([
      familyService.getMembers(fid),
      calendarService.getUpcomingEvents(fid, 365),
      memoryService.getMemories(fid, 1, 1),
      getPushState(),
    ])

    const memberList = membersRes.status === 'fulfilled' ? membersRes.value.data.data.members : []
    if (memberList.length > 0) setMembers(memberList)
    const elderMember = memberList.find(m => m.role === 'elder') ?? null

    // invite: đã có thành viên khác ngoài mình?
    const hasOther = memberList.some(m => m.user_id !== uid)
    // elder: có thành viên vai ông bà?
    const hasElder = !!elderMember
    // medication: ông bà có lịch thuốc?
    let hasMed = false
    if (elderMember) {
      const medRes = await healthService.getMedications(elderMember.user_id).catch(() => null)
      hasMed = (medRes?.data?.data?.medications?.length ?? 0) > 0
    }
    // event: có sự kiện nào?
    const hasEvent = eventsRes.status === 'fulfilled' && eventsRes.value.data.data.events.length > 0
    // memory: có kỷ niệm nào?
    const hasMemory = memoriesRes.status === 'fulfilled' && memoriesRes.value.data.data.memories.length > 0
    // push: đã bật?
    const pushOn = pushState.status === 'fulfilled' && pushState.value === 'on'

    setSteps({
      invite:    { id: 'invite',    done: hasOther,   skipped: skipped.has('invite'),    loading: false },
      elder:     { id: 'elder',     done: hasElder,   skipped: skipped.has('elder'),     loading: false },
      medication:{ id: 'medication',done: hasMed,     skipped: skipped.has('medication'),loading: false },
      event:     { id: 'event',     done: hasEvent,   skipped: skipped.has('event'),     loading: false },
      memory:    { id: 'memory',    done: hasMemory,  skipped: skipped.has('memory'),    loading: false },
      push:      { id: 'push',      done: pushOn,     skipped: skipped.has('push'),      loading: false },
    })
    setLoading(false)
  }, [currentFamily, user, setMembers])

  useEffect(() => { void load() }, [load])

  const handleAddElder = async () => {
    if (!currentFamily || !elderName.trim() || addingElder) return
    setAddingElder(true)
    try {
      await familyService.createElder(currentFamily.id, {
        name: elderName.trim(),
        ...(elderPhone.trim() ? { contact_phone: elderPhone.trim() } : {}),
      })
      setStepDone('elder')
      setShowElderForm(false)
      toast.success(`Đã tạo tài khoản cho ${elderName.trim()}!`)
    } catch {
      toast.error('Không tạo được tài khoản người thân. Vui lòng thử lại.')
    } finally {
      setAddingElder(false)
    }
  }

  const handleAddEvent = async () => {
    if (!currentFamily || !eventTitle.trim() || !eventDate || addingEvent) return
    setAddingEvent(true)
    try {
      await calendarService.createEvent(currentFamily.id, {
        title: eventTitle.trim(),
        event_type: 'birthday',
        solar_date: eventDate,
        recurrence: 'yearly',
      })
      setStepDone('event')
      setShowEventForm(false)
      toast.success('Đã thêm sự kiện!')
    } catch {
      toast.error('Không thêm được sự kiện. Vui lòng thử lại.')
    } finally {
      setAddingEvent(false)
    }
  }

  const quickAddMemory = async () => {
    if (!currentFamily || creatingMemory) return
    setCreatingMemory(true)
    try {
      const d = new Date()
      const pad = (n: number) => String(n).padStart(2, '0')
      const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
      const res = await memoryService.createMemory(currentFamily.id, {
        title: `Ảnh ngày ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`,
        event_date: date,
        visibility_scope: 'family',
      })
      navigate(`/memories/${res.data.data.memory.id}`, { state: { justCreated: true } })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể tạo, vui lòng thử lại.')
      setCreatingMemory(false)
    }
  }

  const handleEnablePush = async () => {
    try {
      const result = await enablePush()
      if (result === 'on') {
        setStepDone('push')
        toast.success('Đã bật thông báo!')
      } else if (result === 'denied') {
        toast.error('Trình duyệt đã chặn thông báo. Vào cài đặt trình duyệt để cho phép lại.')
      } else if (result === 'server-off') {
        setStepSkipped('push')
        toast.error('Server chưa bật thông báo đẩy.')
      }
    } catch {
      toast.error('Không bật được thông báo.')
    }
  }

  if (loading) return <PageLoader />

  const stepList: StepId[] = ['invite', 'elder', 'medication', 'event', 'memory', 'push']
  const doneCount = stepList.filter(id => steps[id].done || steps[id].skipped).length
  const allDone = doneCount === stepList.length

  const STEP_META: Record<StepId, { icon: IconName; title: string; desc: string; cta: string; ctaAction?: () => void; ctaNav?: string; skippable: boolean }> = {
    invite: {
      icon: 'user-plus',
      title: 'Mời thành viên gia đình',
      desc: 'Chia sẻ mã mời để cả nhà cùng kết nối và chia sẻ kỷ niệm.',
      cta: 'Mời ngay',
      ctaNav: '/family-group',
      skippable: true,
    },
    elder: {
      icon: 'user-circle',
      title: 'Thêm tài khoản người thân',
      desc: 'Tạo sẵn tài khoản — người thân chỉ cần quét mã QR, không cần email hay mật khẩu.',
      cta: 'Tạo tài khoản',
      ctaAction: () => setShowElderForm(true),
      skippable: true,
    },
    medication: {
      icon: 'bandaids',
      title: 'Thiết lập lịch nhắc thuốc',
      desc: 'Nhắc giờ uống thuốc đúng giờ — nhật ký tuân thủ tự động cho bác sĩ.',
      cta: 'Thêm thuốc',
      ctaNav: '/health/medications',
      skippable: true,
    },
    event: {
      icon: 'calendar-heart',
      title: 'Thêm ngày giỗ hoặc sinh nhật',
      desc: 'Nhắc trước 3 ngày theo cả lịch Âm và lịch Dương — không bao giờ quên.',
      cta: 'Thêm ngay',
      ctaAction: () => setShowEventForm(true),
      skippable: true,
    },
    memory: {
      icon: 'images',
      title: 'Đăng kỷ niệm đầu tiên',
      desc: 'Một bức ảnh gia đình, một câu chuyện, một khoảnh khắc đáng giữ lại mãi.',
      cta: 'Thêm ảnh',
      ctaAction: quickAddMemory,
      skippable: true,
    },
    push: {
      icon: 'bell',
      title: 'Bật thông báo',
      desc: 'Nhận thông báo khi người thân uống thuốc, bỏ lỡ liều, hoặc lâu chưa mở app.',
      cta: 'Bật thông báo',
      ctaAction: handleEnablePush,
      skippable: true,
    },
  }

  return (
    <div className="page-container max-w-2xl space-y-8 animate-fade-in">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-2xl font-extrabold text-ink">Bắt đầu với Golden Memories</h1>
        <p className="text-base font-medium text-ink-soft">
          {allDone
            ? '🎉 Tất cả đã sẵn sàng! Gia đình bạn đã kết nối đầy đủ.'
            : `Hoàn thành ${doneCount}/${stepList.length} bước để trải nghiệm đầy đủ.`}
        </p>
        {/* Progress */}
        <div className="h-2 bg-border/40 rounded-full overflow-hidden">
          <div
            className="h-full bg-primary rounded-full transition-all duration-500"
            style={{ width: `${(doneCount / stepList.length) * 100}%` }}
          />
        </div>
      </div>

      {allDone && (
        <Card padding="lg" className="bg-success-light border-success/30 space-y-3 text-center">
          <p className="text-lg font-extrabold text-success">Hoàn thành thiết lập!</p>
          <p className="text-sm font-medium text-ink-soft">Golden Memories đã sẵn sàng giúp gia đình bạn kết nối mỗi ngày.</p>
          <Button onClick={() => navigate('/home')} className="w-full">Về trang chủ</Button>
        </Card>
      )}

      {stepList.map(id => {
        const step = steps[id]
        const meta = STEP_META[id]
        const isDone = step.done
        const isSkipped = step.skipped

        return (
          <Card key={id} padding="lg" className={`space-y-4 transition-colors ${isDone ? 'opacity-60' : ''}`}>
            <div className="flex items-start gap-4">
              <span className={`w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 ${isDone ? 'bg-success-light text-success' : 'bg-primary-light text-primary'}`}>
                <Icon name={isDone ? 'check' : meta.icon} size={22} weight={isDone ? 'bold' : 'regular'} />
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className={`text-base font-bold ${isDone ? 'text-ink-soft line-through' : 'text-ink'}`}>{meta.title}</h3>
                  {isSkipped && !isDone && <span className="text-xs font-semibold text-muted bg-warm-100 px-2 py-0.5 rounded-full">Bỏ qua</span>}
                </div>
                {!isDone && <p className="text-sm font-medium text-ink-soft mt-0.5 leading-relaxed">{meta.desc}</p>}
              </div>
            </div>

            {/* Inline elder form */}
            {id === 'elder' && showElderForm && !isDone && (
              <div className="space-y-3 pt-2 border-t border-border">
                <Input label="Tên người thân" placeholder="Ví dụ: Bà Lan" value={elderName} onChange={e => setElderName(e.target.value)} maxLength={100} autoFocus />
                <Input label="Số điện thoại (không bắt buộc)" placeholder="0901 234 567" inputMode="tel" value={elderPhone} onChange={e => setElderPhone(e.target.value)} />
                <div className="flex gap-2">
                  <Button onClick={handleAddElder} loading={addingElder} disabled={!elderName.trim()} className="flex-1">Tạo tài khoản</Button>
                  <Button variant="outline" onClick={() => setShowElderForm(false)} className="flex-1">Huỷ</Button>
                </div>
              </div>
            )}

            {/* Inline event form */}
            {id === 'event' && showEventForm && !isDone && (
              <div className="space-y-3 pt-2 border-t border-border">
                <Input label="Tên sự kiện" placeholder="Sinh nhật Bà Lan, Ngày giỗ ông..." value={eventTitle} onChange={e => setEventTitle(e.target.value)} maxLength={100} autoFocus />
                <Input label="Ngày (theo Dương lịch)" type="date" value={eventDate} onChange={e => setEventDate(e.target.value)} />
                <div className="flex gap-2">
                  <Button onClick={handleAddEvent} loading={addingEvent} disabled={!eventTitle.trim() || !eventDate} className="flex-1">Thêm sự kiện</Button>
                  <Button variant="outline" onClick={() => setShowEventForm(false)} className="flex-1">Huỷ</Button>
                </div>
              </div>
            )}

            {!isDone && (
              <div className="flex items-center gap-3">
                {!showElderForm && !showEventForm && (
                  <Button
                    onClick={() => {
                      if (meta.ctaAction) { meta.ctaAction() }
                      else if (meta.ctaNav) { navigate(meta.ctaNav) }
                    }}
                    className="flex-1"
                  >
                    <Icon name={meta.icon} size={16} /> {meta.cta}
                  </Button>
                )}
                {meta.skippable && !isSkipped && !showElderForm && !showEventForm && (
                  <button type="button" onClick={() => setStepSkipped(id)} className="text-sm font-semibold text-muted hover:text-ink-soft transition-colors">
                    Bỏ qua
                  </button>
                )}
              </div>
            )}
          </Card>
        )
      })}

      <Button variant="outline" onClick={() => navigate('/home')} className="w-full">
        Về trang chủ
      </Button>
    </div>
  )
}
