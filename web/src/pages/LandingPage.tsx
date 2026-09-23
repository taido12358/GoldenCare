import { useNavigate } from 'react-router-dom'
import { Icon, IconName } from '../components/Icon'
import { Logo } from '../components/Logo'
import { Button } from '../components/Button'
import { APP_NAME } from '../config/constants'

/**
 * Trang giới thiệu công khai (chưa đăng nhập) — hiện ở `/` cho khách ghé thăm thay vì bị đá thẳng
 * sang `/login` như trước đây (trang không hề tồn tại). Nội dung lấy từ tài liệu lý thuyết của dự
 * án (docs/project/overview.md, requirements.md, taido/ChucNang.md) + cấu trúc & giọng văn đã hỏi
 * ChatGPT qua Claude in Chrome (xem tasks/state/current-state.md): Hero → vấn đề cảm xúc → 4 tính
 * năng cốt lõi → dành cho mọi thế hệ → riêng tư & an toàn → CTA cuối.
 */

const CORE_FEATURES: { icon: IconName; title: string; desc: string }[] = [
  { icon: 'layout', title: 'Widget màn hình chính', desc: 'Mở điện thoại lên là thấy ngay hôm nay gia đình có gì — không cần mở app, không cần tìm.' },
  { icon: 'images', title: 'Dòng thời gian kỷ niệm', desc: 'Lưu ảnh, gom theo từng sự kiện — sinh nhật, Tết, họp mặt — để không khoảnh khắc nào bị quên.' },
  { icon: 'moon-stars', title: 'Lịch Âm thông minh', desc: 'Ngày giỗ, lễ truyền thống tự động nhắc đúng ngày Âm — không phải tự tính, không lo quên.' },
  { icon: 'mail-heart', title: 'Lời chúc & sức khỏe', desc: 'Gửi lời chúc trong vài giây, theo dõi bước chân và giờ uống thuốc của ông bà mỗi ngày.' },
]

const TRUST_POINTS: { icon: IconName; title: string; desc: string }[] = [
  { icon: 'shield', title: 'Ảnh gia đình luôn an toàn', desc: 'Hết dung lượng chỉ khoá upload ảnh mới — ảnh cũ không bao giờ bị xoá.' },
  { icon: 'lock', title: 'Riêng tư theo từng gia đình', desc: 'Chỉ người trong gia đình mình mới xem được nội dung, không công khai ra ngoài.' },
  { icon: 'heart-pulse', title: 'Ông bà không bị làm phiền', desc: 'Ông bà không bao giờ thấy thông báo thanh toán hay dung lượng — chỉ thấy điều cần thấy.' },
]

export default function LandingPage() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-surface">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-surface/90 backdrop-blur border-b border-border/60">
        <div className="max-w-6xl mx-auto px-5 md:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Logo sizeClass="w-9 h-9" boxClass="text-sm" />
            <p className="font-display font-bold text-ink text-lg tracking-tight">{APP_NAME}</p>
          </div>
          <button
            onClick={() => navigate('/login')}
            className="text-sm font-semibold text-primary hover:text-primary-dark transition-colors"
          >
            Đăng nhập
          </button>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-5 md:px-8 pt-14 md:pt-24 pb-16 md:pb-20 text-center animate-fade-in">
        <h1 className="font-display text-[32px] leading-[1.15] md:text-5xl md:leading-tight font-bold text-ink tracking-tight max-w-3xl mx-auto">
          Lưu lại những điều quý giá của gia đình mình
        </h1>
        <p className="mt-5 text-base md:text-lg text-ink-soft font-medium max-w-xl mx-auto leading-relaxed">
          {APP_NAME} giúp gia đình nhiều thế hệ giữ kỷ niệm, nhớ ngày giỗ Tết và quan tâm sức khỏe ông bà — tất cả trong một nơi.
        </p>
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Button size="lg" onClick={() => navigate('/login')} className="w-full sm:w-auto">
            Bắt đầu miễn phí
          </Button>
          <Button size="lg" variant="outline" onClick={() => navigate('/login')} className="w-full sm:w-auto">
            Mình đã có tài khoản
          </Button>
        </div>
      </section>

      {/* Vấn đề cảm xúc */}
      <section className="bg-warm-50 py-14 md:py-20">
        <div className="max-w-4xl mx-auto px-5 md:px-8 text-center">
          <h2 className="font-display text-2xl md:text-[32px] font-bold text-ink tracking-tight">
            Có những khoảnh khắc không nên để quên
          </h2>
          <p className="mt-4 text-sm md:text-base text-ink-soft font-medium leading-relaxed max-w-2xl mx-auto">
            Ảnh gia đình nằm rải rác khắp nơi. Ngày giỗ, ngày sinh nhật dễ trôi qua trong bận rộn.
            Con cháu ở xa khó biết hôm nay ông bà có khỏe không, đã uống thuốc đúng giờ chưa.{' '}
            {APP_NAME} sinh ra để gom hết những điều đó lại một chỗ, thân thuộc như chính gia đình mình.
          </p>
        </div>
      </section>

      {/* 4 tính năng cốt lõi */}
      <section className="max-w-6xl mx-auto px-5 md:px-8 py-16 md:py-20">
        <h2 className="font-display text-2xl md:text-[32px] font-bold text-ink tracking-tight text-center">
          Bốn điều {APP_NAME} làm cho gia đình mình
        </h2>
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-5 md:gap-6">
          {CORE_FEATURES.map(f => (
            <div key={f.title} className="bg-surface rounded-3xl shadow-card p-6 md:p-7 flex gap-5 items-start">
              <span className="w-14 h-14 rounded-[14px] bg-primary-light text-primary flex items-center justify-center flex-shrink-0">
                <Icon name={f.icon} size={28} />
              </span>
              <div>
                <h3 className="text-lg font-semibold text-ink leading-tight">{f.title}</h3>
                <p className="mt-2 text-sm text-ink-soft font-medium leading-relaxed">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Dành cho mọi thế hệ */}
      <section className="bg-warm-50 py-16 md:py-20">
        <div className="max-w-5xl mx-auto px-5 md:px-8">
          <h2 className="font-display text-2xl md:text-[32px] font-bold text-ink tracking-tight text-center">
            Dành cho mọi thế hệ trong nhà
          </h2>
          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-surface rounded-3xl shadow-card p-7 md:p-8">
              <span className="w-14 h-14 rounded-[14px] bg-primary-light text-primary flex items-center justify-center">
                <Icon name="users" size={28} />
              </span>
              <h3 className="mt-5 text-xl font-semibold text-ink leading-tight">Con cháu</h3>
              <p className="mt-2.5 text-sm text-ink-soft font-medium leading-relaxed">
                Giao diện đầy đủ: đăng kỷ niệm, quản lý lịch gia đình, gửi lời chúc, theo dõi sức khỏe ông bà và quản lý cả gia đình.
              </p>
            </div>
            <div className="bg-surface rounded-3xl shadow-card p-7 md:p-8">
              <span className="w-14 h-14 rounded-[14px] bg-secondary-light text-secondary flex items-center justify-center">
                <Icon name="heart" size={28} weight="fill" />
              </span>
              <h3 className="mt-5 text-xl font-semibold text-ink leading-tight">Ông bà</h3>
              <p className="mt-2.5 text-sm text-ink-soft font-medium leading-relaxed">
                Giao diện tối giản, chữ to, một chạm: xem lời chúc mới, nhắc uống thuốc, không menu rườm rà, không thông báo dung lượng hay thanh toán.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Riêng tư & an toàn */}
      <section className="max-w-6xl mx-auto px-5 md:px-8 py-16 md:py-20">
        <h2 className="font-display text-2xl md:text-[32px] font-bold text-ink tracking-tight text-center">
          Riêng tư và an toàn cho gia đình mình
        </h2>
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-5 md:gap-6">
          {TRUST_POINTS.map(t => (
            <div key={t.title} className="text-center px-2">
              <span className="w-14 h-14 rounded-[14px] bg-primary-light text-primary flex items-center justify-center mx-auto">
                <Icon name={t.icon} size={28} />
              </span>
              <h3 className="mt-4 text-base font-semibold text-ink leading-tight">{t.title}</h3>
              <p className="mt-2 text-sm text-ink-soft font-medium leading-relaxed">{t.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA cuối */}
      <section className="bg-figma-gradient">
        <div className="max-w-3xl mx-auto px-5 md:px-8 py-16 md:py-20 text-center text-white">
          <h2 className="font-display text-2xl md:text-[32px] font-bold tracking-tight">
            Bắt đầu giữ kỷ niệm cho gia đình mình hôm nay
          </h2>
          <p className="mt-3 text-sm md:text-base text-white/90 font-medium">
            Miễn phí, chỉ mất một phút để tạo gia đình đầu tiên.
          </p>
          <Button
            size="lg"
            variant="dark"
            onClick={() => navigate('/login')}
            className="mt-7"
          >
            Bắt đầu miễn phí
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/60">
        <div className="max-w-6xl mx-auto px-5 md:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-medium text-ink-faint">
          <p>© {new Date().getFullYear()} {APP_NAME}</p>
          <div className="flex items-center gap-5">
            <a href="/privacy" className="hover:text-primary transition-colors">Chính sách bảo mật</a>
            <a href="/terms" className="hover:text-primary transition-colors">Điều khoản sử dụng</a>
            <a href="/support" className="hover:text-primary transition-colors">Hỗ trợ</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
