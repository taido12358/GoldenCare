import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon, IconName } from '../../components/Icon'
import { Button } from '../../components/Button'
import { PublicHeader, PublicFooter } from '../../components/public/PublicLayout'
import { APP_NAME, SUPPORT_EMAIL } from '../../config/constants'

type FaqItem = { q: string; a: string }

const FAQ_ITEMS: FaqItem[] = [
  {
    q: 'Làm thế nào để tạo tài khoản Golden Memories?',
    a: 'Để tạo tài khoản, bạn chỉ cần truy cập trang chủ và nhấn "Dùng thử miễn phí". Điền đầy đủ họ tên, địa chỉ email và đặt mật khẩu an toàn. Sau khi đăng ký, chúng tôi sẽ gửi email xác nhận — hãy kiểm tra hộp thư của bạn (kể cả thư mục spam) và nhấn vào liên kết xác nhận để kích hoạt tài khoản. Toàn bộ quá trình chỉ mất khoảng 2 phút!',
  },
  {
    q: 'Tôi quên mật khẩu, làm sao để khôi phục?',
    a: 'Bạn có thể đặt lại mật khẩu rất dễ dàng! Tại trang đăng nhập, hãy nhấn vào "Quên mật khẩu?" và nhập địa chỉ email đã đăng ký. Chúng tôi sẽ gửi ngay một liên kết đặt lại mật khẩu — liên kết này có hiệu lực trong vòng 30 phút. Nếu bạn không nhận được email sau 5 phút, hãy kiểm tra thư mục spam hoặc liên hệ với chúng tôi để được hỗ trợ thêm.',
  },
  {
    q: 'Làm sao để tạo và mời thành viên vào Family Group?',
    a: 'Sau khi đăng nhập, vào mục "Gia đình" và chọn "Tạo nhóm gia đình mới". Đặt tên nhóm và chọn ảnh đại diện. Để mời thành viên, vào trang nhóm → nhấn "Mời thành viên" → chia sẻ mã QR hoặc đường link mời. Ông bà và những thành viên không quen công nghệ chỉ cần quét mã QR là tham gia được ngay, không cần email hay mật khẩu phức tạp.',
  },
  {
    q: 'Tôi có thể tải lên bao nhiêu ảnh?',
    a: 'Giới hạn lưu trữ phụ thuộc vào gói đăng ký của bạn: Miễn phí 500MB, Basic 2GB, Premium 10GB, Family+ 50GB. Quan trọng là ảnh đã lưu KHÔNG BAO GIỜ bị xóa khi bạn thay đổi gói — chỉ bị khóa tải ảnh mới khi hết dung lượng. Mỗi ảnh được nén thông minh để tiết kiệm không gian mà vẫn đảm bảo chất lượng hiển thị.',
  },
  {
    q: 'Làm thế nào để thiết lập nhắc nhở ngày sinh nhật?',
    a: 'Vào mục "Lịch gia đình" → "Thêm sự kiện" → chọn loại "Sinh nhật". Nhập tên người thân và ngày sinh (cả Âm lịch). Hệ thống sẽ tự động nhắc bạn trước 3 ngày và đúng ngày sinh nhật. Bạn cũng có thể bật nhắc nhở cho các ngày giỗ, lễ Tết và sự kiện gia đình theo lịch Âm.',
  },
  {
    q: 'Dữ liệu của tôi có được bảo mật không?',
    a: 'Tuyệt đối. Tất cả dữ liệu được mã hóa và lưu trữ trên máy chủ tại Việt Nam. Chỉ thành viên trong Family Group của bạn mới có thể xem nội dung — không có quảng cáo, không chia sẻ với bên thứ ba, không thuật toán đề xuất cho người lạ. Golden Memories được thiết kế để trở thành không gian riêng tư dành riêng cho gia đình bạn.',
  },
  {
    q: 'Tôi có thể hủy đăng ký gói Premium bất kỳ lúc nào không?',
    a: 'Được. Vào Cài đặt → Gói dịch vụ → Hủy gói. Gói vẫn còn hiệu lực đến hết chu kỳ đã thanh toán. Trong vòng 7 ngày đầu nếu chưa dùng dung lượng vượt gói miễn phí, chúng tôi sẽ hoàn tiền 100%. Và nhớ là: ảnh đã lưu KHÔNG BAO GIỜ bị xóa khi hủy gói.',
  },
]

const CATEGORIES: { icon: IconName; title: string; desc: string; count: number }[] = [
  { icon: 'user', title: 'Tài khoản & Đăng nhập', desc: 'Quản lý thông tin, mật khẩu và bảo mật tài khoản của bạn', count: 12 },
  { icon: 'users', title: 'Family Group', desc: 'Tạo và quản lý nhóm gia đình, mời thành viên tham gia', count: 9 },
  { icon: 'images', title: 'Ảnh & Kỷ niệm', desc: 'Tải ảnh, tạo album và quản lý dòng thời gian gia đình', count: 15 },
  { icon: 'calendar-heart', title: 'Lịch & Nhắc nhở', desc: 'Thiết lập sự kiện, ngày giỗ và lịch Âm tự động', count: 8 },
  { icon: 'wallet', title: 'Gói dịch vụ', desc: 'Nâng cấp, hủy gói và các câu hỏi về thanh toán', count: 6 },
  { icon: 'shield', title: 'Bảo mật & Riêng tư', desc: 'Cài đặt quyền riêng tư và bảo vệ dữ liệu gia đình', count: 7 },
]

const SUPPORT_STATS: { icon: IconName; value: string; label: string }[] = [
  { icon: 'clock', value: 'Trong 2 giờ', label: 'Giờ hành chính' },
  { icon: 'star', value: '98% hài lòng', label: 'Đánh giá khách hàng' },
  { icon: 'calendar', value: '7 ngày/tuần', label: 'Luôn sẵn sàng' },
]

const SUBJECT_OPTIONS = ['Bảng giá', 'Tài khoản', 'Nhóm gia đình', 'Ảnh & lưu trữ', 'Lỗi kỹ thuật', 'Khác']

export default function PublicSupportPage() {
  const navigate = useNavigate()
  const [openFaq, setOpenFaq] = useState<number | null>(null)
  const [subject, setSubject] = useState('')

  return (
    <div className="min-h-screen bg-surface">
      <PublicHeader />
      <main>
        {/* Hero */}
        <section className="bg-surface pt-[100px] pb-14 border-b border-border/40">
          <div className="max-w-4xl mx-auto px-5 md:px-8 text-center">
            <div className="inline-flex items-center gap-2 bg-primary-light rounded-full px-4 py-1.5 mb-6">
              <Icon name="chat-circle" size={13} className="text-primary" />
              <span className="text-xs font-semibold text-primary uppercase tracking-wider">Hỗ trợ</span>
            </div>
            <h1 className="font-display text-4xl md:text-[52px] font-bold text-ink tracking-tight leading-tight mb-5">
              Trung tâm <span className="text-primary">hỗ trợ</span>
            </h1>
            <p className="text-base md:text-lg text-ink-soft font-medium max-w-lg mx-auto leading-relaxed mb-10">
              Chúng tôi luôn sẵn sàng giúp bạn — tìm câu trả lời hoặc liên hệ trực tiếp với đội ngũ hỗ trợ.
            </p>
            {/* Stats */}
            <div className="flex flex-wrap items-center justify-center gap-6">
              {[
                { value: '200+', label: 'Bài hướng dẫn' },
                { value: '< 2h', label: 'Phản hồi trung bình' },
                { value: '98%', label: 'Hài lòng' },
              ].map(s => (
                <div key={s.label} className="flex flex-col items-center gap-1">
                  <span className="font-display text-2xl md:text-[22px] font-bold text-primary">{s.value}</span>
                  <span className="text-xs text-ink-faint font-medium">{s.label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section className="bg-warm-50 py-16 md:py-20">
          <div className="max-w-3xl mx-auto px-5 md:px-8">
            <div className="text-center mb-12">
              <div className="inline-flex items-center gap-2 bg-white border border-border/60 rounded-full px-4 py-1.5 mb-6 shadow-sm">
                <Icon name="chat-circle" size={13} className="text-primary" />
                <span className="text-xs font-semibold text-ink">FAQ</span>
              </div>
              <h1 className="font-display text-3xl md:text-[34px] font-bold text-ink tracking-tight">
                Câu hỏi thường gặp
              </h1>
              <p className="mt-4 text-base md:text-[16px] text-ink-soft font-medium max-w-lg mx-auto">
                Tìm câu trả lời nhanh cho những thắc mắc phổ biến nhất của bạn.
              </p>
            </div>

            <div className="flex flex-col gap-3">
              {FAQ_ITEMS.map((item, i) => (
                <div key={i} className="bg-surface rounded-2xl shadow-card overflow-hidden">
                  <button
                    className="w-full flex items-center justify-between px-5 py-4 text-left gap-3"
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  >
                    <span className="text-sm md:text-[16px] font-semibold text-ink leading-snug">{item.q}</span>
                    <span className={`text-lg font-light text-primary flex-shrink-0 transition-transform duration-200 ${openFaq === i ? 'rotate-45' : ''}`}>
                      +
                    </span>
                  </button>
                  {openFaq === i && (
                    <div className="px-5 pb-5 border-t border-border/40">
                      <p className="text-sm md:text-[15px] text-ink-soft font-medium leading-relaxed pt-4">{item.a}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Contact Form + Stats */}
        <section className="py-16 md:py-24 bg-surface">
          <div className="max-w-6xl mx-auto px-5 md:px-8">
            <div className="flex flex-col lg:flex-row gap-12 lg:gap-16 items-start">
              {/* Contact form */}
              <div className="flex-1 max-w-xl">
                <div className="inline-flex items-center gap-2 bg-warm-50 rounded-full px-3 py-1.5 mb-5">
                  <Icon name="mail-heart" size={13} className="text-primary" />
                  <span className="text-xs font-semibold text-primary uppercase tracking-wider">Liên hệ</span>
                </div>
                <h2 className="font-display text-2xl md:text-[26px] font-bold text-ink tracking-tight mb-2">
                  Gửi yêu cầu hỗ trợ
                </h2>
                <p className="text-sm md:text-[14px] text-ink-soft font-medium mb-8 leading-relaxed">
                  Đội ngũ của chúng tôi sẽ phản hồi trong vòng 2 giờ làm việc.
                </p>

                <div className="flex flex-col gap-4">
                  {/* Name */}
                  <div className="flex flex-col gap-1.5">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                      <Icon name="user" size={12} className="text-ink-faint" />
                      Họ và tên
                    </label>
                    <input
                      type="text"
                      placeholder="Nguyễn Thị Lan"
                      className="w-full bg-warm-50 border border-border/60 rounded-xl px-4 py-3 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                    />
                  </div>
                  {/* Email */}
                  <div className="flex flex-col gap-1.5">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                      <Icon name="envelope" size={12} className="text-ink-faint" />
                      Email
                    </label>
                    <input
                      type="email"
                      placeholder="lan@example.com"
                      className="w-full bg-warm-50 border border-border/60 rounded-xl px-4 py-3 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                    />
                  </div>
                  {/* Subject */}
                  <div className="flex flex-col gap-1.5">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                      <Icon name="info" size={12} className="text-ink-faint" />
                      Chủ đề
                    </label>
                    <div className="relative">
                      <select
                        value={subject}
                        onChange={e => setSubject(e.target.value)}
                        className="w-full bg-warm-50 border border-border/60 rounded-xl px-4 py-3 text-sm text-ink appearance-none focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                      >
                        <option value="">Chọn chủ đề...</option>
                        {SUBJECT_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                      </select>
                      <Icon name="caret-down" size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-faint pointer-events-none" />
                    </div>
                  </div>
                  {/* Content */}
                  <div className="flex flex-col gap-1.5">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                      <Icon name="edit" size={12} className="text-ink-faint" />
                      Nội dung
                    </label>
                    <textarea
                      rows={4}
                      placeholder="Mô tả chi tiết vấn đề bạn gặp phải để chúng tôi hỗ trợ tốt hơn..."
                      className="w-full bg-warm-50 border border-border/60 rounded-xl px-4 py-3 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all resize-none"
                    />
                  </div>
                  <Button onClick={() => navigate('/login')} className="w-full flex items-center justify-center gap-2">
                    <Icon name="share" size={14} />
                    Gửi yêu cầu hỗ trợ
                  </Button>
                  {SUPPORT_EMAIL && (
                    <p className="text-xs text-center text-ink-faint">
                      Hoặc gửi email trực tiếp đến{' '}
                      <a href={`mailto:${SUPPORT_EMAIL}`} className="text-primary font-semibold hover:underline">
                        {SUPPORT_EMAIL}
                      </a>
                    </p>
                  )}
                </div>
              </div>

              {/* Stats + info */}
              <div className="lg:w-72 flex flex-col gap-5">
                {SUPPORT_STATS.map(s => (
                  <div key={s.label} className="flex items-center gap-4 bg-warm-50 rounded-2xl p-5">
                    <div className="w-12 h-12 rounded-2xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0">
                      <Icon name={s.icon} size={22} />
                    </div>
                    <div>
                      <p className="text-base font-bold text-ink">{s.value}</p>
                      <p className="text-xs text-ink-faint font-medium">{s.label}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Category Section */}
        <section className="py-16 md:py-20 bg-warm-50">
          <div className="max-w-5xl mx-auto px-5 md:px-8">
            <div className="text-center mb-12">
              <div className="inline-flex items-center gap-2 bg-white border border-border/60 rounded-full px-4 py-1.5 mb-5 shadow-sm">
                <Icon name="layout" size={13} className="text-primary" />
                <span className="text-xs font-semibold text-primary uppercase tracking-wider">Danh mục</span>
              </div>
              <h2 className="font-display text-2xl md:text-[34px] font-bold text-ink tracking-tight">
                Bạn cần hỗ trợ về vấn đề gì?
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {CATEGORIES.map(c => (
                <div key={c.title} className="bg-surface rounded-[22px] p-6 flex flex-col gap-3 hover:shadow-md transition-shadow cursor-pointer">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-primary-light text-primary flex items-center justify-center">
                      <Icon name={c.icon} size={20} />
                    </div>
                    <span className="text-[11px] font-semibold text-ink-faint bg-warm-50 px-2 py-0.5 rounded-full">
                      {c.count} bài viết
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-ink leading-tight">{c.title}</h3>
                  <p className="text-sm text-ink-soft font-medium leading-relaxed">{c.desc}</p>
                  <div className="flex items-center gap-1 text-primary text-xs font-semibold mt-1">
                    <span>Xem tất cả</span>
                    <Icon name="arrow-right" size={12} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="bg-primary relative overflow-hidden">
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-white/5" />
            <div className="absolute -bottom-12 -left-12 w-48 h-48 rounded-full bg-white/5" />
          </div>
          <div className="relative max-w-3xl mx-auto px-5 md:px-8 py-14 md:py-16 text-center text-white">
            <h2 className="font-display text-xl md:text-2xl font-bold tracking-tight">
              Chưa có tài khoản?
            </h2>
            <p className="mt-2 text-sm text-white/80 font-medium">
              Thử {APP_NAME} miễn phí ngay hôm nay.
            </p>
            <div className="mt-6">
              <Button size="lg" variant="dark" onClick={() => navigate('/login')}>
                Bắt đầu miễn phí
              </Button>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  )
}
