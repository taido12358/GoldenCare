import React, { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useGreetingUnreadStore } from '../../store/useGreetingUnreadStore'
import { Button } from '../../components/Button'
import { StateEmpty, StateError } from '../../components/StateBlocks'
import { Skeleton, SkeletonText } from '../../components/Skeleton'
import { EngagementInsightCard } from '../../components/EngagementInsightCard'
import { VoiceReminderCard } from '../../components/VoiceReminderCard'
import { OnThisDayCard } from '../../components/OnThisDayCard'
import { OnboardingTour, hasSeenOnboardingTour } from '../../components/OnboardingTour'
import { GettingStartedChecklist, hasGettingStartedDismissed } from '../../components/GettingStartedChecklist'
import { Icon } from '../../components/Icon'
import { Avatar } from '../../components/Avatar'
import { CountUp } from '../../components/CountUp'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { calendarService, CalendarEvent } from '../../services/calendarService'
import { subscriptionService, Subscription } from '../../services/subscriptionService'
import { familyService, FamilyDashboard, FamilyMember } from '../../services/familyService'
import { memoryService, Memory } from '../../services/memoryService'
import { familyGroupService } from '../../services/familyGroupService'
import { healthService } from '../../services/healthService'
import { useHomeTasks } from '../../hooks/useHomeTasks'
import { TodayTasks } from '../../components/TodayTasks'
import { greetingService, Greeting } from '../../services/greetingService'
import { useCachedState } from '../../hooks/useCachedState'
import { cacheGet, cacheSet } from '../../utils/pageCache'
import { solarToLunar, getCanChiYear } from '../../utils/lunarCalendar'
import { toast } from '../../store/useToastStore'
import { EVENT_TYPES, PLANS } from '../../config/constants'
import type { PlanId } from '../../config/constants'

function formatBytes(bytes: number) {
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(0)} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`
}

/**
 * Trang chủ Con cháu — hợp đồng (Phụ lục 1 A.3) yêu cầu "làm lại hoàn toàn": bỏ dashboard tĩnh, thay bằng feed
 * cuộn "Hôm nay của gia đình", mỗi thẻ có nút hành động trực tiếp. Bố cục theo thiết kế `04 · Trang chủ & 2 vai`.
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
  const [memoryTotal, setMemoryTotal] = useCachedState<number>(`home:memtotal:${fid}`, 0)
  const [loading, setLoading] = useState(() => cacheGet(`home:loaded:${fid}`) === undefined)
  const [showTour, setShowTour] = useState(() => !hasSeenOnboardingTour())
  const [showChecklist, setShowChecklist] = useState(() => !hasGettingStartedDismissed())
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
      .then(r => { setLatestMemory(r.data.data.memories[0] ?? null); setMemoryTotal(r.data.data.pagination.total) })
      .catch(() => setErrors(e => ({...e, memory: true})))
  }, [setLatestMemory, setMemoryTotal])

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

  const elderMember = members.find(m => m.role === 'elder') ?? null
  const elderUserId = elderMember?.user_id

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

  const [memberFilter, setMemberFilter] = useState<'all' | 'elder' | 'young'>('all')

  // "Thả tim" ngay trên thẻ Lời chúc mới nhận — cập nhật lạc quan, lỗi thì hoàn lại.
  const reactHeart = async () => {
    if (!recentGreeting || recentGreeting.reaction === 'heart') return
    const before = recentGreeting
    setRecentGreeting({ ...recentGreeting, reaction: 'heart' })
    try {
      await greetingService.react(recentGreeting.id, 'heart')
    } catch {
      setRecentGreeting(before)
      toast.error('Chưa thả tim được, bạn thử lại nhé.')
    }
  }

  if (isElder) return null

  if (loading) return <HomeSkeleton />

  // Cả 4 nguồn chính đều lỗi → một khối lỗi chung có nút Thử lại (không hiện mã lỗi kỹ thuật).
  if (errors.events && errors.sub && errors.members && errors.memory) {
    return (
      <div className="max-w-[1176px] mx-auto px-4 md:px-8 py-8">
        <StateError onRetry={() => window.location.reload()} />
      </div>
    )
  }

  const planId = (currentFamily?.subscription_plan ?? 'free') as PlanId
  const plan = PLANS[planId] ?? PLANS.free
  const storagePercent = sub ? Math.round((sub.storage_used_bytes / sub.storage_limit_bytes) * 100) : 0

  const now = new Date()
  const lunar = solarToLunar(now.getFullYear(), now.getMonth() + 1, now.getDate())
  const solarText = now.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const lunarText = `${lunar.lunarDay} tháng ${lunar.lunarMonth}${lunar.isLeapMonth ? ' nhuận' : ''} năm ${getCanChiYear(lunar.lunarYear)}`
  const hour = now.getHours()
  const greeting = hour < 11 ? 'Chào buổi sáng' : hour < 14 ? 'Chào buổi trưa' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối'
  const firstName = user?.name?.trim().split(/\s+/).pop() ?? 'bạn'
  const isAdmin = currentFamily?.my_role === 'admin'

  const filteredMembers = members.filter(m =>
    memberFilter === 'all' ? true : memberFilter === 'elder' ? m.role === 'elder' : m.role !== 'elder',
  )

  // Thiết kế `04 · Trang chủ & 2 vai` → "Trang chủ Con cháu" + dac-ta-man-trong-yeu.md mục 1:
  // feed "Hôm nay của gia đình", mỗi thẻ có nút hành động trực tiếp.
  return (
    <>
      <OnboardingTour open={showTour} onDone={() => setShowTour(false)} />
      <div className="max-w-[1176px] mx-auto px-4 md:px-8 py-6 md:py-7 space-y-6">
        {/* Banner hero */}
        <section className="bg-figma-gradient rounded-4xl px-6 md:px-9 py-6 text-white flex flex-col lg:flex-row lg:items-center gap-6 lg:gap-7 animate-fade-in">
          <div className="flex-1 min-w-0 space-y-3">
            <p className="text-sm font-bold"><span className="capitalize">{solarText}</span> · {lunarText}</p>
            <h1 className="font-display text-[28px] md:text-[36px] font-extrabold leading-tight break-words">{greeting}, {firstName}</h1>
            {events.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {events.slice(0, 3).map((ev, i) => (
                  <li key={ev.id} className="animate-scale-in" style={{ animationDelay: `${200 + i * 50}ms`, opacity: 0 }}>
                    <button
                      type="button"
                      onClick={() => navigate(`/calendar/event/${ev.id}`)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/50 bg-white/15 text-xs font-bold hover:bg-white/25 hover:-translate-y-0.5 transition-transform duration-150"
                    >
                      <Icon name={EVENT_TYPES[ev.event_type]?.iconName ?? 'calendar'} size={16} />
                      {ev.title} · {ev.days_until === 0 ? 'hôm nay' : `còn ${ev.days_until} ngày`}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <dl className="grid grid-cols-3 gap-2 lg:w-[300px] flex-shrink-0">
            <HeroStat value={errors.members ? '—' : members.length} label="Thành viên" />
            <HeroStat value={errors.events ? '—' : events.length} label="Sự kiện sắp tới" />
            <HeroStat value={errors.memory ? '—' : memoryTotal} label="Kỷ niệm đã lưu" />
          </dl>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
          {/* Cột trái — feed */}
          <div className="space-y-5 min-w-0 animate-slide-up" style={{ animationDelay: '80ms', opacity: 0 }}>
            <FeedCard
              title="Cần bạn hôm nay"
              aside={homeTasks.tasks.length > 0 && (
                <span className="px-3 py-1 rounded-full bg-danger-light text-danger text-xs font-bold">Còn {homeTasks.tasks.length} việc</span>
              )}
            >
              <TodayTasks state={homeTasks} variant="card" />
              <p className="text-xs font-semibold text-ink-soft">
                Thuốc do chính ông bà bấm “đã uống” trên máy của mình. Bạn tích ô vuông để báo cả nhà là mình đã nhắc rồi.
              </p>
            </FeedCard>

            <FeedCard
              title="Gia đình mình hôm nay"
              aside={
                <div className="flex gap-1.5" role="tablist" aria-label="Lọc thành viên">
                  {([['all', 'Tất cả'], ['elder', 'Ông bà'], ['young', 'Con cháu']] as const).map(([k, label], ki) => (
                    <button
                      key={k}
                      role="tab"
                      aria-selected={memberFilter === k}
                      onClick={() => setMemberFilter(k)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all duration-200 animate-scale-in hover:-translate-y-0.5 ${memberFilter === k ? 'bg-primary text-on-primary btn-3d [--lip:rgb(var(--color-primary-lip))]' : 'bg-primary-light text-primary-dark hover:brightness-95 hover:shadow-sm'}`}
                      style={{ animationDelay: `${ki * 40}ms`, opacity: 0 }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              }
            >
              {errors.members ? (
                <StateError title="Chưa tải được danh sách" message="Bấm Thử lại, nếu vẫn không được thì mở lại sau ít phút." onRetry={() => currentFamily && loadMembers(currentFamily.id)} className="!border-0 !py-4" />
              ) : filteredMembers.length === 0 ? (
                <StateEmpty
                  icon="users"
                  title={memberFilter === 'elder' ? 'Chưa có ông bà trong nhà' : 'Chưa có ai ở đây'}
                  message={memberFilter === 'elder' ? 'Tạo tài khoản cho ông bà bằng mã QR — ông bà không cần nhớ mật khẩu.' : 'Mời người thân vào nhà bằng mã mời 6 ký tự.'}
                  actionLabel={memberFilter === 'elder' ? 'Thêm ông bà' : 'Mời người thân'}
                  onAction={() => navigate(memberFilter === 'elder' ? '/family-group/add-elder' : '/family-group')}
                  className="!border-0 !py-4"
                />
              ) : (
                <ul className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                  {filteredMembers.map((m, i) => (
                    <li key={m.id} className="animate-slide-up" style={{ animationDelay: `${i * 30}ms`, opacity: 0 }}>
                      <MemberTile member={m} dashboard={dashboard} onOpen={() => navigate(`/family-group/members/${m.user_id}`)} />
                    </li>
                  ))}
                </ul>
              )}
            </FeedCard>

            {currentFamily && <OnThisDayCard familyId={currentFamily.id} />}

            {recentGreeting && (
              <FeedCard
                title="Lời chúc mới nhận"
                aside={
                  <span className="flex items-center gap-3">
                    {unreadGreetingCount > 0 && <span className="px-2.5 py-0.5 rounded-full bg-primary-light text-xs font-bold text-primary-dark">{unreadGreetingCount} chưa đọc</span>}
                    <Link to="/greetings" className="text-sm font-bold text-primary-dark hover:underline">Mở trò chuyện</Link>
                  </span>
                }
              >
                <div className="flex gap-3">
                  <Avatar src={recentGreeting.sender.avatar_url} name={recentGreeting.sender.name} size="md" />
                  <div className="flex-1 min-w-0 space-y-2">
                    <p className="text-sm">
                      <span className="font-bold text-ink">{recentGreeting.sender.name}</span>{' '}
                      <span className="text-xs text-ink-soft">{timeAgo(recentGreeting.created_at)}</span>
                    </p>
                    <p className="text-[15px] text-ink leading-relaxed">“{recentGreeting.content}”</p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={reactHeart}
                        disabled={recentGreeting.reaction === 'heart'}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary-light text-xs font-bold text-primary-dark hover:brightness-95 disabled:opacity-70"
                      >
                        <Icon name="heart" size={16} weight={recentGreeting.reaction === 'heart' ? 'fill' : 'regular'} />
                        {recentGreeting.reaction === 'heart' ? 'Đã thả tim' : 'Thả tim'}
                      </button>
                      <Link to={`/greetings/${recentGreeting.sender.id}`} className="px-4 py-2 rounded-full border-2 border-primary text-xs font-bold text-primary-dark hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
                        Trả lời
                      </Link>
                    </div>
                  </div>
                </div>
              </FeedCard>
            )}

            <FeedCard title="Sắp tới trong nhà" aside={<Link to="/calendar" className="text-sm font-bold text-primary-dark hover:underline">Mở lịch</Link>}>
              {errors.events ? (
                <StateError title="Chưa tải được sự kiện" message="Bấm Thử lại, nếu vẫn không được thì mở lại sau ít phút." onRetry={() => currentFamily && loadEvents(currentFamily.id)} className="!border-0 !py-4" />
              ) : events.length === 0 ? (
                <StateEmpty
                  icon="calendar"
                  title="Chưa có ngày đặc biệt nào sắp tới"
                  message="Thêm ngày giỗ, sinh nhật — ứng dụng tự nhắc cả nhà trước nhiều ngày."
                  actionLabel="Thêm ngày đặc biệt"
                  onAction={() => navigate('/calendar/add')}
                  className="!border-0 !py-4"
                />
              ) : (
                <ul className="space-y-3">
                  {events.slice(0, 4).map((ev, i) => <UpcomingRow key={ev.id} ev={ev} onOpen={() => navigate(`/calendar/event/${ev.id}`)} style={{ animationDelay: `${i * 35}ms` }} />)}
                </ul>
              )}
            </FeedCard>

            {isAdmin && currentFamily && <EngagementInsightCard familyId={currentFamily.id} />}
          </div>

          {/* Cột phải — ở 768 thành lưới 2 cột dưới feed (Figma `Trang chủ Con cháu — Tablet 768`) */}
          <div className="space-y-5 md:space-y-0 md:grid md:grid-cols-2 md:gap-5 md:items-start lg:block lg:space-y-5 min-w-0 animate-slide-up" style={{ animationDelay: '140ms', opacity: 0 }}>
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

            {currentFamily && <VoiceReminderCard familyId={currentFamily.id} />}

            {/* Dung lượng — trang này chỉ con cháu/phụ huynh vào được (RequireNotElder) và đã return null với ông bà ở trên. */}
            <FeedCard title="Dung lượng gia đình">
              {errors.sub ? (
                <StateError title="Chưa tải được dung lượng" message="Bấm Thử lại sau ít phút." onRetry={() => currentFamily && loadSub(currentFamily.id)} className="!border-0 !py-2 !px-0" />
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-ink-soft">{sub ? `${formatBytes(sub.storage_used_bytes)} đã dùng trên ${plan.storageGb} GB` : `Gói ${plan.label} · ${plan.storageGb} GB`}</span>
                    <span className="font-bold text-primary-dark">{storagePercent}%</span>
                  </div>
                  <div className="h-2 bg-primary-light rounded-full overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={storagePercent} aria-label="Dung lượng đã dùng">
                    <div className={`h-full rounded-full ${storagePercent > 90 ? 'bg-danger' : 'bg-primary'}`} style={{ width: `${Math.min(storagePercent, 100)}%` }} />
                  </div>
                  {/* Ràng buộc (iii): không bao giờ gợi ý ảnh bị xoá. */}
                  <p className="text-xs text-ink-soft">Hết dung lượng chỉ khoá việc tải ảnh mới — ảnh cũ vẫn còn nguyên.</p>
                  <Button variant="outline" size="sm" className="w-full" onClick={() => navigate('/subscription')}>Xem các gói</Button>
                </div>
              )}
            </FeedCard>

            {groupSummary && (
              <FeedCard title="Dòng họ">
                <dl className="grid grid-cols-2 gap-2">
                  <div className="rounded-2xl bg-warm-50 py-3 text-center flex flex-col-reverse">
                    <dt className="text-xs text-ink-soft">Nhánh</dt>
                    <dd className="text-xl font-extrabold text-primary-dark">{groupSummary.family_count}</dd>
                  </div>
                  <div className="rounded-2xl bg-warm-50 py-3 text-center flex flex-col-reverse">
                    <dt className="text-xs text-ink-soft">Người</dt>
                    <dd className="text-xl font-extrabold text-primary-dark">{groupSummary.member_count}</dd>
                  </div>
                </dl>
                <Button variant="ghost" size="sm" className="w-full" onClick={() => navigate('/family-tree')}>Mở cây gia phả</Button>
              </FeedCard>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

/** Thẻ của feed: trắng bo 24, tiêu đề 18 ExtraBold + phần phụ bên phải. */
function FeedCard({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="bg-surface border border-border rounded-3xl p-5 md:p-6 space-y-4 animate-scale-in" style={{ opacity: 0 }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-extrabold text-ink leading-tight">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

function HeroStat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="rounded-2.5xl bg-white/20 px-2 py-3 text-center flex flex-col-reverse gap-0.5">
      <dt className="text-[11px] font-semibold leading-tight">{label}</dt>
      <dd className="font-display text-[22px] font-bold leading-none">{typeof value === 'number' ? <CountUp value={value} from={0} durationMs={900} /> : value}</dd>
    </div>
  )
}

/** Ô thành viên trong "Gia đình mình hôm nay". Số liệu sức khoẻ chỉ hiện khi ông bà đã chia sẻ (có trong dashboard). */
function MemberTile({ member, dashboard, onOpen }: { member: FamilyMember; dashboard: FamilyDashboard | null; onOpen: () => void }) {
  const isElderMember = member.role === 'elder'
  const health = isElderMember && dashboard?.elder?.user_id === member.user_id ? dashboard : null
  const recentlyActive = !!member.last_active_at && Date.now() - new Date(member.last_active_at).getTime() < 15 * 60 * 1000
  return (
    <button type="button" onClick={onOpen} className="w-full h-full rounded-3xl bg-warm-50 border border-border px-3 py-4 flex flex-col items-center gap-2 text-center hover:border-primary hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
      <span className="relative">
        <Avatar src={member.avatar_url} name={member.name} size="xl" />
        {recentlyActive && <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-sage border-2 border-surface" aria-label="Đang dùng ứng dụng" />}
      </span>
      <span className="text-sm font-bold text-ink leading-tight">{member.name || 'Thành viên'}</span>
      <span className="px-2.5 py-0.5 rounded-full bg-primary-light text-[11px] font-bold text-primary-dark">
        {isElderMember ? 'Ông bà' : member.role === 'admin' ? 'Quản trị' : 'Thành viên'}
      </span>
      {isElderMember && (
        health ? (
          <span className="text-xs text-ink-soft leading-relaxed">
            Thuốc {health.medication_today.taken}/{health.medication_today.total} liều
          </span>
        ) : member.share_health === false ? (
          <span className="text-xs text-ink-soft">Chưa chia sẻ sức khoẻ</span>
        ) : null
      )}
    </button>
  )
}

/** Hàng "Sắp tới trong nhà": ô ngày dương + âm (ràng buộc iv), tiêu đề, nút "Thêm việc cần làm". */
function UpcomingRow({ ev, onOpen, style }: { ev: CalendarEvent; onOpen: () => void; style?: React.CSSProperties }) {
  const d = new Date(`${ev.solar_date.slice(0, 10)}T00:00:00`)
  const lunarLabel = `${String(ev.lunar_day).padStart(2, '0')}/${ev.lunar_month}${ev.is_leap_month ? 'N' : ''} âm`
  const lunarRecurring = ev.recurrence === 'lunar_yearly'
  return (
    <li className="flex items-center gap-4 rounded-3xl bg-warm-50 px-3 py-3 animate-slide-up hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" style={{ opacity: 0, ...style }}>
      <span className="flex-shrink-0 w-14 rounded-2xl bg-surface border border-border py-1.5 text-center">
        <span className="block text-lg font-extrabold text-ink leading-none">{d.getDate()}</span>
        <span className="block text-[10px] text-ink-soft">Th {d.getMonth() + 1}</span>
        <span className="block text-[10px] font-bold text-primary-dark">{lunarLabel}</span>
      </span>
      <button type="button" onClick={onOpen} className="flex-1 min-w-0 text-left">
        <span className="block text-[15px] font-bold text-ink truncate">{ev.title}</span>
        <span className="block text-xs text-ink-soft">
          {lunarRecurring ? 'Lặp hằng năm theo âm lịch' : 'Dương lịch'} · {ev.days_until === 0 ? 'hôm nay' : `còn ${ev.days_until} ngày`}
        </span>
      </button>
      <button type="button" onClick={onOpen} className="hidden sm:inline-flex flex-shrink-0 px-4 py-2 rounded-full border-2 border-primary bg-surface text-xs font-bold text-primary-dark hover:bg-primary-light hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
        Thêm việc cần làm
      </button>
    </li>
  )
}

/** Trạng thái "Đang tải": giữ bố cục thật, thay chữ bằng thanh xám bo 8px. */
function HomeSkeleton() {
  return (
    <div className="max-w-[1176px] mx-auto px-4 md:px-8 py-6 md:py-7 space-y-6" aria-busy="true" aria-label="Đang tải trang chủ">
      <div className="rounded-4xl bg-warm-50 px-6 md:px-9 py-6 space-y-3">
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-7 w-1/3" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-6">
        <div className="space-y-5">
          {[0, 1, 2].map(i => (
            <div key={i} className="bg-surface border border-border rounded-3xl p-6 space-y-3">
              <Skeleton className="h-5 w-40" />
              <SkeletonText lines={3} />
            </div>
          ))}
        </div>
        <div className="space-y-5">
          {[0, 1].map(i => (
            <div key={i} className="bg-surface border border-border rounded-3xl p-6 space-y-3">
              <Skeleton className="h-5 w-32" />
              <SkeletonText lines={2} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function timeAgo(iso: string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return 'vừa xong'
  if (mins < 60) return `${mins} phút trước`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} giờ trước`
  return `${Math.floor(hours / 24)} ngày trước`
}
