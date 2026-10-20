import { useCallback, useEffect, useState, useRef } from 'react'
import { LayoutGroup, motion } from 'framer-motion'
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
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { calendarService, CalendarEvent } from '../../services/calendarService'
import { subscriptionService, Subscription } from '../../services/subscriptionService'
import { familyService, FamilyDashboard, FamilyMember } from '../../services/familyService'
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
import { getAvatarGradient, getNameInitials } from '../../utils/avatarGradient'

function formatBytes(bytes: number) {
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(0)} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`
}

export default function GrandchildHomePage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { currentFamily, members, setMembers, setCurrentFamily } = useFamilyStore()
  const fid = currentFamily?.id ?? ''
  const [events, setEvents] = useCachedState<CalendarEvent[]>(`home:events:${fid}`, [])
  const [sub, setSub] = useCachedState<Subscription | null>(`home:sub:${fid}`, null)
  const [latestMemory, setLatestMemory] = useCachedState<Memory | null>(`home:memory:${fid}`, null)
  const [loading, setLoading] = useState(() => cacheGet(`home:loaded:${fid}`) === undefined)
  const [showTour, setShowTour] = useState(() => !hasSeenOnboardingTour())
  const [showChecklist, setShowChecklist] = useState(() => !hasGettingStartedDismissed())
  const [elderHealth, setElderHealth] = useState<HealthRecord | null>(null)
  const [errors, setErrors] = useState({ events: false, sub: false, members: false, memory: false })

  const loadEvents = useCallback((familyId: string) => {
    setErrors(e => ({ ...e, events: false }))
    return calendarService.getUpcomingEvents(familyId, 14)
      .then(r => setEvents(r.data.data.events))
      .catch(() => setErrors(e => ({ ...e, events: true })))
  }, [setEvents])
  const loadSub = useCallback((familyId: string) => {
    setErrors(e => ({ ...e, sub: false }))
    return subscriptionService.getCurrentSubscription(familyId)
      .then(r => setSub(r.data.data))
      .catch(() => setErrors(e => ({ ...e, sub: true })))
  }, [setSub])
  const loadMembers = useCallback((familyId: string) => {
    setErrors(e => ({ ...e, members: false }))
    return familyService.getMembers(familyId)
      .then(r => setMembers(r.data.data.members))
      .catch(() => setErrors(e => ({ ...e, members: true })))
  }, [setMembers])
  const loadLatestMemory = useCallback((familyId: string) => {
    setErrors(e => ({ ...e, memory: false }))
    return memoryService.getMemories(familyId, 1, 1)
      .then(r => setLatestMemory(r.data.data.memories[0] ?? null))
      .catch(() => setErrors(e => ({ ...e, memory: true })))
  }, [setLatestMemory])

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
  useEffect(() => {
    let alive = true
    if (isElder || !elderUserId) { setElderHealth(null); return }
    const d = new Date()
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    healthService.getRecord(today, elderUserId)
      .then(r => { if (alive) setElderHealth(r.data.data) })
      .catch(() => { if (alive) setElderHealth(null) })
    return () => { alive = false }
  }, [isElder, elderUserId])

  const homeTasks = useHomeTasks(currentFamily?.id, !isElder && !!currentFamily)

  const [hasMedication, setHasMedication] = useState(false)
  useEffect(() => {
    let alive = true
    if (isElder || !elderUserId) { setHasMedication(false); return }
    healthService.getMedications(elderUserId)
      .then(r => { if (alive) setHasMedication(r.data.data.medications.length > 0) })
      .catch(() => { if (alive) setHasMedication(false) })
    return () => { alive = false }
  }, [isElder, elderUserId])

  const [dashboard, setDashboard] = useCachedState<FamilyDashboard | null>(`home:dash:${fid}`, null)
  useEffect(() => {
    let alive = true
    if (isElder || !currentFamily) return
    familyService.getDashboard(currentFamily.id)
      .then(r => { if (alive) setDashboard(r.data.data) })
      .catch(() => {})
    return () => { alive = false }
  }, [isElder, currentFamily, setDashboard])

  const [groupSummary, setGroupSummary] = useCachedState<{ family_count: number; member_count: number } | null>(`home:group:${fid}`, null)
  const [groupId, setGroupId] = useState(currentFamily?.family_group_id)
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
  const [memberTab, setMemberTab] = useState<'all' | 'elder' | 'young'>('all')

  const MEMBER_TABS: { id: 'all' | 'elder' | 'young'; label: string }[] = [
    { id: 'all', label: 'Tất cả' },
    { id: 'elder', label: 'Ông bà' },
    { id: 'young', label: 'Con cháu' },
  ]

  if (isElder) return null
  if (loading) return <PageLoader />

  const planId = (currentFamily?.subscription_plan ?? 'free') as PlanId
  const plan = PLANS[planId] ?? PLANS.free
  const storagePercent = sub ? Math.round((sub.storage_used_bytes / sub.storage_limit_bytes) * 100) : 0

  const QUICK_ACTIONS: { label: string; icon: IconName; to: string; bg: string; text: string; hoverBg: string }[] = [
    { label: 'Ảnh', icon: 'camera', to: '/photos', bg: 'bg-info-light', text: 'text-info', hoverBg: 'group-hover:bg-info' },
    { label: 'Lời chúc', icon: 'mail-heart', to: '/greetings/send', bg: 'bg-danger-light', text: 'text-danger', hoverBg: 'group-hover:bg-danger' },
    { label: 'Sự kiện', icon: 'calendar', to: '/calendar/add', bg: 'bg-sage-light', text: 'text-sage', hoverBg: 'group-hover:bg-sage' },
    { label: 'Thuốc', icon: 'bandaids', to: '/health/medications', bg: 'bg-primary-light', text: 'text-primary', hoverBg: 'group-hover:bg-primary' },
  ]

  const todayStr = new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })
  const firstName = user?.name ?? 'bạn'
  const todayEvents = events.filter(e => e.days_until === 0)

  const filteredMembers = memberTab === 'all' ? members
    : memberTab === 'elder' ? members.filter(m => m.role === 'elder')
    : members.filter(m => m.role !== 'elder')

  return (
    <>
      <OnboardingTour open={showTour} onDone={() => setShowTour(false)} />
      <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-6 space-y-6 animate-slide-up">

        {/* Greeting */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-ink-soft">{currentFamily?.name}</p>
            <h1 className="text-2xl font-extrabold text-ink mt-0.5">Xin chào, {firstName}!</h1>
            <p className="text-sm text-ink-soft mt-0.5 capitalize">{todayStr}</p>
          </div>
          {(todayEvents.length > 0 || unreadGreetingCount > 0) && (
            <button
              onClick={() => navigate(todayEvents.length > 0 ? `/greetings/send?event_id=${todayEvents[0].id}&event_title=${encodeURIComponent(todayEvents[0].title)}` : '/greetings')}
              className="flex-shrink-0 mt-1 flex items-center gap-1.5 px-3 py-1.5 bg-primary text-white text-xs font-bold rounded-full hover:brightness-105 transition-all"
            >
              <Icon name="sparkle" size={12} /> {todayEvents.length + unreadGreetingCount} hôm nay
            </button>
          )}
        </div>

        {/* Quick actions */}
        <section data-tour="quick">
          <motion.div
            className="grid grid-cols-4 gap-3"
            initial="hidden"
            animate="show"
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.0 } } }}
          >
            {QUICK_ACTIONS.map(a => (
              <motion.button
                key={a.to}
                onClick={() => navigate(a.to)}
                variants={{ hidden: { opacity: 0, y: 12, scale: 0.94 }, show: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 380, damping: 26 } } }}
                whileHover={{ y: -3, scale: 1.04, boxShadow: '0 6px 20px rgba(80,30,5,.13)' }}
                whileTap={{ scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                className="group bg-surface rounded-2xl p-3.5 flex flex-col items-center gap-2 border border-border/50 shadow-sm cursor-pointer"
              >
                <span className={`w-11 h-11 rounded-xl ${a.bg} ${a.text} flex items-center justify-center transition-colors ${a.hoverBg} group-hover:text-white`}>
                  <Icon name={a.icon} size={22} />
                </span>
                <span className="text-xs font-semibold text-ink leading-tight">{a.label}</span>
              </motion.button>
            ))}
          </motion.div>
        </section>

        {/* Elder offline alert */}
        {(() => {
          if (!elderMember?.last_active_at) return null
          const days = Math.floor((Date.now() - new Date(elderMember.last_active_at).getTime()) / 86400000)
          if (days < 2) return null
          return (
            <button type="button" onClick={() => navigate('/elder-care')}
              className="w-full flex items-center gap-4 px-5 py-4 rounded-3xl bg-warning/10 border border-warning/30 text-left hover:bg-warning/20 transition-colors">
              <Icon name="warning" size={22} className="text-warning flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-ink">{elderMember.name} chưa mở ứng dụng {days > 1 ? `${days} ngày` : 'hôm nay'}</p>
                <p className="text-xs font-medium text-ink-soft mt-0.5">Bấm để xem và nhắn hỏi thăm</p>
              </div>
              <Icon name="arrow-right" size={16} className="text-warning flex-shrink-0" />
            </button>
          )
        })()}

        {/* Elder status dashboard */}
        {dashboard?.elder && <FamilyDashboardWidget dashboard={dashboard} onNavigate={navigate} />}

        {/* Today tasks */}
        <Card padding="lg" className="space-y-3 border-l-[3px] border-l-primary" aria-label="Việc hôm nay">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-ink">Việc hôm nay</h2>
            {homeTasks.tasks.length > 0 && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-primary text-white text-xs font-extrabold">
                {homeTasks.tasks.length} việc
              </span>
            )}
          </div>
          <TodayTasks state={homeTasks} variant="card" />
        </Card>

        {/* Member cards hero */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-extrabold text-ink">
              Cả nhà {errors.members ? '' : `(${members.length})`}
            </h2>
            <button onClick={() => navigate('/family-group')} className="text-sm font-semibold text-primary hover:text-primary-dark transition-colors">
              Xem tất cả →
            </button>
          </div>
          <LayoutGroup id="member-tabs">
            <div className="flex gap-1.5 mb-4">
              {MEMBER_TABS.map(tab => (
                <button key={tab.id} onClick={() => setMemberTab(tab.id)}
                  className={`relative px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${memberTab === tab.id ? 'text-white' : 'bg-warm-100 text-ink-soft hover:text-ink'}`}>
                  {memberTab === tab.id && (
                    <motion.span layoutId="member-tab-bg"
                      className="absolute inset-0 bg-primary rounded-full"
                      transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              ))}
            </div>
          </LayoutGroup>
          {errors.members ? (
            <WidgetError message="Không tải được danh sách." onRetry={() => currentFamily && loadMembers(currentFamily.id)} />
          ) : (
            <motion.div
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4"
              initial="hidden"
              animate="show"
              variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05, delayChildren: 0.05 } } }}
            >
              {filteredMembers.map(m => (
                <motion.div key={m.id}
                  variants={{ hidden: { opacity: 0, y: 16, scale: 0.96 }, show: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 350, damping: 28 } } }}
                >
                  <MemberCard member={m} onClick={() => navigate(`/family-group/members/${m.user_id}`)} />
                </motion.div>
              ))}
              <motion.div
                variants={{ hidden: { opacity: 0, y: 16, scale: 0.96 }, show: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 350, damping: 28 } } }}
              >
                <button onClick={() => navigate('/family-group')}
                  className="w-full min-h-[180px] rounded-3xl border-2 border-dashed border-primary/40 hover:border-primary hover:bg-primary-light/30 transition-colors flex flex-col items-center justify-center gap-2 text-primary">
                  <span className="w-10 h-10 rounded-full bg-primary-light flex items-center justify-center">
                    <Icon name="plus" size={20} weight="bold" />
                  </span>
                  <span className="text-xs font-bold">Thêm</span>
                </button>
              </motion.div>
            </motion.div>
          )}
        </section>

        {/* Upcoming events */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-ink">Sắp tới</h2>
            <button onClick={() => navigate('/calendar')} className="text-sm font-semibold text-primary hover:text-primary-dark transition-colors">
              Xem lịch →
            </button>
          </div>
          {errors.events ? (
            <WidgetError message="Không tải được sự kiện." onRetry={() => currentFamily && loadEvents(currentFamily.id)} />
          ) : events.length === 0 ? (
            <Card padding="lg" className="text-center space-y-3">
              <p className="text-sm font-medium text-muted">Chưa có ngày đặc biệt nào sắp tới</p>
              <Button variant="outline" size="sm" onClick={() => navigate('/calendar/add')}>Thêm</Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {events.slice(0, 4).map(ev => {
                const et = EVENT_TYPES[ev.event_type]
                return (
                  <Card key={ev.id} padding="none" hoverLift role="button" tabIndex={0}
                    onClick={() => navigate(`/calendar/event/${ev.id}`)}
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') navigate(`/calendar/event/${ev.id}`) }}
                    className="flex items-center gap-3 px-4 py-3.5 cursor-pointer">
                    <div className="w-10 h-10 rounded-xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0">
                      <Icon name={et.iconName} size={22} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">{ev.title}</p>
                      <p className="text-xs text-ink-soft mt-0.5">{et.label}</p>
                    </div>
                    <Badge color={ev.days_until === 0 ? 'red' : ev.days_until <= 3 ? 'yellow' : 'blue'}>
                      {ev.days_until === 0 ? 'Hôm nay' : `${ev.days_until}d`}
                    </Badge>
                  </Card>
                )
              })}
            </div>
          )}
        </section>

        {/* Family / Memories tabs */}
        <div className="flex gap-1 rounded-2xl bg-warm-100/60 p-1" role="tablist" aria-label="Thêm">
          {([
            { id: 'family' as const, label: 'Gia đình', icon: 'users' as const },
            { id: 'memories' as const, label: 'Kỷ niệm', icon: 'images' as const },
          ]).map(t => (
            <button key={t.id} role="tab" aria-selected={activeTab === t.id}
              onClick={() => { setActiveTab(t.id); tabPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-[background-color,color,box-shadow] ${activeTab === t.id ? 'bg-surface text-primary shadow-sm' : 'text-muted hover:text-ink'}`}>
              <Icon name={t.icon} size={15} />{t.label}
            </button>
          ))}
        </div>

        <div ref={tabPanelRef}>
          {activeTab === 'family' && (
            <div className="space-y-4">
              {currentFamily && <VoiceReminderCard familyId={currentFamily.id} />}
              {showChecklist && (
                <GettingStartedChecklist hasAvatar={!!user?.avatar_url} hasMembers={members.length > 1}
                  hasMemory={latestMemory !== null} hasEvent={events.length > 0}
                  hasElder={elderMember !== null} hasMedication={hasMedication}
                  onDismiss={() => setShowChecklist(false)} />
              )}
              {elderMember && elderHealth && (
                <Card padding="lg" className="space-y-4 cursor-pointer hover-lift" role="button" tabIndex={0}
                  onClick={() => navigate('/elder-care')} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') navigate('/elder-care') }}>
                  <h2 className="text-base font-semibold text-ink">{elderMember.name ?? 'Người thân'} hôm nay</h2>
                  <PanelBar label="Bước chân" value={elderHealth.steps} goal={elderHealth.step_goal} unit="" />
                  <PanelBar label="Uống nước" value={elderHealth.water_intake_ml} goal={elderHealth.water_goal_ml} unit="ml" />
                </Card>
              )}
            </div>
          )}

          {activeTab === 'memories' && (
            <div className="space-y-4">
              {currentFamily && <OnThisDayCard familyId={currentFamily.id} />}
              {latestMemory && (
                <button onClick={() => navigate(`/memories/${latestMemory.id}`)}
                  className="group w-full flex items-center gap-4 bg-surface rounded-3xl shadow-card px-4 py-3.5 hover-lift text-left">
                  <LazyImage src={latestMemory.cover_photo_url}
                    wrapperClassName="w-14 h-14 rounded-xl flex-shrink-0 border border-primary"
                    imgClassName="object-cover"
                    fallback={<div className="w-14 h-14 rounded-xl bg-primary-light text-primary flex items-center justify-center"><Icon name="images" size={22} /></div>} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-widest text-ink-soft">Ảnh mới</p>
                    <p className="text-sm font-semibold text-ink truncate mt-1 group-hover:text-primary transition-colors">{latestMemory.title}</p>
                    <p className="text-xs text-ink-soft mt-0.5">{new Date(latestMemory.event_date).toLocaleDateString('vi-VN')} · {latestMemory.photo_count} ảnh</p>
                  </div>
                  <Icon name="arrow-right" size={16} className="text-primary flex-shrink-0" />
                </button>
              )}
              {recentGreeting && (
                <button onClick={() => navigate('/greetings')}
                  className="group w-full flex items-center gap-4 bg-surface rounded-3xl shadow-card px-4 py-3.5 hover-lift text-left">
                  <Avatar src={recentGreeting.sender.avatar_url} name={recentGreeting.sender.name} size="md" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-widest text-ink-soft">
                      Lời chúc{unreadGreetingCount > 0 ? ` · ${unreadGreetingCount} chưa đọc` : ''}
                    </p>
                    <p className="text-sm font-semibold text-ink truncate mt-1 group-hover:text-primary transition-colors">{recentGreeting.sender.name}</p>
                    <p className="text-xs text-ink-soft mt-0.5 truncate">{recentGreeting.content}</p>
                  </div>
                  <Icon name="arrow-right" size={16} className="text-primary flex-shrink-0" />
                </button>
              )}
              {groupSummary && (
                <button onClick={() => navigate('/family-group')}
                  className="group w-full flex items-center gap-4 bg-surface rounded-3xl shadow-card px-4 py-3.5 hover-lift text-left">
                  <span className="w-12 h-12 rounded-xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0">
                    <Icon name="users" size={24} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-widest text-ink-soft">Gia đình lớn</p>
                    <p className="text-sm font-semibold text-ink mt-1 group-hover:text-primary transition-colors">
                      {groupSummary.family_count} nhánh · {groupSummary.member_count} người
                    </p>
                  </div>
                  <Icon name="arrow-right" size={16} className="text-primary flex-shrink-0" />
                </button>
              )}
              {!latestMemory && !recentGreeting && !groupSummary && (
                <div className="text-center py-10 space-y-4">
                  <div className="mx-auto w-16 h-16 rounded-full bg-primary-light text-primary flex items-center justify-center">
                    <Icon name="images" size={28} />
                  </div>
                  <p className="font-bold text-ink">Chưa có kỷ niệm nào</p>
                  <Button variant="outline" size="sm" onClick={() => navigate('/photos')}>Đăng ảnh đầu tiên</Button>
                </div>
              )}
              {(storagePercent >= 20 || errors.sub) && (
                <Card padding="lg" className="space-y-3">
                  <h2 className="text-sm font-extrabold text-ink">Dung lượng</h2>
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
                        <div className={`h-2 w-full origin-left rounded-full transition-transform duration-500 ${storagePercent > 80 ? 'bg-danger' : 'bg-primary'}`}
                          style={{ transform: `scaleX(${Math.min(storagePercent, 100) / 100})` }} />
                      </div>
                      <button onClick={() => navigate('/subscription')} className="text-xs font-semibold text-primary hover:text-primary-dark transition-colors py-1">
                        Nâng cấp gói →
                      </button>
                    </div>
                  )}
                </Card>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  )
}

function MemberCard({ member, onClick }: { member: FamilyMember; onClick: () => void }) {
  const gradient = getAvatarGradient(member.name)
  const initials = getNameInitials(member.name)
  const roleLabel = member.role === 'elder' ? 'Ông bà' : member.role === 'admin' ? 'Quản trị' : 'Thành viên'
  const lastActive = member.last_active_at
    ? (() => {
        const diff = Math.floor((Date.now() - new Date(member.last_active_at!).getTime()) / 60000)
        if (diff < 60) return `${diff}p trước`
        if (diff < 1440) return `${Math.floor(diff / 60)}h trước`
        return `${Math.floor(diff / 1440)}d trước`
      })()
    : null

  return (
    <motion.button type="button" onClick={onClick}
      whileHover={{ y: -4, scale: 1.02, boxShadow: '0 12px 32px rgba(80,30,5,.18)' }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 400, damping: 22 }}
      className="w-full bg-surface rounded-3xl border border-border/60 overflow-hidden shadow-sm text-left group">
      <div className={`${gradient} h-28 flex items-center justify-center relative`}>
        {member.avatar_url ? (
          <img src={member.avatar_url} alt={member.name} className="w-full h-full object-cover absolute inset-0" />
        ) : (
          <span className="text-3xl font-extrabold text-white drop-shadow-sm">{initials}</span>
        )}
        <span className="absolute top-2 right-2 px-2 py-0.5 bg-black/30 backdrop-blur-sm rounded-full text-white text-[10px] font-bold">
          {roleLabel}
        </span>
      </div>
      <div className="p-3">
        <p className="text-sm font-bold text-ink truncate group-hover:text-primary transition-colors">{member.name}</p>
        {lastActive && <p className="text-xs text-ink-soft mt-0.5">{lastActive}</p>}
      </div>
    </motion.button>
  )
}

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

function statusWhen(at: string | null): string {
  if (!at) return ''
  const d = new Date(at)
  const now = new Date()
  const diffDays = Math.floor((now.getTime() - d.getTime()) / 86400000)
  if (diffDays === 0 && d.getDate() === now.getDate()) {
    return `lúc ${d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} hôm nay`
  }
  if (diffDays <= 1) return 'hôm qua'
  if (diffDays <= 6) return `${diffDays} ngày trước`
  return `chưa cập nhật ${diffDays} ngày`
}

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
              <p className={`text-sm font-bold ${(med.missed ?? 0) > 0 ? 'text-danger' : med.pending > 0 ? 'text-warning' : 'text-success'}`}>
                {med.taken}/{med.total} liều đã uống
              </p>
              {(med.missed ?? 0) > 0 && <p className="text-xs text-danger font-semibold">⚠️ {med.missed} liều bỏ lỡ</p>}
              {med.pending > 0 && <p className="text-xs text-ink-soft">⏳ {med.pending} chưa xác nhận</p>}
              {medPct !== null && (
                <div className="h-1.5 bg-border/40 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${(med.missed ?? 0) > 0 ? 'bg-danger' : 'bg-success'}`} style={{ width: `${medPct}%` }} />
                </div>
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

function PanelBar({ label, value, goal, unit }: { label: string; value: number; goal: number; unit: string }) {
  const percent = goal > 0 ? Math.min(Math.round((value / goal) * 100), 100) : 0
  return (
    <div>
      <div className="flex items-baseline justify-between mb-2">
        <p className="text-sm font-semibold text-ink">{label}</p>
        <p className="text-xs font-medium text-primary">{value}{unit} / {goal}{unit}</p>
      </div>
      <div className="w-full bg-primary/20 rounded-full h-2 overflow-hidden">
        <div className="h-2 w-full origin-left rounded-full bg-primary transition-transform duration-500" style={{ transform: `scaleX(${percent / 100})` }} />
      </div>
    </div>
  )
}
