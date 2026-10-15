import { useCallback, useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useGreetingUnreadStore } from '../../store/useGreetingUnreadStore'
import { Card } from '../../components/Card'
import { Badge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { LazyImage } from '../../components/LazyImage'
import { PageLoader } from '../../components/Spinner'
import { VoiceReminderCard } from '../../components/VoiceReminderCard'
import { OnThisDayCard } from '../../components/OnThisDayCard'
import { OnboardingTour, hasSeenOnboardingTour } from '../../components/OnboardingTour'
import { GettingStartedChecklist, hasGettingStartedDismissed } from '../../components/GettingStartedChecklist'
import { Icon, IconName } from '../../components/Icon'
import { Avatar } from '../../components/Avatar'
import { AvatarUploader } from '../../components/AvatarUploader'
import { HeaderBanner } from '../../components/HeaderBanner'
import { TopBar } from '../../components/TopBar'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { calendarService, CalendarEvent } from '../../services/calendarService'
import { subscriptionService, Subscription } from '../../services/subscriptionService'
import { familyService, FamilyDashboard } from '../../services/familyService'
import { memoryService, Memory } from '../../services/memoryService'
import { familyGroupService } from '../../services/familyGroupService'
import { healthService, HealthRecord } from '../../services/healthService'
import { useHomeTasks } from '../../hooks/useHomeTasks'
import { TodayTasks } from '../../components/TodayTasks'
import { greetingService, Greeting } from '../../services/greetingService'
import { useCachedState } from '../../hooks/useCachedState'
import { cacheGet, cacheSet } from '../../utils/pageCache'
import { EVENT_TYPES, PLANS } from '../../config/constants'
import type { PlanId } from '../../config/constants'

function formatBytes(bytes: number) {
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(0)} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`
}

/**
 * Trang chủ — banner ảnh bìa (bấm để đổi), hướng dẫn "Bắt đầu cùng nhau" cho người mới, 4 thao tác nhanh,
 * việc hôm nay, sắp tới + thành viên, ảnh mới nhất. Mỗi thẻ bấm vào là đi thẳng tới chức năng của nó.
 * Thẻ người dùng (ảnh đại diện, cài đặt) nằm ở panel phải của khung Layout trên mọi trang.
 */
export default function GrandchildHomePage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { currentFamily, members, setMembers, setCurrentFamily } = useFamilyStore()
  // Dữ liệu các thẻ được đệm (xem utils/pageCache.ts): quay lại Trang chủ là hiện ngay, tải lại ngầm ở nền;
  // vòng xoay toàn trang chỉ hiện ở lần vào đầu tiên.
  const fid = currentFamily?.id ?? ''
  const [events, setEvents] = useCachedState<CalendarEvent[]>(`home:events:${fid}`, [])
  const [sub, setSub] = useCachedState<Subscription | null>(`home:sub:${fid}`, null)
  const [latestMemory, setLatestMemory] = useCachedState<Memory | null>(`home:memory:${fid}`, null)
  const [loading, setLoading] = useState(() => cacheGet(`home:loaded:${fid}`) === undefined)
  const [showTour, setShowTour] = useState(() => !hasSeenOnboardingTour())
  const [showChecklist, setShowChecklist] = useState(() => !hasGettingStartedDismissed())
  const [elderHealth, setElderHealth] = useState<HealthRecord | null>(null)
  // Bug thật: trước đây Promise.all([...]).catch(() => {}) nuốt im lặng lỗi của CẢ 4 API — nếu 1 API lỗi
  // (mạng chập chờn/500), trang vẫn render bình thường với dữ liệu rỗng/mặc định (vd "Gia đình (0)" dù
  // gia đình có thật nhiều thành viên), không có bất kỳ dấu hiệu nào cho người dùng biết là lỗi chứ không
  // phải rỗng thật. Track lỗi RIÊNG từng widget (Promise.allSettled) để mỗi phần tự hiện lỗi + nút thử lại,
  // 3 phần còn lại vẫn render bình thường — không kéo cả trang Home thành 1 màn lỗi vì 1 API phụ.
  const [errors, setErrors] = useState({events: false, sub: false, members: false, memory: false})

  const loadEvents = useCallback((familyId: string) => {
    setErrors(e => ({...e, events: false}))
    return calendarService.getUpcomingEvents(familyId, 14)
      .then(r => setEvents(r.data.data.events))
      .catch(() => setErrors(e => ({...e, events: true})))
  }, [setEvents])
  const loadSub = useCallback((familyId: string) => {
    setErrors(e => ({...e, sub: false}))
    return subscriptionService.getCurrentSubscription(familyId)
      .then(r => setSub(r.data.data))
      .catch(() => setErrors(e => ({...e, sub: true})))
  }, [setSub])
  const loadMembers = useCallback((familyId: string) => {
    setErrors(e => ({...e, members: false}))
    return familyService.getMembers(familyId)
      .then(r => setMembers(r.data.data.members))
      .catch(() => setErrors(e => ({...e, members: true})))
  }, [setMembers])
  const loadLatestMemory = useCallback((familyId: string) => {
    setErrors(e => ({...e, memory: false}))
    return memoryService.getMemories(familyId, 1, 1)
      .then(r => setLatestMemory(r.data.data.memories[0] ?? null))
      .catch(() => setErrors(e => ({...e, memory: true})))
  }, [setLatestMemory])

  // Tự vệ thêm ở tầng component (không chỉ dựa vào route guard `RequireNotElder` ở App.tsx) — người thân
  // lớn tuổi không bao giờ được gọi API/thấy dữ liệu thanh toán & dung lượng, kể cả nếu route guard sau này
  // bị sửa/bỏ sót ở đâu đó.
  const isElder = user?.role === 'elder'

  useEffect(() => {
    let alive = true
    if (!currentFamily || isElder) { setLoading(false); return }
    Promise.allSettled([
      loadEvents(currentFamily.id),
      loadSub(currentFamily.id),
      loadMembers(currentFamily.id),
      loadLatestMemory(currentFamily.id),
    ]).then(results => {
      if (!alive) return
      if (results.some(r => r.status === 'fulfilled')) cacheSet(`home:loaded:${currentFamily.id}`, true)
      setLoading(false)
    })
    return () => { alive = false }
  }, [currentFamily, isElder, loadEvents, loadSub, loadMembers, loadLatestMemory])

  // Chỉ số sức khỏe hôm nay của 1 thành viên vai "elder" trong gia đình (nếu có) — dữ liệu thật từ
  // healthService, ẩn hẳn thẻ nếu không có người thân lớn tuổi hoặc chưa có bản ghi hôm nay.
  const elderMember = members.find(m => m.role === 'elder') ?? null
  const elderUserId = elderMember?.user_id
  useEffect(() => {
    let alive = true
    if (isElder || !elderUserId) { setElderHealth(null); return }
    // Không dùng toISOString() — quy đổi UTC nên từ 0h-7h giờ VN sẽ lùi về ngày hôm trước.
    const d = new Date()
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    healthService.getRecord(today, elderUserId)
      .then(r => { if (alive) setElderHealth(r.data.data) })
      .catch(() => { if (alive) setElderHealth(null) })
    return () => { alive = false }
  }, [isElder, elderUserId])

  // "Nhiệm vụ hôm nay" (TASK-058) — danh sách THẬT từ server: thuốc của TẤT CẢ người thân lớn tuổi còn chưa uống / đã trễ,
  // báo "cần gọi"/"mệt", và việc cần làm của sự kiện sắp tới. Con cháu tích "đã nhắc" (cả nhà cùng thấy)
  // hoặc tích xong việc thật; thuốc thì chỉ người lớn tuổi tự bấm "đã uống" được (server chặn tích hộ — giữ nguyên luật).
  const homeTasks = useHomeTasks(currentFamily?.id, !isElder && !!currentFamily)

  // Chỉ dùng cho checklist "Bắt đầu cùng nhau" (người thân lớn tuổi đã có lịch nhắc thuốc chưa).
  const [hasMedication, setHasMedication] = useState(false)
  useEffect(() => {
    let alive = true
    if (isElder || !elderUserId) { setHasMedication(false); return }
    healthService.getMedications(elderUserId)
      .then(r => { if (alive) setHasMedication(r.data.data.medications.length > 0) })
      .catch(() => { if (alive) setHasMedication(false) })
    return () => { alive = false }
  }, [isElder, elderUserId])

  // Family Dashboard — trạng thái người thân + thuốc hôm nay + sự kiện 7 ngày
  const [dashboard, setDashboard] = useCachedState<FamilyDashboard | null>(`home:dash:${fid}`, null)
  useEffect(() => {
    let alive = true
    if (isElder || !currentFamily) return
    familyService.getDashboard(currentFamily.id)
      .then(r => { if (alive) setDashboard(r.data.data) })
      .catch(() => {})
    return () => { alive = false }
  }, [isElder, currentFamily, setDashboard])

  // Widget nhỏ "Gia đình" (ADR-0013) — chỉ hiện khi gia đình thuộc 1 dòng họ (luôn đúng sau ADR-0011).
  // Tách riêng khỏi Promise.allSettled ở trên — không phải widget bắt buộc, không nên chặn phần còn
  // lại của trang chủ nếu lỗi.
  const [groupSummary, setGroupSummary] = useCachedState<{ family_count: number; member_count: number } | null>(`home:group:${fid}`, null)
  const [groupId, setGroupId] = useState(currentFamily?.family_group_id)
  // Bug thật: cache `currentFamily` từ TRƯỚC ADR-0011 thiếu `family_group_id` sẽ làm thẻ này âm thầm
  // biến mất khỏi Trang chủ (không lỗi, không thông báo). Tự làm mới giống `CreateFamilyBranchPage.tsx`.
  useEffect(() => {
    let alive = true
    if (groupId || !currentFamily) return
    familyService.getDetail(currentFamily.id)
      .then(r => {
        if (!alive) return
        setCurrentFamily({ ...currentFamily, ...r.data.data.family })
        setGroupId(r.data.data.family.family_group_id)
      })
      .catch(() => {})
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    let alive = true
    if (isElder || !groupId) { setGroupSummary(null); return }
    familyGroupService.getDetail(groupId)
      .then(r => { if (alive) setGroupSummary({ family_count: r.data.data.family_count, member_count: r.data.data.member_count }) })
      .catch(() => { if (alive) setGroupSummary(null) })
    return () => { alive = false }
  }, [isElder, groupId, setGroupSummary])

  // Thẻ "Lời chúc mới" (E2, Giai đoạn E): tái dùng API `/greetings/received` đã có (dùng ở GreetingsPage).
  // Không tính vào `errors`/Promise.allSettled chính vì đây là widget phụ.
  // Khoá có id người dùng: lời chúc nhận được là của riêng từng tài khoản.
  const [recentGreeting, setRecentGreeting] = useCachedState<Greeting | null>(`home:greet:${user?.id ?? ''}`, null)
  const [unreadGreetingCount, setUnreadGreetingCount] = useCachedState<number>(`home:unread:${user?.id ?? ''}`, 0)
  const setGlobalGreetingUnread = useGreetingUnreadStore(s => s.setCount)
  useEffect(() => {
    let alive = true
    if (isElder || !currentFamily) { setRecentGreeting(null); setUnreadGreetingCount(0); return }
    greetingService.getReceivedGreetings(1, 10)
      .then(r => {
        if (!alive) return
        const list = r.data.data.greetings
        const count = list.filter((g: { read_at: string | null }) => !g.read_at).length
        setRecentGreeting(list[0] ?? null)
        setUnreadGreetingCount(count)
        setGlobalGreetingUnread(count)
      })
      .catch(() => { if (alive) { setRecentGreeting(null); setUnreadGreetingCount(0) } })
    return () => { alive = false }
  }, [isElder, currentFamily, setGlobalGreetingUnread, setRecentGreeting, setUnreadGreetingCount])

  const [activeTab, setActiveTab] = useState<'family' | 'memories'>('family')
  const tabPanelRef = useRef<HTMLDivElement>(null)

  if (isElder) return null

  if (loading) return <PageLoader />

  const planId = (currentFamily?.subscription_plan ?? 'free') as PlanId
  const plan = PLANS[planId] ?? PLANS.free
  const storagePercent = sub ? Math.round((sub.storage_used_bytes / sub.storage_limit_bytes) * 100) : 0

  // 4 thao tác nhanh — mỗi loại có màu riêng để phân biệt nhanh bằng màu sắc.
  const QUICK_ACTIONS: { label: string; icon: IconName; to: string; bg: string; text: string; hoverBg: string }[] = [
    { label: 'Ảnh', icon: 'camera', to: '/photos', bg: 'bg-info-light', text: 'text-info', hoverBg: 'group-hover:bg-info' },
    { label: 'Lời chúc', icon: 'mail-heart', to: '/greetings/send', bg: 'bg-danger-light', text: 'text-danger', hoverBg: 'group-hover:bg-danger' },
    { label: 'Sự kiện', icon: 'calendar', to: '/calendar/add', bg: 'bg-sage-light', text: 'text-sage', hoverBg: 'group-hover:bg-sage' },
    { label: 'Thuốc', icon: 'bandaids', to: '/health/medications', bg: 'bg-primary-light', text: 'text-primary', hoverBg: 'group-hover:bg-primary' },
  ]

  const today = new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })
  const firstName = user?.name ?? 'bạn'
  const todayEvents = events.filter(e => e.days_until === 0)

  return (
    <>
      <OnboardingTour open={showTour} onDone={() => setShowTour(false)} />
      <div className="max-w-[944px] mx-auto px-5 md:px-[44px] py-6 md:py-[35px] space-y-[26px] animate-slide-up">
        <TopBar title="Trang chủ" />

        {/* Banner chào: ảnh bìa của bạn (bấm máy ảnh để đổi); ảnh đại diện bấm là đổi ngay, tên bấm để mở hồ sơ */}
        <HeaderBanner size="hero" editable tourId="cover" className="md:min-h-[183px]">
          <div className="flex items-center gap-4 md:gap-6 pt-6 md:pt-2">
            <AvatarUploader size={84} className="flex-shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-medium uppercase tracking-[0.18em] text-white/95">Chào ngày mới</p>
              <h1 className="mt-1.5 text-[26px] md:text-[36px] leading-tight font-semibold tracking-[-0.06em] break-words">
                <button type="button" onClick={() => navigate('/settings/profile')} className="text-left hover:underline underline-offset-4 decoration-white/60">
                  Xin chào, {firstName}!
                </button>
              </h1>
              <p className="mt-1.5 text-sm font-medium text-white/90">
                {currentFamily?.name}
                <span className="mx-3 opacity-70">|</span>
                <span className="capitalize">{today}</span>
              </p>
            </div>
          </div>
        </HeaderBanner>

        {/* Thao tác nhanh — đặt ngay dưới banner để làm việc chính chỉ một chạm */}
        <section className="space-y-[18px]" data-tour="quick">
          <h2 className="text-lg font-semibold text-ink leading-tight">Làm nhanh</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-[15px]">
            {QUICK_ACTIONS.map(a => (
              <button
                key={a.to}
                onClick={() => navigate(a.to)}
                className="group bg-surface rounded-3xl shadow-card min-h-[120px] flex flex-col items-center justify-center gap-3.5 hover-lift cursor-pointer text-center px-2"
              >
                <span className={`w-14 h-14 rounded-[10px] ${a.bg} ${a.text} flex items-center justify-center transition-colors ${a.hoverBg} group-hover:text-white`}>
                  <Icon name={a.icon} size={30} />
                </span>
                <span className="text-base font-semibold text-ink leading-tight">{a.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Hướng dẫn người mới — đặt sau Quick Actions, ẩn được */}
        {showChecklist && (
          <GettingStartedChecklist
            hasAvatar={!!user?.avatar_url}
            hasMembers={members.length > 1}
            hasMemory={latestMemory !== null}
            hasEvent={events.length > 0}
            hasElder={elderMember !== null}
            hasMedication={hasMedication}
            onDismiss={() => setShowChecklist(false)}
          />
        )}

        {/* Báo động người thân lớn tuổi chưa mở app > 2 ngày — nổi bật nhưng tắt được */}
        {(() => {
          if (!elderMember?.last_active_at) return null
          const days = Math.floor((Date.now() - new Date(elderMember.last_active_at).getTime()) / 86400000)
          if (days < 2) return null
          return (
            <button
              type="button"
              onClick={() => navigate('/elder-care')}
              className="w-full flex items-center gap-4 px-5 py-4 rounded-3xl bg-warning/10 border border-warning/30 text-left hover:bg-warning/20 transition-colors"
            >
              <Icon name="warning" size={22} className="text-warning flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-ink">{elderMember.name} chưa mở ứng dụng {days > 1 ? `${days} ngày` : 'hôm nay'}</p>
                <p className="text-xs font-medium text-ink-soft mt-0.5">Bấm để xem và nhắn hỏi thăm</p>
              </div>
              <Icon name="arrow-right" size={16} className="text-warning flex-shrink-0" />
            </button>
          )
        })()}

        {/* Hôm nay: sự kiện trong ngày + lời chúc chưa đọc, gom một thẻ */}
        {(todayEvents.length > 0 || unreadGreetingCount > 0) && (
          <div className="rounded-3xl bg-gradient-to-r from-secondary-light to-primary-light border border-secondary/20 p-5 space-y-3">
            <h2 className="text-sm font-bold text-ink flex items-center gap-2">
              <Icon name="sparkle" size={15} className="text-secondary" /> Hôm nay
            </h2>
            <div className="flex flex-wrap gap-2">
              {todayEvents.map(ev => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => navigate(`/greetings/send?event_id=${ev.id}&event_title=${encodeURIComponent(ev.title)}&occasion=${encodeURIComponent(ev.event_type ?? '')}`)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-white/70 text-secondary-dark text-sm font-bold hover:bg-white transition-colors"
                  title="Gửi lời chúc nhân dịp này"
                >
                  <span aria-hidden>{ev.category_icon || '📅'}</span> {ev.title} <Icon name="arrow-right" size={13} weight="bold" />
                </button>
              ))}
              {unreadGreetingCount > 0 && (
                <button onClick={() => navigate('/greetings')} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-primary-light text-primary text-sm font-bold hover:brightness-95 transition-colors">
                  <Icon name="mail-heart" size={14} /> {unreadGreetingCount} lời chúc mới
                </button>
              )}
            </div>
          </div>
        )}

        {/* ── Tab điều hướng ── */}
        <div className="flex gap-1 rounded-2xl bg-warm-100/60 p-1" role="tablist" aria-label="Trang chủ">
          {([
            { id: 'family', label: 'Gia đình', icon: 'users' },
            { id: 'memories', label: 'Kỷ niệm', icon: 'images' },
          ] as const).map(t => (
            <button
              key={t.id}
              role="tab"
              aria-selected={activeTab === t.id}
              onClick={() => { setActiveTab(t.id); tabPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-[background-color,color,box-shadow] ${activeTab === t.id ? 'bg-surface text-primary shadow-sm' : 'text-muted hover:text-ink'}`}
            >
              <Icon name={t.icon} size={15} />{t.label}
            </button>
          ))}
        </div>

        {/* ── Panel: Gia đình ── */}
        <div ref={tabPanelRef} role="tabpanel" aria-label="Gia đình" hidden={activeTab !== 'family'} className={activeTab === 'family' ? 'space-y-[26px]' : 'hidden'}>
          {/* Người thân lớn tuổi hôm nay (chỉ khi có) */}
          {dashboard?.elder && (
            <FamilyDashboardWidget dashboard={dashboard} onNavigate={navigate} />
          )}

          {/* Việc hôm nay — viền trái màu accent để nổi bật */}
          <Card padding="lg" className="space-y-4 border-l-[3px] border-l-primary" aria-label="Việc hôm nay">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-ink leading-tight">Việc hôm nay</h2>
              {homeTasks.tasks.length > 0 && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-primary text-white text-xs font-extrabold">
                  {homeTasks.tasks.length} việc
                </span>
              )}
            </div>
            <TodayTasks state={homeTasks} variant="card" />
          </Card>

          {/* Sắp tới + Thành viên */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_248px] gap-[26px] items-start">
            <section className="space-y-[18px]">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-ink leading-tight">Sắp tới</h2>
                <button onClick={() => navigate('/calendar')} className="text-sm font-semibold text-primary hover:text-primary-dark transition-colors px-1 py-1">
                  Xem lịch →
                </button>
              </div>

              {errors.events ? (
                <WidgetError message="Không tải được sự kiện." onRetry={() => currentFamily && loadEvents(currentFamily.id)} />
              ) : events.length === 0 ? (
                <Card padding="lg" className="text-center space-y-3">
                  <p className="text-sm font-medium text-muted pt-3">Chưa có ngày đặc biệt nào sắp tới</p>
                  <Button variant="outline" size="sm" onClick={() => navigate('/calendar/add')}>Thêm ngày đặc biệt</Button>
                </Card>
              ) : (
                <div className="grid gap-[15px]">
                  {events.slice(0, 4).map(ev => {
                    const et = EVENT_TYPES[ev.event_type]
                    return (
                      <Card
                        key={ev.id}
                        padding="none"
                        hoverLift
                        role="button"
                        tabIndex={0}
                        onClick={() => navigate(`/calendar/event/${ev.id}`)}
                        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') navigate(`/calendar/event/${ev.id}`) }}
                        className="flex items-center gap-4 px-5 md:px-[29px] py-4 md:py-[22px] cursor-pointer active:scale-[0.99] transition-transform"
                      >
                        <div className="w-[50px] h-[50px] rounded-[10px] bg-primary-light text-primary flex items-center justify-center flex-shrink-0">
                          <Icon name={et.iconName} size={26} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-base font-semibold text-ink truncate leading-snug">{ev.title}</p>
                          <p className="text-xs font-medium text-ink-soft mt-0.5">{et.label}</p>
                        </div>
                        <Badge color={ev.days_until === 0 ? 'red' : ev.days_until <= 3 ? 'yellow' : 'blue'}>
                          {ev.days_until === 0 ? 'Hôm nay' : `Còn ${ev.days_until} ngày`}
                        </Badge>
                      </Card>
                    )
                  })}
                </div>
              )}
            </section>

            {/* Thành viên (Figma: thẻ 248px, avatar viền cam, nút "Thêm thành viên" viền cam nét đứt) */}
            <section className="space-y-[18px]">
              <h2 className="text-lg font-semibold text-ink leading-tight">
                Cả nhà {errors.members ? '(—)' : `(${members.length})`}
              </h2>
              {errors.members ? (
                <WidgetError message="Không tải được danh sách." onRetry={() => currentFamily && loadMembers(currentFamily.id)} />
              ) : (
                <Card padding="none" className="p-5 space-y-4">
                  {members.slice(0, 3).map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => navigate(`/family-group/members/${m.user_id}`)}
                      className="flex items-center gap-3 w-full text-left hover:bg-warm-50 active:bg-warm-100 rounded-2xl -mx-2 px-2 py-1.5 transition-colors"
                    >
                      <Avatar src={m.avatar_url} name={m.name} size="lg" ring />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">{m.name || 'Thành viên'}</p>
                        <p className="text-xs font-medium text-ink-soft">{m.role === 'elder' ? 'Người thân lớn tuổi' : m.role === 'admin' ? 'Quản trị gia đình' : 'Thành viên'}</p>
                      </div>
                    </button>
                  ))}
                  <button
                    onClick={() => navigate('/family-group')}
                    className="w-full rounded-full border border-dashed border-primary text-primary text-xs font-semibold py-2.5 hover:bg-primary-light transition-colors"
                  >
                    {members.length > 3 ? `Xem cả ${members.length} người` : 'Mời người thân'}
                  </button>
                </Card>
              )}
            </section>
          </div>

          {/* Nhắc bằng giọng nói hôm nay */}
          {currentFamily && <VoiceReminderCard familyId={currentFamily.id} />}

          {/* Sức khỏe người thân lớn tuổi hôm nay */}
          {elderMember && elderHealth && (
            <Card padding="lg" className="space-y-4 cursor-pointer hover-lift" role="button" tabIndex={0}
              onClick={() => navigate('/elder-care')} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') navigate('/elder-care') }}>
              <h2 className="text-base font-semibold text-ink leading-tight">{elderMember.name ?? 'Người thân'} hôm nay</h2>
              <div className="space-y-5">
                <PanelBar label="Bước chân" value={elderHealth.steps} goal={elderHealth.step_goal} unit="" />
                <PanelBar label="Uống nước" value={elderHealth.water_intake_ml} goal={elderHealth.water_goal_ml} unit="ml" />
              </div>
            </Card>
          )}
        </div>

        {/* ── Panel: Kỷ niệm ── */}
        <div role="tabpanel" aria-label="Kỷ niệm" hidden={activeTab !== 'memories'} className={activeTab === 'memories' ? 'space-y-[26px]' : 'hidden'}>
          {/* Ngày này năm xưa */}
          {currentFamily && <OnThisDayCard familyId={currentFamily.id} />}

          {/* Ảnh mới nhất */}
          {latestMemory && (
            <button
              onClick={() => navigate(`/memories/${latestMemory.id}`)}
              className="group w-full flex items-center gap-5 md:gap-6 bg-surface rounded-3xl shadow-card px-5 md:px-[29px] py-4 md:py-[20px] hover-lift text-left"
            >
              <LazyImage
                src={latestMemory.cover_photo_url}
                wrapperClassName="w-[63px] h-[60px] rounded-[8.5px] flex-shrink-0 border border-primary"
                imgClassName="object-cover"
                fallback={<div className="w-[63px] h-[60px] rounded-[8.5px] bg-primary-light text-primary flex items-center justify-center"><Icon name="images" size={26} /></div>}
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink leading-4">Ảnh mới</p>
                <p className="text-lg md:text-[22px] font-semibold text-ink truncate leading-[26px] mt-[13px] group-hover:text-primary transition-colors">{latestMemory.title}</p>
                <p className="text-sm text-ink-soft mt-1.5 truncate leading-[19px]">
                  {new Date(latestMemory.event_date).toLocaleDateString('vi-VN')}
                  <span className="mx-2 opacity-60">|</span>{latestMemory.photo_count} ảnh
                </p>
              </div>
              <span className="text-primary font-semibold text-sm flex-shrink-0 flex items-center gap-1.5">Xem <Icon name="arrow-right" size={16} weight="bold" /></span>
            </button>
          )}

          {/* Lời chúc mới nhận */}
          {recentGreeting && (
            <button
              onClick={() => navigate('/greetings')}
              className="group w-full flex items-center gap-5 md:gap-6 bg-surface rounded-3xl shadow-card px-5 md:px-[29px] py-4 md:py-[20px] hover-lift text-left"
            >
              <Avatar src={recentGreeting.sender.avatar_url} name={recentGreeting.sender.name} size="lg" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink leading-4">
                  Lời chúc mới{unreadGreetingCount > 0 ? ` · ${unreadGreetingCount} chưa đọc` : ''}
                </p>
                <p className="text-lg md:text-[22px] font-semibold text-ink truncate leading-[26px] mt-[13px] group-hover:text-primary transition-colors">
                  {recentGreeting.sender.name}
                </p>
                <p className="text-sm text-ink-soft mt-1.5 truncate leading-[19px]">{recentGreeting.content}</p>
              </div>
              <span className="text-primary font-semibold text-sm flex-shrink-0 flex items-center gap-1.5">Xem <Icon name="arrow-right" size={16} weight="bold" /></span>
            </button>
          )}

          {/* Gia đình lớn (ADR-0013) */}
          {groupSummary && (
            <button
              onClick={() => navigate('/family-group')}
              className="group w-full flex items-center gap-5 md:gap-6 bg-surface rounded-3xl shadow-card px-5 md:px-[29px] py-4 md:py-[20px] hover-lift text-left"
            >
              <span className="w-14 h-14 rounded-[10px] bg-primary-light text-primary flex items-center justify-center flex-shrink-0">
                <Icon name="users" size={26} />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink leading-4">Gia đình</p>
                <p className="text-lg md:text-[22px] font-semibold text-ink truncate leading-[26px] mt-[13px] group-hover:text-primary transition-colors">
                  {groupSummary.family_count} nhánh · {groupSummary.member_count} người
                </p>
              </div>
              <span className="text-primary font-semibold text-sm flex-shrink-0 flex items-center gap-1.5">Xem <Icon name="arrow-right" size={16} weight="bold" /></span>
            </button>
          )}

          {/* Empty state khi tab Kỷ niệm chưa có nội dung */}
          {!latestMemory && !recentGreeting && !groupSummary && (
            <div className="text-center py-10 space-y-4">
              <div className="mx-auto w-16 h-16 rounded-full bg-primary-light text-primary flex items-center justify-center">
                <Icon name="images" size={30} />
              </div>
              <div>
                <p className="font-bold text-ink">Chưa có kỷ niệm nào</p>
                <p className="text-sm text-ink-soft mt-1">Đăng tấm ảnh đầu tiên để lưu lại khoảnh khắc gia đình</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => navigate('/photos')}>
                Đăng ảnh đầu tiên
              </Button>
            </div>
          )}

          {/* Dung lượng (chỉ hiện khi dùng > 20%) */}
          {(storagePercent >= 20 || errors.sub) && (
            <Card padding="lg" className="space-y-3">
              <h2 className="text-base font-semibold text-ink leading-tight">Dung lượng</h2>
              {errors.sub ? (
                <WidgetError message="Không tải được dung lượng." onRetry={() => currentFamily && loadSub(currentFamily.id)} />
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-medium text-ink">{plan.label}</span>
                    <span className="text-xs font-medium text-primary">
                      {sub ? `${formatBytes(sub.storage_used_bytes)} / ${plan.storageGb} GB` : `0 / ${plan.storageGb} GB`}
                    </span>
                  </div>
                  <div className="w-full bg-primary/20 rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-2 w-full origin-left rounded-full transition-transform duration-500 ${storagePercent > 80 ? 'bg-danger' : 'bg-primary'}`}
                      style={{ transform: `scaleX(${Math.min(storagePercent, 100) / 100})` }}
                    />
                  </div>
                  <button onClick={() => navigate('/subscription')} className="text-xs font-semibold text-primary hover:text-primary-dark transition-colors py-1">
                    Nâng cấp gói →
                  </button>
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </>
  )
}

// Lỗi riêng 1 widget trên dashboard — KHÔNG thay cả trang Home bằng error state vì 1 API phụ lỗi
// (3 widget còn lại vẫn dùng được bình thường), chỉ báo đúng chỗ bị lỗi + cho thử lại đúng API đó.
function WidgetError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Card padding="lg" className="text-center space-y-3">
      <p className="text-sm font-medium text-muted flex items-center justify-center gap-2">
        <Icon name="warning" size={18} className="text-warning" /> {message}
      </p>
      <Button variant="outline" size="sm" onClick={onRetry}>Thử lại</Button>
    </Card>
  )
}

// Hiển thị thời gian báo cáo sức khỏe: "lúc 08:30 hôm nay" / "hôm qua" / "X ngày trước"
// — theo ChatGPT P0 review: "Bà báo khỏe lúc 08:30 hôm qua" chính xác hơn "Bà đang khỏe"
function statusWhen(at: string | null): string {
  if (!at) return ''
  const d = new Date(at)
  const now = new Date()
  const diffMs = now.getTime() - d.getTime()
  const diffDays = Math.floor(diffMs / 86400000)
  if (diffDays === 0 && d.getDate() === now.getDate()) {
    return `lúc ${d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} hôm nay`
  }
  if (diffDays <= 1) return 'hôm qua'
  if (diffDays <= 6) return `${diffDays} ngày trước`
  // >= 7 ngày — đổi sang cảnh báo chưa cập nhật
  return `chưa cập nhật ${diffDays} ngày`
}

// Family Dashboard widget — tổng hợp trạng thái người thân lớn tuổi trong 1 thẻ
function FamilyDashboardWidget({ dashboard, onNavigate }: { dashboard: import('../../services/familyService').FamilyDashboard; onNavigate: (to: string) => void }) {
  const { elder, medication_today: med, upcoming_event: evt } = dashboard
  const statusMap = { healthy: { label: 'Báo khỏe', icon: 'heart' as const, cls: 'text-success bg-success/10' }, tired: { label: 'Báo hơi mệt', icon: 'warning' as const, cls: 'text-warning bg-warning/10' }, call_me: { label: 'Muốn được gọi', icon: 'phone' as const, cls: 'text-danger bg-danger/10' } }
  const status = elder?.health_status ? statusMap[elder.health_status] : null
  const when = statusWhen(elder?.health_status_at ?? null)
  const medPct = med.total > 0 ? Math.round((med.taken / med.total) * 100) : null

  return (
    <button type="button" onClick={() => onNavigate('/elder-care')} className="w-full text-left bg-surface border border-border rounded-3xl shadow-card px-5 py-4 space-y-3 hover:brightness-[0.97] transition-all">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-widest text-ink-soft">Người thân hôm nay</span>
        <span className="text-xs font-semibold text-primary">Chi tiết →</span>
      </div>
      <div className="flex items-center gap-3">
        <span className={`rounded-2xl p-2.5 flex-shrink-0 ${status ? status.cls : 'text-ink-faint bg-border/30'}`}>
          <Icon name={status ? status.icon : 'user'} size={20} weight="fill" />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-base font-bold text-ink truncate">{elder?.name}</p>
          <p className="text-sm text-ink-soft">
            {status ? `${status.label}${when ? ` — ${when}` : ''}` : 'Chưa báo hôm nay'}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 pt-1 border-t border-border">
        <div>
          <p className="text-xs font-semibold text-ink-soft mb-1">Thuốc</p>
          {med.total > 0 ? (
            <div className="space-y-1">
              {/* Màu phụ thuộc cả missed, không chỉ pending — tô xanh khi KHÔNG có missed VÀ KHÔNG có pending (F-005) */}
              <p className={`text-sm font-bold ${(med.missed ?? 0) > 0 ? 'text-danger' : med.pending > 0 ? 'text-warning' : 'text-success'}`}>
                {med.taken}/{med.total} liều đã uống
              </p>
              {(med.missed ?? 0) > 0 && (
                <p className="text-xs text-danger font-semibold">⚠️ {med.missed} liều bỏ lỡ</p>
              )}
              {med.pending > 0 && (
                <p className="text-xs text-ink-soft">⏳ {med.pending} chưa xác nhận</p>
              )}
              {medPct !== null && (
                <div className="h-1.5 bg-border/40 rounded-full overflow-hidden"><div className={`h-full rounded-full ${(med.missed ?? 0) > 0 ? 'bg-danger' : 'bg-success'}`} style={{ width: `${medPct}%` }} /></div>
              )}
            </div>
          ) : <p className="text-sm text-ink-faint">Chưa có lịch thuốc</p>}
        </div>
        <div>
          <p className="text-xs font-semibold text-ink-soft mb-1">Sắp tới</p>
          {evt ? (
            <div>
              <p className="text-sm font-bold text-ink truncate">{evt.title}</p>
              <p className="text-xs text-ink-soft">{evt.days_until === 0 ? 'Hôm nay!' : `${evt.days_until} ngày nữa`}</p>
            </div>
          ) : <p className="text-sm text-ink-faint">Chưa có</p>}
        </div>
      </div>
    </button>
  )
}

// Thanh tiến độ: nhãn trái, số liệu cam phải, thanh 8px bo 4px — track cam 20%.
function PanelBar({ label, value, goal, unit }: { label: string; value: number; goal: number; unit: string }) {
  const percent = goal > 0 ? Math.min(Math.round((value / goal) * 100), 100) : 0
  return (
    <div>
      <div className="flex items-baseline justify-between mb-2">
        <p className="text-sm font-semibold text-ink leading-[22px]">{label}</p>
        <p className="text-xs font-medium text-primary leading-4">{value}{unit} / {goal}{unit}</p>
      </div>
      <div className="w-full bg-primary/20 rounded-full h-2 overflow-hidden">
        <div className="h-2 w-full origin-left rounded-full bg-primary transition-transform duration-500" style={{ transform: `scaleX(${percent / 100})` }} />
      </div>
    </div>
  )
}
