import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Icon, type IconName } from '../../components/Icon'
import { Logo } from '../../components/Logo'
import { useAuthStore } from '../../store/useAuthStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { toast } from '../../store/useToastStore'
import { homePathFor, markWelcomeSeen } from '../../utils/welcome'

const NEXT_STEPS: { icon: IconName; label: string; to: string }[] = [
  { icon: 'qr-code', label: 'Tạo tài khoản cho ông bà bằng mã QR', to: '/family-group/add-elder' },
  { icon: 'image', label: 'Đăng tấm ảnh kỷ niệm đầu tiên', to: '/photos' },
  { icon: 'calendar', label: 'Thêm ngày giỗ, sinh nhật vào lịch', to: '/calendar/add' },
]

/**
 * Thiết kế `04 · Trang chủ & 2 vai` → "Welcome": hiện một lần ngay sau khi tạo/vào gia đình (chỉ con cháu — ông bà
 * đi thẳng về trang chủ của mình, xem utils/welcome.ts). Không có thanh điều hướng.
 */
export default function WelcomePage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { currentFamily } = useFamilyStore()
  const code = currentFamily?.invite_code ?? ''
  const familyName = currentFamily?.name ?? 'Gia đình của bạn'

  const finish = (to?: string) => {
    markWelcomeSeen(user?.id)
    navigate(to ?? homePathFor(user), { replace: !to })
  }

  const inviteText = `Mời bạn vào ${familyName} trên Golden Memories. Mã mời: ${code} — mở ${window.location.origin}/join-family?code=${code}`

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code)
      toast.success('Đã sao chép mã mời')
    } catch {
      toast.error('Chưa sao chép được, bạn chép tay mã giúp mình nhé.')
    }
  }

  // Zalo không có đường gửi trực tiếp từ web — dùng bảng chia sẻ của máy (có Zalo nếu đã cài), không có thì sao chép.
  const shareCode = async () => {
    if (navigator.share) {
      try { await navigator.share({ text: inviteText }) } catch { /* người dùng đóng bảng chia sẻ */ }
      return
    }
    try {
      await navigator.clipboard.writeText(inviteText)
      toast.success('Đã sao chép lời mời — dán vào Zalo để gửi nhé')
    } catch {
      toast.error('Chưa sao chép được, bạn gửi mã mời giúp mình nhé.')
    }
  }

  return (
    <div className="min-h-screen bg-bg flex flex-col items-center px-4 py-8 md:py-12">
      <Link to="/" className="flex items-center gap-2.5 mb-6" aria-label="Golden Memories">
        <Logo sizeClass="w-10 h-10" rounded="rounded-full" />
        <span className="font-display font-extrabold text-primary-dark text-lg leading-[0.95]">Golden<br />Memories</span>
      </Link>

      <main className="w-full max-w-[620px] bg-surface border border-border rounded-4xl p-6 md:p-10 space-y-6 text-center animate-scale-in">
        <span className="mx-auto inline-flex h-14 w-24 items-center justify-center rounded-full bg-figma-gradient text-white">
          <Icon name="check" size={32} weight="bold" />
        </span>
        <h1 className="font-display text-[28px] md:text-[36px] font-extrabold text-ink leading-tight">{familyName} đã sẵn sàng</h1>
        <p className="text-base md:text-lg text-ink-soft leading-relaxed">
          Bây giờ mời người thân vào nhà. Con cháu dùng mã mời, ông bà dùng mã QR — không ai phải nhớ mật khẩu.
        </p>

        {code && (
          <section className="rounded-3xl bg-primary-light px-5 py-5 space-y-3">
            <h2 className="font-sans text-sm font-bold text-primary-dark">Mã mời của gia đình</h2>
            <p className="flex justify-center gap-2" aria-label={`Mã mời ${code.split('').join(' ')}`}>
              {code.split('').map((ch, i) => (
                <span key={i} aria-hidden className="w-11 h-12 rounded-xl bg-surface border border-border flex items-center justify-center text-xl font-extrabold text-ink animate-bounce-in" style={{ animationDelay: `${200 + i * 50}ms`, opacity: 0 }}>{ch}</span>
              ))}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="outline" size="sm" onClick={copyCode}><Icon name="copy" size={18} /> Sao chép mã</Button>
              <Button variant="outline" size="sm" onClick={shareCode}><Icon name="share" size={18} /> Gửi qua Zalo</Button>
            </div>
          </section>
        )}

        <ul className="space-y-2 text-left">
          {NEXT_STEPS.map((s, si) => (
            <li key={s.to} className="animate-slide-up" style={{ animationDelay: `${300 + si * 60}ms`, opacity: 0 }}>
              <button type="button" onClick={() => finish(s.to)} className="w-full flex items-center gap-3 rounded-2xl bg-warm-50 px-4 py-3 text-left text-sm font-semibold text-ink hover:brightness-95 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
                <Icon name={s.icon} size={20} className="text-primary-dark flex-shrink-0" />
                <span className="flex-1">{s.label}</span>
                <Icon name="chevron-right" size={18} className="text-ink-soft" />
              </button>
            </li>
          ))}
        </ul>

        <Button size="lg" className="w-full" onClick={() => finish()}>Vào trang chủ</Button>
      </main>
    </div>
  )
}
