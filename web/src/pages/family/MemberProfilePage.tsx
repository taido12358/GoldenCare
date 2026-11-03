import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import axios from 'axios'
import { Avatar } from '../../components/Avatar'
import { Icon, type IconName } from '../../components/Icon'
import { Skeleton } from '../../components/Skeleton'
import { StateEmpty, StateError } from '../../components/StateBlocks'
import { familyService, type FamilyMember, type PairingLink } from '../../services/familyService'
import { PairingShare } from '../../components/PairingShare'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { healthService, type TodayData } from '../../services/healthService'
import { greetingService, type MutualGreeting } from '../../services/greetingService'
import { memoryService, type Memory } from '../../services/memoryService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'

const ROLE_TEXT: Record<FamilyMember['role'], string> = { admin: 'Quản trị gia đình', member: 'Thành viên trong nhà', elder: 'Ông bà' }

/** "3 giờ trước", "Hôm qua"… — lần mở ứng dụng cuối (server chỉ trả khi người xem được phép thấy). */
function lastSeen(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000))
  if (mins < 2) return 'Vừa mới đây'
  if (mins < 60) return `${mins} phút trước`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours} giờ trước`
  const days = Math.round(hours / 24)
  return days === 1 ? 'Hôm qua' : `${days} ngày trước`
}

function Stat({ icon, label, value, warn }: { icon: IconName; label: string; value: string; warn?: boolean }) {
  return (
    <li className="flex items-center gap-3 rounded-2.5xl bg-warm-50 px-4 py-3 animate-slide-up hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" style={{ opacity: 0 }}>
      <Icon name={icon} size={22} className={`flex-shrink-0 ${warn ? 'text-danger' : 'text-primary-dark'}`} />
      <span className="min-w-0">
        <span className="block text-xs font-semibold text-ink-soft">{label}</span>
        <span className={`block text-sm font-bold ${warn ? 'text-danger' : 'text-ink'}`}>{value}</span>
      </span>
    </li>
  )
}

const card = 'bg-surface border border-border rounded-4xl p-5 md:p-6'

/**
 * Hồ sơ thành viên (thiết kế `09 · Gia đình & Gia phả` + `dac-ta-man-trong-yeu.md` mục 2): điểm giao Sức khoẻ / Lời chúc / Kỷ niệm
 * cho đúng 1 người. Chỉ xem thành viên CÙNG nhánh đang xem (ADR-0014). Tái dùng GET /families/:fid/members (danh sách 1 nhánh luôn nhỏ).
 * Sức khoẻ chỉ hiện với ông bà; 403 HEALTH_SHARING_OFF = biến thể "Chưa chia sẻ sức khoẻ", không phải lỗi.
 */
export default function MemberProfilePage() {
  const { userId } = useParams<{ userId: string }>()
  const navigate = useNavigate()
  const { currentFamily } = useFamilyStore()
  const me = useAuthStore(s => s.user)
  const isSelf = userId === me?.id

  const [member, setMember] = useState<FamilyMember | null>(null)
  const [today, setToday] = useState<TodayData | null>(null)
  const [healthSharingOff, setHealthSharingOff] = useState(false)
  const [greetings, setGreetings] = useState<MutualGreeting[]>([])
  const [memories, setMemories] = useState<Memory[]>([])
  const [memoryTotal, setMemoryTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [failed, setFailed] = useState(false)

  const load = useCallback(async () => {
    if (!currentFamily || !userId) { setLoading(false); return }
    setLoading(true); setNotFound(false); setFailed(false)
    try {
      const found = (await familyService.getMembers(currentFamily.id)).data.data.members.find(m => m.user_id === userId)
      if (!found) { setNotFound(true); return }
      setMember(found)
      const tasks: Promise<void>[] = [
        memoryService.getMemoriesByUploader(currentFamily.id, userId, 6)
          .then(r => { setMemories(r.data.data.memories); setMemoryTotal(r.data.data.pagination.total) })
          .catch(() => {}),
      ]
      if (found.role === 'elder') {
        tasks.push(healthService.getToday(currentFamily.id, userId).then(r => { setToday(r.data.data); setHealthSharingOff(false) }).catch(err => {
          const off = axios.isAxiosError(err) && err.response?.status === 403 && (err.response.data as { code?: string } | undefined)?.code === 'HEALTH_SHARING_OFF'
          setHealthSharingOff(off)
        }))
      }
      if (!isSelf) tasks.push(greetingService.getMutualGreetings(currentFamily.id, userId).then(r => setGreetings(r.data.data.greetings)).catch(() => {}))
      await Promise.all(tasks)
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [currentFamily, userId, isSelf])

  useEffect(() => { void load() }, [load])

  // Ông bà không có màn Gia đình / Hồ sơ thành viên (ràng buộc i, ii).
  if (me?.role === 'elder') return <Navigate to="/elder-home" replace />

  const wrap = 'max-w-[1176px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-5'
  const back = (
    <Link to="/family-group" className="inline-flex items-center gap-2 text-[13px] font-extrabold text-primary-dark hover:underline">
      <Icon name="arrow-left" size={18} /> Quay lại Gia đình
    </Link>
  )

  if (loading) {
    return (
      <div className={wrap} aria-busy="true">
        {back}
        <Skeleton className="h-40 w-full !rounded-4xl" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5"><Skeleton className="h-64 w-full !rounded-4xl" /><Skeleton className="h-64 w-full !rounded-4xl" /></div>
      </div>
    )
  }
  if (failed) return <div className={wrap}>{back}<StateError title="Chưa tải được hồ sơ" onRetry={() => void load()} /></div>
  if (notFound || !member) {
    return (
      <div className={wrap}>
        {back}
        <StateEmpty icon="user" title="Không tìm thấy thành viên" message="Người này có thể đã rời khỏi gia đình." actionLabel="Về trang Gia đình" onAction={() => navigate('/family-group')} />
      </div>
    )
  }

  const meds = today?.medications
  const phone = member.contact_phone || member.phone
  const isElderMember = member.role === 'elder'
  const showRight = !isSelf

  return (
    <div className={wrap}>
      {back}

      {/* Đầu hồ sơ */}
      <section className={`${card} md:px-8 flex flex-col md:flex-row md:items-center gap-5 md:gap-6 animate-fade-in`}>
        <Avatar src={member.avatar_url} name={member.name} size="xl" />
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-[26px] md:text-[32px] font-extrabold text-ink leading-tight break-words animate-slide-down" style={{ animationDelay: '60ms', opacity: 0 }}>{member.name}</h1>
            {isElderMember && <span className="px-2.5 py-0.5 rounded-full bg-secondary-light text-secondary-dark text-xs font-bold">Ông bà</span>}
            {isSelf && <span className="px-2.5 py-0.5 rounded-full bg-warm-100 text-ink-soft text-xs font-bold">Bạn</span>}
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft">
            {!isElderMember && <li className="inline-flex items-center gap-1.5"><Icon name="user" size={16} /> {ROLE_TEXT[member.role]}</li>}
            <li className="inline-flex items-center gap-1.5"><Icon name="calendar" size={16} /> Vào nhà từ {new Date(member.joined_at).toLocaleDateString('vi-VN')}</li>
            {member.last_active_at && <li className="inline-flex items-center gap-1.5"><Icon name="clock" size={16} /> Mở ứng dụng: {lastSeen(member.last_active_at)}</li>}
          </ul>
        </div>
        {!isSelf && (
          <div className="flex flex-wrap gap-2">
            <Link to={`/greetings/${member.user_id}`} className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-primary text-on-primary text-sm font-extrabold hover:bg-primary-dark hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 animate-scale-in" style={{ animationDelay: '120ms', opacity: 0 }}>
              <Icon name="chat-circle" size={18} /> Nhắn tin
            </Link>
            {phone && (
              <a href={`tel:${phone}`} className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-surface border border-border text-sm font-extrabold text-primary-dark hover:bg-warm-50 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 animate-scale-in" style={{ animationDelay: '160ms', opacity: 0 }}>
                <Icon name="phone" size={18} /> Gọi điện
              </a>
            )}
            <Link to={`/greetings/send?to=${member.user_id}`} className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-surface border border-border text-sm font-extrabold text-primary-dark hover:bg-warm-50 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200 animate-scale-in" style={{ animationDelay: '200ms', opacity: 0 }}>
              <Icon name="gift" size={18} /> Gửi lời chúc
            </Link>
          </div>
        )}
      </section>

      <div className={`grid grid-cols-1 ${showRight ? 'lg:grid-cols-2' : ''} gap-5 items-start`}>
        <div className="space-y-5 min-w-0 animate-slide-up" style={{ animationDelay: '80ms', opacity: 0 }}>
          {/* Sức khoẻ hôm nay — chỉ với ông bà; chưa chia sẻ là trạng thái bình thường. */}
          {isElderMember && (
            <section className={`${card} space-y-3`} aria-labelledby="mp-health">
              <h2 id="mp-health" className="font-display text-lg font-extrabold text-ink flex items-center gap-2"><Icon name="heart-pulse" size={20} className="text-primary-dark" /> Sức khoẻ hôm nay</h2>
              {healthSharingOff ? (
                <p className="rounded-2.5xl bg-warm-50 px-4 py-3 text-sm text-ink-soft">{member.name} chưa bật chia sẻ sức khoẻ với gia đình. Bạn vẫn có thể gọi điện hoặc nhắn tin hỏi thăm.</p>
              ) : today && meds ? (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Stat icon="pill" label="Thuốc hôm nay" value={meds.total === 0 ? 'Chưa có lịch thuốc' : `Đã uống ${meds.taken}/${meds.total} liều${meds.missed > 0 ? ` · lỡ ${meds.missed}` : ''}`} warn={meds.missed > 0} />
                  {meds.total > 0 && <Stat icon="clock" label="Liều kế tiếp"
                    // Không có liều đang chờ: chỉ ghi "đã uống đủ" khi thật sự không có liều bị lỡ.
                    value={meds.next ? `${meds.next.scheduled_time.slice(0, 5)} · ${meds.next.medication_name}${meds.next.is_overdue ? ' (đã quá giờ)' : ''}` : (meds.missed > 0 ? 'Có liều đã lỡ' : (meds.total > 0 ? 'Đã uống đủ' : '—'))}
                    warn={!!meds.next?.is_overdue || (!meds.next && meds.missed > 0)} />}
                  <Stat icon="droplet" label="Uống nước" value={`${today.water.ml.toLocaleString('vi-VN')}/${today.water.goal_ml.toLocaleString('vi-VN')} ml`} />
                  {today.steps && <Stat icon="footprints" label="Bước chân" value={`${today.steps.steps.toLocaleString('vi-VN')}/${today.steps.goal.toLocaleString('vi-VN')}`} />}
                </ul>
              ) : (
                <p className="rounded-2.5xl bg-warm-50 px-4 py-3 text-sm text-ink-soft">Chưa có số liệu sức khoẻ hôm nay.</p>
              )}
            </section>
          )}

          {/* Kỷ niệm do người này đăng (không phải "có mặt người này" — thành viên chưa nối với người trên cây). */}
          {/* Cấp lại mã đăng nhập (mã hết hạn, ông bà đổi máy) — chỉ quản trị gia đình. */}
          {isElderMember && currentFamily?.my_role === 'admin' && (
            <ElderPairingCard familyId={currentFamily.id} elderId={member.user_id} elderName={member.name} />
          )}

          <section className={`${card} space-y-3`} aria-labelledby="mp-mem">
            <h2 id="mp-mem" className="font-display text-lg font-extrabold text-ink flex items-center gap-2"><Icon name="image" size={20} className="text-primary-dark" /> Kỷ niệm đã đăng{memoryTotal > 0 && <span className="text-ink-soft font-bold">· {memoryTotal}</span>}</h2>
            {memories.length === 0 ? (
              <p className="rounded-2.5xl bg-warm-50 px-4 py-3 text-sm text-ink-soft">{isSelf ? 'Bạn' : member.name} chưa đăng kỷ niệm nào.</p>
            ) : (
              <>
                <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {memories.map((m, i) => (
                    <li key={m.id} className="animate-scale-in" style={{ animationDelay: `${i * 40}ms`, opacity: 0 }}>
                      <Link to={`/memories/${m.id}`} className="block rounded-2xl overflow-hidden bg-warm-50 hover:brightness-95 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
                        <span className="block aspect-square bg-warm-100">
                          {m.cover_photo_url ? <img src={m.cover_photo_url} alt="" className="w-full h-full object-cover" loading="lazy" /> : <span className="w-full h-full flex items-center justify-center text-ink-soft"><Icon name="image" size={24} /></span>}
                        </span>
                        <span className="block text-xs font-semibold text-ink px-2.5 py-2 truncate">{m.title}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link to={`/memories?uploader=${member.user_id}`} className="inline-flex items-center gap-1 text-[13px] font-extrabold text-primary-dark hover:underline">
                  Xem tất cả kỷ niệm do {isSelf ? 'bạn' : member.name} đăng <Icon name="chevron-right" size={16} />
                </Link>
              </>
            )}
          </section>
        </div>

        {showRight && (
          <div className="space-y-5 min-w-0">
            <section className={`${card} space-y-3`} aria-labelledby="mp-greet">
              <h2 id="mp-greet" className="font-display text-lg font-extrabold text-ink flex items-center gap-2"><Icon name="mail-heart" size={20} className="text-primary-dark" /> Lời chúc qua lại</h2>
              {greetings.length === 0 ? (
                <p className="rounded-2.5xl bg-warm-50 px-4 py-3 text-sm text-ink-soft">Chưa có lời chúc nào giữa hai người.</p>
              ) : (
                <ul className="space-y-2.5">
                  {[...greetings].slice(0, 3).reverse().map(g => {
                    const theirs = g.sender_id === member.user_id
                    return (
                      <li key={g.id} className={`flex ${theirs ? 'justify-start' : 'justify-end'}`}>
                        <div className={`max-w-[85%] rounded-3xl px-4 py-2.5 ${theirs ? 'bg-warm-50 text-ink rounded-bl-md' : 'bg-primary text-on-primary rounded-br-md'}`}>
                          <p className="text-[11px] font-bold opacity-80">{theirs ? member.name : 'Bạn'} · {(() => { const d = new Date(g.created_at); return `${d.getDate()}/${d.getMonth() + 1}` })()}</p>
                          <p className="text-sm whitespace-pre-wrap break-words line-clamp-3">{g.content}</p>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
              <Link to={`/greetings/${member.user_id}`} className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full bg-primary-light text-primary-dark text-sm font-extrabold hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
                <Icon name="chat-circle" size={18} /> Mở khung trò chuyện
              </Link>
            </section>
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * "Mã đăng nhập cho ông bà": tạo mã QR mới qua `POST /families/:fid/elders/:uid/pairing` (mã cũ chưa dùng bị thu hồi).
 * Hiện mã theo thiết kế "Ghép cặp ông bà — QR / đường dẫn" (`PairingShare`).
 */
function ElderPairingCard({ familyId, elderId, elderName }: { familyId: string; elderId: string; elderName: string }) {
  const [pairing, setPairing] = useState<PairingLink | null>(null)
  const [signOutOld, setSignOutOld] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const issue = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      setPairing((await familyService.reissueElderPairing(familyId, elderId, signOutOld)).data.data.pairing)
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Chưa tạo được mã mới, vui lòng thử lại.'))
    } finally { setBusy(false) }
  }

  return (
    <section className={`${card} space-y-4`} aria-labelledby="mp-pair">
      <div>
        <h2 id="mp-pair" className="font-display text-lg font-extrabold text-ink flex items-center gap-2"><Icon name="qr-code" size={20} className="text-primary-dark" /> Mã đăng nhập cho {elderName}</h2>
        <p className="mt-1 text-sm text-ink-soft">
          {pairing ? 'Ông bà mở camera điện thoại, quét mã là vào thẳng ứng dụng — không cần email, không cần mật khẩu.' : 'Mã cũ hết hạn hoặc ông bà đổi điện thoại? Tạo mã mới để ông bà quét lại. Mã cũ chưa dùng sẽ không còn tác dụng.'}
        </p>
      </div>
      {pairing ? (
        <PairingShare url={pairing.url} expiresAt={pairing.expires_at} elderName={elderName} />
      ) : (
        <>
          <label className="flex items-start gap-3 text-sm text-ink cursor-pointer">
            <input type="checkbox" checked={signOutOld} onChange={e => setSignOutOld(e.target.checked)} className="mt-0.5 h-5 w-5 accent-primary flex-shrink-0" />
            <span>Đăng xuất {elderName} khỏi máy cũ <span className="text-ink-soft">(khi mất hoặc đổi điện thoại)</span></span>
          </label>
          {error && <p role="alert" className="text-sm font-semibold text-danger bg-danger-light rounded-xl px-4 py-3">{error}</p>}
          <button type="button" onClick={issue} disabled={busy} className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-full bg-primary text-on-primary text-sm font-extrabold hover:bg-primary-dark disabled:opacity-60 btn-3d [--lip:rgb(var(--color-primary-lip))]">
            <Icon name="qr-code" size={18} /> {busy ? 'Đang tạo mã…' : 'Tạo mã mới'}
          </button>
        </>
      )}
    </section>
  )
}
