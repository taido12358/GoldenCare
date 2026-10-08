import { useCallback, useEffect, useState } from 'react'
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
import { TopBar } from '../../components/TopBar'
import { RightPanel } from '../../components/RightPanel'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { calendarService, CalendarEvent } from '../../services/calendarService'
import { subscriptionService, Subscription } from '../../services/subscriptionService'
import { familyService, FamilyDashboard } from '../../services/familyService'
import { memoryService, Memory } from '../../services/memoryService'
import { familyGroupService } from '../../services/familyGroupService'
import { healthService, HealthRecord, TodayMedLog } from '../../services/healthService'
import { greetingService, Greeting } from '../../services/greetingService'
import { EVENT_TYPES, PLANS } from '../../config/constants'
import type { PlanId } from '../../config/constants'

function formatBytes(bytes: number) {
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(0)} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`
}

/**
 * Trang chủ Con cháu — bố cục theo frame Figma "Trang chủ" (1440×1200): banner gradient, thẻ nhắc
 * giọng nói, 4 thao tác nhanh, kỷ niệm mới nhất, sự kiện sắp tới + thành viên; panel phải hiển thị
 * hồ sơ người thân nổi bật (Ông/Bà), thành tích hôm nay và nhiệm vụ.
 */
export default function GrandchildHomePage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { currentFamily, members, setMembers, setCurrentFamily } = useFamilyStore()
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [sub, setSub] = useState<Subscription | null>(null)
  const [latestMemory, setLatestMemory] = useState<Memory | null>(null)
  const [loading, setLoading] = useState(true)
  const [showTour, setShowTour] = useState(() => !hasSeenOnboardingTour())
  const [showChecklist] = useState(() => !hasGettingStartedDismissed())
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
  }, [])
  const loadSub = useCallback((familyId: string) => {
    setErrors(e => ({...e, sub: false}))
    return subscriptionService.getCurrentSubscription(familyId)
      .then(r => setSub(r.data.data))
      .catch(() => setErrors(e => ({...e, sub: true})))
  }, [])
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
  }, [])

  // Tự vệ thêm ở tầng component (không chỉ dựa vào route guard `RequireNotElder` ở App.tsx) — Ông bà
  // không bao giờ được gọi API/thấy dữ liệu thanh toán & dung lượng, kể cả nếu route guard sau này
  // bị sửa/bỏ sót ở đâu đó.
  const isElder = user?.role === 'elder'

  useEffect(() => {
    if (!currentFamily || isElder) { setLoading(false); return }
    Promise.allSettled([
      loadEvents(currentFamily.id),
      loadSub(currentFamily.id),
      loadMembers(currentFamily.id),
      loadLatestMemory(currentFamily.id),
    ]).finally(() => setLoading(false))
  }, [currentFamily, isElder, loadEvents, loadSub, loadMembers, loadLatestMemory])

  // Người thân nổi bật ở panel bên phải — chỉ số sức khỏe hôm nay của 1 thành
  // viên vai trò "elder" trong gia đình (nếu có), dùng dữ liệu thật từ
  // healthService — không suy diễn/khớp cứng theo mock, ẩn hẳn panel nếu
  // không có elder hoặc chưa có bản ghi hôm nay.
  const elderMember = members.find(m => m.role === 'elder') ?? null
  const elderUserId = elderMember?.user_id
  useEffect(() => {
    if (isElder || !elderUserId) { setElderHealth(null); return }
    // Không dùng toISOString() — quy đổi UTC nên từ 0h-7h giờ VN sẽ lùi về ngày hôm trước.
    const d = new Date()
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    healthService.getRecord(today, elderUserId)
      .then(r => setElderHealth(r.data.data))
      .catch(() => setElderHealth(null))
  }, [isElder, elderUserId])

  // "Nhiệm vụ hôm nay" — nhắc thuốc chưa uống của Ông/Bà ngay trên Dashboard, theo đề xuất ưu
  // tiên cao nhất từ đánh giá tính năng (dựa trên tham khảo Figma + nhu cầu gia đình nhiều thế
  // hệ): Con cháu THẤY ngay hôm nay còn việc gì cần nhắc mà không phải vào tận màn Quản lý thuốc.
  //
  // CHỈ HIỂN THỊ, không cho tích hoàn thành hộ — server chặn đúng (403 "Chỉ có thể cập nhật lịch
  // uống thuốc của chính mình", xem PUT /health/medications/logs/:id) vì lý do chính đáng: tránh
  // người khác tích khống "đã uống" thay Ông/Bà, làm sai lệch dữ liệu tuân thủ. Bản đầu tiên có
  // nút tích hoàn thành trực tiếp ở đây — phát hiện vi phạm đúng luật này khi test thật qua UI,
  // đã bỏ nút, chỉ còn xem để nhắc bằng lời/điện thoại.
  const [todayTasks, setTodayTasks] = useState<TodayMedLog[]>([])
  const [hasMedication, setHasMedication] = useState(false)
  useEffect(() => {
    if (isElder || !elderUserId) { setTodayTasks([]); setHasMedication(false); return }
    const d = new Date()
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    healthService.getMedicationsToday(elderUserId, today)
      .then(r => setTodayTasks(r.data.data.logs))
      .catch(() => setTodayTasks([]))
    healthService.getMedications(elderUserId)
      .then(r => setHasMedication(r.data.data.medications.length > 0))
      .catch(() => setHasMedication(false))
  }, [isElder, elderUserId])

  const pendingTasks = todayTasks.filter(t => t.status === 'pending' || t.status === 'missed')

  // Family Dashboard — trạng thái ông bà + thuốc hôm nay + sự kiện 7 ngày
  const [dashboard, setDashboard] = useState<FamilyDashboard | null>(null)
  useEffect(() => {
    if (isElder || !currentFamily) return
    familyService.getDashboard(currentFamily.id)
      .then(r => setDashboard(r.data.data))
      .catch(() => {})
  }, [isElder, currentFamily])

  // Widget nhỏ "Dòng họ" (ADR-0013) — chỉ hiện khi gia đình thuộc 1 dòng họ (luôn đúng sau ADR-0011).
  // Tách riêng khỏi Promise.allSettled ở trên — không phải widget bắt buộc, không nên chặn phần còn
  // lại của trang chủ nếu lỗi.
  const [groupSummary, setGroupSummary] = useState<{ family_count: number; member_count: number } | null>(null)
  const [groupId, setGroupId] = useState(currentFamily?.family_group_id)
  // Bug thật: comment cũ ở đây từng ghi "tự kiểm tra vì cache cũ có thể thiếu field, cùng lý do đã
  // vá ở FamilyGroupPage.tsx" nhưng code KHÔNG hề tự làm mới — cache `currentFamily` từ TRƯỚC
  // ADR-0011 thiếu `family_group_id` sẽ làm thẻ "Dòng họ" âm thầm biến mất khỏi Trang chủ (không
  // lỗi, không thông báo), đúng kiểu "rời rạc" mà không ai biết vì sao. Thêm đúng phần tự làm mới
  // đã hứa, cùng pattern với `CreateFamilyBranchPage.tsx`.
  useEffect(() => {
    if (groupId || !currentFamily) return
    familyService.getDetail(currentFamily.id)
      .then(r => {
        setCurrentFamily({ ...currentFamily, ...r.data.data.family })
        setGroupId(r.data.data.family.family_group_id)
      })
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (isElder || !groupId) { setGroupSummary(null); return }
    familyGroupService.getDetail(groupId)
      .then(r => setGroupSummary({ family_count: r.data.data.family_count, member_count: r.data.data.member_count }))
      .catch(() => setGroupSummary(null))
  }, [isElder, groupId])

  // Thẻ "Kết nối" (E2, Giai đoạn E — theo khuyến nghị ChatGPT: Home nên trả lời "hôm nay gia đình
  // có gì đáng quan tâm", gồm cả lời chúc/tương tác mới, không chỉ kỷ niệm/sự kiện). Tái dùng đúng
  // API `/greetings/received` đã có (dùng ở GreetingsPage) — không thêm endpoint mới. Không tính
  // vào `errors`/Promise.allSettled chính vì đây là widget phụ, không nên chặn phần còn lại của
  // trang nếu lỗi (cùng tinh thần `groupSummary` ngay trên).
  const [recentGreeting, setRecentGreeting] = useState<Greeting | null>(null)
  const [unreadGreetingCount, setUnreadGreetingCount] = useState(0)
  const setGlobalGreetingUnread = useGreetingUnreadStore(s => s.setCount)
  useEffect(() => {
    if (isElder || !currentFamily) { setRecentGreeting(null); setUnreadGreetingCount(0); return }
    greetingService.getReceivedGreetings(1, 10)
      .then(r => {
        const list = r.data.data.greetings
        const count = list.filter((g: { read_at: string | null }) => !g.read_at).length
        setRecentGreeting(list[0] ?? null)
        setUnreadGreetingCount(count)
        setGlobalGreetingUnread(count)
      })
      .catch(() => { setRecentGreeting(null); setUnreadGreetingCount(0) })
  }, [isElder, currentFamily, setGlobalGreetingUnread])

  if (isElder) return null

  if (loading) return <PageLoader />

  const planId = (currentFamily?.subscription_plan ?? 'free') as PlanId
  const plan = PLANS[planId] ?? PLANS.free
  const storagePercent = sub ? Math.round((sub.storage_used_bytes / sub.storage_limit_bytes) * 100) : 0

  // Icon 4 thao tác nhanh theo Figma: calendar-heart, chat, calendar (số 12), băng dán/thuốc.
  const QUICK_ACTIONS: { label: string; icon: IconName; to: string }[] = [
    { label: 'Thêm kỷ niệm', icon: 'calendar-heart', to: '/memories/create' },
    { label: 'Gửi lời chúc', icon: 'mail-heart', to: '/greetings/send' },
    { label: 'Thêm sự kiện', icon: 'calendar', to: '/calendar/add' },
    { label: 'Quản lý thuốc', icon: 'bandaids', to: '/health/medications' },
  ]

  const today = new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })
  const firstName = user?.name ?? 'bạn'
  const panelPerson = elderMember ?? null

  return (
    <>
      <OnboardingTour open={showTour} onDone={() => setShowTour(false)} />
      <div className="max-w-[944px] mx-auto px-5 md:px-[44px] py-6 md:py-[35px] space-y-[26px] animate-slide-up">
        <TopBar title="Trang chủ" />

        {/* Banner chào — gradient cam → cam 20%, cao 183px, bo 23px, bóng nhỏ (Figma) */}
        <div className="bg-figma-gradient rounded-3xl shadow-md text-white pl-6 md:pl-[37px] pr-6 pt-6 md:pt-[31px] pb-6 md:pb-[32px] flex flex-col justify-between md:h-[183px] animate-fade-in">
          <p className="text-sm md:text-base font-medium uppercase tracking-[0.18em] leading-[22px] text-white/95">Chào ngày mới</p>
          <h1 className="mt-4 md:mt-[22px] text-[28px] md:text-[38px] leading-tight md:leading-[45px] font-semibold tracking-[-0.06em] break-words">Xin chào, {firstName}!</h1>
          <p className="mt-2 md:mt-[10px] text-sm font-medium leading-[19px] text-white/90">
            {currentFamily?.name}
            <span className="mx-3 opacity-70">|</span>
            <span className="capitalize">{today}</span>
          </p>
        </div>

        {/* Family Dashboard — chỉ hiện khi có ông bà */}
        {dashboard?.elder && (
          <FamilyDashboardWidget dashboard={dashboard} onNavigate={navigate} />
        )}

        {/* Checklist "3 việc đầu tiên" — chỉ hiện khi gia đình mới (chưa có đủ thành viên/kỷ
            niệm/sự kiện) và chưa bấm "Bỏ qua". Tự ẩn khi cả 3 mục hoàn thành. */}
        {showChecklist && (
          <GettingStartedChecklist
            hasMembers={members.length > 1}
            hasMemory={latestMemory !== null}
            hasEvent={events.length > 0}
            hasElder={elderMember !== null}
            hasMedication={hasMedication}
          />
        )}

        {/* Banner cảnh báo ông bà chưa mở app > 2 ngày — nổi bật nhưng tắt được */}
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
                <p className="text-xs font-medium text-ink-soft mt-0.5">Bấm để xem sức khỏe và nhắn tin nhắc nhở</p>
              </div>
              <Icon name="arrow-right" size={16} className="text-warning flex-shrink-0" />
            </button>
          )
        })()}

        {/* P12: "Hôm nay của gia đình" — tổng hợp nhanh những gì đang xảy ra hôm nay */}
        {(() => {
          const todayEvents = events.filter(e => e.days_until === 0)
          if (todayEvents.length === 0 && unreadGreetingCount === 0) return null
          return (
            <div className="rounded-3xl bg-gradient-to-r from-secondary-light to-primary-light border border-secondary/20 p-5 space-y-3">
              <h2 className="text-sm font-bold text-ink flex items-center gap-2">
                <Icon name="sparkle" size={15} className="text-secondary" /> Hôm nay của gia đình
              </h2>
              <div className="flex flex-wrap gap-2">
                {todayEvents.length > 0 && (
                  <button onClick={() => navigate('/calendar')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-secondary/10 text-secondary-dark text-xs font-bold hover:bg-secondary/20 transition-colors">
                    <Icon name="calendar" size={13} /> {todayEvents.length} sự kiện hôm nay
                  </button>
                )}
                {unreadGreetingCount > 0 && (
                  <button onClick={() => navigate('/greetings')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-primary-light text-primary text-xs font-bold hover:brightness-95 transition-colors">
                    💌 {unreadGreetingCount} lời chúc chưa đọc
                  </button>
                )}
              </div>
            </div>
          )
        })()}

        {/* P6: Banner mỗi sự kiện hôm nay — CTA "Gửi lời chúc" gắn ngữ cảnh sự kiện */}
        {events.filter(e => e.days_until === 0).map(ev => (
          <button
            key={`today-${ev.id}`}
            type="button"
            onClick={() => navigate(`/greetings/send?event_id=${ev.id}&event_title=${encodeURIComponent(ev.title)}&occasion=${encodeURIComponent(ev.event_type ?? '')}`)}
            className="w-full flex items-center gap-4 px-5 py-4 rounded-3xl bg-danger/5 border border-danger/20 text-left hover:bg-danger/10 transition-colors"
          >
            <span className="text-2xl flex-shrink-0">{ev.category_icon || '📅'}</span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-ink">Hôm nay: {ev.title}</p>
              <p className="text-xs font-medium text-ink-soft mt-0.5">Gửi lời chúc đến người thân ngay bây giờ 💌</p>
            </div>
            <Icon name="arrow-right" size={16} className="text-danger/60 flex-shrink-0" />
          </button>
        ))}

        {/* Sự kiện sắp tới + Thành viên — ngay sau banner chào (ChatGPT: "ngày giỗ, sinh nhật, lịch
            gia đình có tính sắp xảy ra, nên đứng rất cao"), trước cả nhắc giọng nói và thao tác
            nhanh. Đặt TRƯỚC thẻ "Nhiệm vụ hôm nay" (chỉ hiện dưới `xl`) — hỏi lại ChatGPT sau khi
            có bản nháp: vì thẻ nhiệm vụ chỉ hiện trên mobile, để nó đứng trước sự kiện sẽ khiến thứ
            tự ưu tiên khác nhau giữa mobile/desktop; đặt sự kiện trước giữ thứ tự nhất quán ở cả
            hai, desktop vẫn thấy nhiệm vụ ở panel phải. */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_248px] gap-[26px] items-start">
          <section className="space-y-[26px]">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-ink leading-tight">Sự kiện sắp tới</h2>
              <button onClick={() => navigate('/calendar/upcoming')} className="text-sm font-semibold text-primary hover:text-primary-dark transition-colors">
                Xem tất cả →
              </button>
            </div>

            {errors.events ? (
              <WidgetError message="Không tải được sự kiện sắp tới." onRetry={() => currentFamily && loadEvents(currentFamily.id)} />
            ) : events.length === 0 ? (
              <Card padding="lg" className="text-center">
                <p className="text-sm font-medium text-muted py-6">Không có sự kiện sắp tới nào</p>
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
          <section className="space-y-[26px]">
            <h2 className="text-lg font-semibold text-ink leading-tight">
              Thành viên {errors.members ? '(—)' : `(${members.length})`}
            </h2>
            {errors.members ? (
              <WidgetError message="Không tải được danh sách thành viên." onRetry={() => currentFamily && loadMembers(currentFamily.id)} />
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
                      <p className="text-xs font-medium text-ink-soft">{m.role === 'elder' ? 'Ông bà' : m.role === 'admin' ? 'Quản trị gia đình' : 'Thành viên'}</p>
                    </div>
                  </button>
                ))}
                <button
                  onClick={() => navigate('/family-group')}
                  className="w-full rounded-full border border-dashed border-primary text-primary text-xs font-semibold py-2.5 hover:bg-primary-light transition-colors"
                >
                  {members.length > 3 ? `Xem tất cả ${members.length} thành viên` : 'Thêm thành viên'}
                </button>
              </Card>
            )}
          </section>
        </div>

        {/* Nhiệm vụ hôm nay của Ông/Bà — bản sao của section cùng tên ở RightPanel (JSX phía dưới),
            CHỈ hiện dưới breakpoint `xl` (`xl:hidden`) vì RightPanel tự ẩn hoàn toàn dưới `xl`
            (Layout.tsx: "hidden xl:flex") — trước đây nhắc thuốc Ông/Bà hoàn toàn biến mất, không
            còn dấu vết gì, trên mọi màn hình hẹp hơn desktop rộng (laptop 13"-14" phổ biến cũng dưới
            1280px). Bug thật phát hiện khi rà soát theo góp ý ChatGPT ("Ông bà chưa ghi nhận sức khỏe
            hôm nay" nên luôn thấy được ở Trang chủ, không phải tuỳ độ rộng cửa sổ trình duyệt). */}
        {pendingTasks.length > 0 && (
          <Card padding="lg" className="xl:hidden space-y-4">
            <h2 className="text-lg font-semibold text-ink leading-tight">Nhiệm vụ hôm nay{elderMember ? ` · ${elderMember.name}` : ''}</h2>
            <div className="space-y-3">
              {pendingTasks.map(task => (
                <button
                  type="button"
                  key={task.id}
                  onClick={() => navigate(`/health/medications?user_id=${elderUserId}`)}
                  className="w-full flex items-center gap-3 text-left group"
                >
                  <span className={`w-[18px] h-[18px] rounded-[4px] flex-shrink-0 border-2 ${task.status === 'missed' ? 'border-danger' : 'border-primary'}`} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink truncate group-hover:text-primary transition-colors">{task.medication_name}</p>
                    <p className="text-xs font-medium text-ink-soft mt-0.5">
                      {task.scheduled_time}{task.dosage ? ` · ${task.dosage}` : ''}{task.status === 'missed' && ' · Đã trễ giờ'}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </Card>
        )}

        {/* Nhắc bằng giọng nói hôm nay */}
        {currentFamily && <VoiceReminderCard familyId={currentFamily.id} />}

        {/* Thao tác nhanh — 4 ô 203×146, bo 23px, ô icon 56×56 hồng đào bo 10px */}
        <section className="space-y-[26px]">
          <h2 className="text-lg font-semibold text-ink leading-tight">Thao tác nhanh</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-[15px]">
            {QUICK_ACTIONS.map(a => (
              <button
                key={a.to}
                onClick={() => navigate(a.to)}
                className="group bg-surface rounded-3xl shadow-card min-h-[146px] flex flex-col items-center justify-center gap-[18px] hover-lift cursor-pointer text-center px-2"
              >
                <span className="w-14 h-14 rounded-[10px] bg-primary-light text-primary flex items-center justify-center transition-colors group-hover:bg-primary group-hover:text-white">
                  <Icon name={a.icon} size={32} />
                </span>
                <span className="text-base font-semibold text-ink leading-tight">{a.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Kỷ niệm mới nhất */}
        {latestMemory && (
          <button
            onClick={() => navigate(`/memories/${latestMemory.id}`)}
            className="group w-full -mt-3 flex items-center gap-5 md:gap-6 bg-surface rounded-3xl shadow-card px-5 md:px-[29px] py-4 md:py-[20px] hover-lift text-left"
          >
            <LazyImage
              src={latestMemory.cover_photo_url}
              wrapperClassName="w-[63px] h-[60px] rounded-[8.5px] flex-shrink-0 border border-primary"
              imgClassName="object-cover"
              fallback={<div className="w-[63px] h-[60px] rounded-[8.5px] bg-primary-light text-primary flex items-center justify-center"><Icon name="images" size={26} /></div>}
            />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink leading-4">Kỷ niệm mới nhất</p>
              <p className="text-lg md:text-[22px] font-semibold text-ink truncate leading-[26px] mt-[13px] group-hover:text-primary transition-colors">{latestMemory.title}</p>
              <p className="text-sm text-ink-soft mt-1.5 truncate leading-[19px]">
                {new Date(latestMemory.event_date).toLocaleDateString('vi-VN')}
                <span className="mx-2 opacity-60">|</span>{latestMemory.photo_count} ảnh
              </p>
            </div>
            <span className="text-primary font-semibold text-sm flex-shrink-0 flex items-center gap-1.5">Xem <Icon name="arrow-right" size={16} weight="bold" /></span>
          </button>
        )}

        {/* Ngày này năm xưa — ngay sau kỷ niệm mới nhất (hỏi lại ChatGPT: cùng lớp "cảm xúc/kỷ niệm",
            nên đứng cạnh kỷ niệm mới nhất thay vì cuối trang cạnh các thẻ tổng hợp/thông tin nền). */}
        {currentFamily && <OnThisDayCard familyId={currentFamily.id} />}

        {/* Kết nối — lời chúc mới nhận (E2, Giai đoạn E) */}
        {recentGreeting && (
          <button
            onClick={() => navigate('/greetings')}
            className="group w-full flex items-center gap-5 md:gap-6 bg-surface rounded-3xl shadow-card px-5 md:px-[29px] py-4 md:py-[20px] hover-lift text-left"
          >
            <Avatar src={recentGreeting.sender.avatar_url} name={recentGreeting.sender.name} size="lg" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink leading-4">
                Kết nối{unreadGreetingCount > 0 ? ` · ${unreadGreetingCount} lời chúc chưa đọc` : ''}
              </p>
              <p className="text-lg md:text-[22px] font-semibold text-ink truncate leading-[26px] mt-[13px] group-hover:text-primary transition-colors">
                {recentGreeting.sender.name} vừa gửi lời chúc
              </p>
              <p className="text-sm text-ink-soft mt-1.5 truncate leading-[19px]">{recentGreeting.content}</p>
            </div>
            <span className="text-primary font-semibold text-sm flex-shrink-0 flex items-center gap-1.5">Xem <Icon name="arrow-right" size={16} weight="bold" /></span>
          </button>
        )}

        {/* Dòng họ (ADR-0013) */}
        {groupSummary && (
          <button
            onClick={() => navigate('/family-group')}
            className="group w-full flex items-center gap-5 md:gap-6 bg-surface rounded-3xl shadow-card px-5 md:px-[29px] py-4 md:py-[20px] hover-lift text-left"
          >
            <span className="w-14 h-14 rounded-[10px] bg-primary-light text-primary flex items-center justify-center flex-shrink-0">
              <Icon name="users" size={26} />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink leading-4">Dòng họ</p>
              <p className="text-lg md:text-[22px] font-semibold text-ink truncate leading-[26px] mt-[13px] group-hover:text-primary transition-colors">
                {groupSummary.family_count} nhánh · {groupSummary.member_count} thành viên
              </p>
            </div>
            <span className="text-primary font-semibold text-sm flex-shrink-0 flex items-center gap-1.5">Xem <Icon name="arrow-right" size={16} weight="bold" /></span>
          </button>
        )}
      </div>

      {/* Panel phải: người thân nổi bật (Ông/Bà), thành tích hôm nay, nhiệm vụ, dung lượng */}
      <RightPanel>
        <div className="pt-[37px]">
          <div className="flex flex-col items-center text-center">
            <div className="w-[130px] h-[130px] rounded-[15px] bg-primary text-primary-light flex items-center justify-center overflow-hidden">
              {(panelPerson?.avatar_url ?? user?.avatar_url)
                ? <img src={(panelPerson?.avatar_url ?? user?.avatar_url) as string} alt="" className="w-full h-full object-cover" />
                : <Icon name="user" size={56} weight="fill" />}
            </div>
            <p className="mt-[26px] text-xl font-semibold text-ink leading-[26px]">{panelPerson?.name ?? user?.name ?? 'Người dùng'}</p>
            <p className="mt-[14px] text-sm font-medium text-primary leading-[19px]">{panelPerson ? 'Ông bà' : 'Con cháu'}</p>
            {panelPerson && (
              <button type="button" onClick={() => navigate('/elder-care')} className="mt-4 text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-dark">
                Xem ông bà hôm nay thế nào →
              </button>
            )}
          </div>

          {panelPerson && elderHealth && (elderHealth.height_cm != null || elderHealth.weight_kg != null) && (
            <div className="mt-[44px] flex items-stretch justify-center divide-x divide-primary-mid">
              {elderHealth.height_cm != null && (
                <div className="flex-1 text-center px-2">
                  <p className="text-[13px] font-medium text-ink leading-4">{elderHealth.height_cm} cm</p>
                  <p className="text-xs font-medium text-primary mt-[17px] leading-4">Chiều cao</p>
                </div>
              )}
              {elderHealth.weight_kg != null && (
                <div className="flex-1 text-center px-2">
                  <p className="text-[13px] font-medium text-ink leading-4">{elderHealth.weight_kg} kg</p>
                  <p className="text-xs font-medium text-primary mt-[17px] leading-4">Cân nặng</p>
                </div>
              )}
            </div>
          )}

          {panelPerson && elderHealth && (
            <div className="mt-[54px]">
              <h3 className="text-xl font-semibold text-ink leading-6">Thành tích hôm nay</h3>
              <div className="mt-9 space-y-[56px]">
                <PanelBar label="Bước chân" value={elderHealth.steps} goal={elderHealth.step_goal} unit="" />
                <PanelBar label="Uống nước" value={elderHealth.water_intake_ml} goal={elderHealth.water_goal_ml} unit="ml" />
              </div>
            </div>
          )}

          {/* Nhiệm vụ hôm nay — CHỈ để Con cháu biết mà nhắc bằng lời/điện thoại, không có nút tích
              hoàn thành hộ (xem ghi chú ở khai báo pendingTasks phía trên). Bấm vào để đi thẳng
              tới màn Quản lý thuốc — nơi ĐÚNG người (Ông/Bà) mới tự đánh dấu đã uống được. */}
          {pendingTasks.length > 0 && (
            <div className="mt-[62px]">
              <h3 className="text-xl font-semibold text-ink leading-6">Nhiệm vụ</h3>
              <div className="mt-6 space-y-4">
                {pendingTasks.map(task => (
                  <button
                    type="button"
                    key={task.id}
                    onClick={() => navigate(`/health/medications?user_id=${elderUserId}`)}
                    className="w-full flex items-center gap-3 text-left group"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-base font-semibold text-ink truncate leading-[22px] group-hover:text-primary transition-colors">{task.medication_name}</p>
                      <p className="text-xs font-medium text-primary mt-[7px] leading-4">
                        {task.scheduled_time}{task.dosage ? ` | ${task.dosage}` : ''}
                        {task.status === 'missed' && ' | Đã trễ giờ'}
                      </p>
                    </div>
                    <span
                      className={`w-[21px] h-[21px] rounded-[4px] flex-shrink-0 border-2 ${task.status === 'missed' ? 'border-danger' : 'border-primary'}`}
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Dung lượng lưu trữ */}
          <div className="mt-[56px]">
            <h3 className="text-xl font-semibold text-ink leading-6 mb-5">Dung lượng</h3>
            {errors.sub ? (
              <WidgetError message="Không tải được thông tin gói/dung lượng." onRetry={() => currentFamily && loadSub(currentFamily.id)} />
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
                <button onClick={() => navigate('/subscription')} className="text-xs font-semibold text-primary hover:text-primary-dark transition-colors">
                  Nâng cấp gói →
                </button>
              </div>
            )}
          </div>
        </div>
      </RightPanel>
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

// Family Dashboard widget — tổng hợp trạng thái gia đình trong 1 thẻ
function FamilyDashboardWidget({ dashboard, onNavigate }: { dashboard: import('../../services/familyService').FamilyDashboard; onNavigate: (to: string) => void }) {
  const { elder, medication_today: med, upcoming_event: evt } = dashboard
  const statusMap = { healthy: { label: 'Báo khỏe', icon: 'heart' as const, cls: 'text-success bg-success/10' }, tired: { label: 'Báo hơi mệt', icon: 'warning' as const, cls: 'text-warning bg-warning/10' }, call_me: { label: 'Muốn được gọi', icon: 'phone' as const, cls: 'text-danger bg-danger/10' } }
  const status = elder?.health_status ? statusMap[elder.health_status] : null
  const when = statusWhen(elder?.health_status_at ?? null)
  const medPct = med.total > 0 ? Math.round((med.taken / med.total) * 100) : null

  return (
    <button type="button" onClick={() => onNavigate('/elder-care')} className="w-full text-left bg-surface border border-border rounded-3xl shadow-card px-5 py-4 space-y-3 hover:brightness-[0.97] transition-all">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-widest text-ink-soft">Gia đình hôm nay</span>
        <span className="text-xs font-semibold text-primary">Xem chi tiết →</span>
      </div>
      <div className="flex items-center gap-3">
        <span className={`rounded-2xl p-2.5 flex-shrink-0 ${status ? status.cls : 'text-ink-faint bg-border/30'}`}>
          <Icon name={status ? status.icon : 'user'} size={20} weight="fill" />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-base font-bold text-ink truncate">{elder?.name}</p>
          <p className="text-sm text-ink-soft">
            {status ? `${status.label}${when ? ` — ${when}` : ''}` : 'Chưa báo trạng thái hôm nay'}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 pt-1 border-t border-border">
        <div>
          <p className="text-xs font-semibold text-ink-soft mb-1">Thuốc hôm nay</p>
          {med.total > 0 ? (
            <div className="space-y-1">
              {/* Màu phụ thuộc cả missed, không chỉ pending — tô xanh khi KHÔNG có missed VÀ KHÔNG có pending (F-005) */}
              <p className={`text-sm font-bold ${(med.missed ?? 0) > 0 ? 'text-danger' : med.pending > 0 ? 'text-warning' : 'text-success'}`}>
                {med.taken}/{med.total} liều đã xác nhận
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
          <p className="text-xs font-semibold text-ink-soft mb-1">Sự kiện sắp tới</p>
          {evt ? (
            <div>
              <p className="text-sm font-bold text-ink truncate">{evt.title}</p>
              <p className="text-xs text-ink-soft">{evt.days_until === 0 ? 'Hôm nay!' : `${evt.days_until} ngày nữa`}</p>
            </div>
          ) : <p className="text-sm text-ink-faint">Không có sự kiện</p>}
        </div>
      </div>
    </button>
  )
}

// Thanh tiến độ trong panel phải (Figma): nhãn trái, số liệu cam phải, thanh 8px bo 4px — track cam 20%.
function PanelBar({ label, value, goal, unit }: { label: string; value: number; goal: number; unit: string }) {
  const percent = goal > 0 ? Math.min(Math.round((value / goal) * 100), 100) : 0
  return (
    <div>
      <div className="flex items-baseline justify-between mb-[17px]">
        <p className="text-base font-semibold text-ink leading-[22px]">{label}</p>
        <p className="text-xs font-medium text-primary leading-4">{value}{unit} / {goal}{unit}</p>
      </div>
      <div className="w-full bg-primary/20 rounded-full h-2 overflow-hidden">
        <div className="h-2 w-full origin-left rounded-full bg-primary transition-transform duration-500" style={{ transform: `scaleX(${percent / 100})` }} />
      </div>
    </div>
  )
}
