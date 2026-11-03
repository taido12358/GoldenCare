import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon, IconName } from '../../components/Icon'
import { Avatar } from '../../components/Avatar'
import { PublicHeader, PublicFooter, PublicPageHero, PublicCtaSection } from '../../components/public/PublicLayout'
import { PhoneMockup } from '../../components/public/PhoneMockup'
import { PLANS } from '../../config/constants'

// Thiết kế `02 · Trang công khai` → "Giới thiệu". Tên + chức danh nhóm giữ nguyên như code trước redesign:
// đặc tả ghi "CHỨC DANH CHƯA CHỐT — hỏi Bên A trước khi sửa".
// Ảnh nhóm/thành viên: `web/public/team/*.png` (lấy đúng bộ ảnh bản production đang dùng). Ảnh lỗi/thiếu thì
// thẻ tự quay về chữ viết tắt, ảnh nhóm tự ẩn.
const TEAM_PHOTO = '/team/all-team.png'
const TEAM = [
  { name: 'Nguyễn Anh Phương', role: 'CEO', photo: '/team/anh-phuong.png' },
  { name: 'Đỗ Tiến Tài', role: 'CTO', photo: '/team/tien-tai.png' },
  { name: 'Nguyễn Thảo Phương', role: 'CMO', photo: '/team/thao-phuong.png' },
  { name: 'Trương Đình Huy', role: 'COO', photo: '/team/dinh-huy.png' },
  { name: 'Lương Bảo Minh', role: 'CPO', photo: '/team/bao-minh.png' },
  { name: 'Vũ Hương Linh', role: 'CFO', photo: '/team/huong-linh.png' },
]

/** Ảnh thành viên vuông bo góc; ảnh lỗi/thiếu → chữ viết tắt (Avatar). */
function MemberPhoto({ name, photo }: { name: string; photo: string }) {
  const [broken, setBroken] = useState(false)
  if (broken) return <Avatar name={name.split(' ').pop()} size="xl" className="!w-20 !h-20 !rounded-2xl" />
  return (
    <img
      src={photo}
      alt={`Ảnh ${name}`}
      width={80}
      height={80}
      loading="lazy"
      onError={() => setBroken(true)}
      className="w-20 h-20 rounded-2xl object-cover object-top bg-warm-100"
    />
  )
}

/** Ảnh cả nhóm; thiếu ảnh thì ẩn hẳn khối (không để khung trống). */
function TeamPhoto() {
  const [broken, setBroken] = useState(false)
  if (broken) return null
  return (
    // Khung theo đúng tỉ lệ ảnh gốc (1062×478) để không cắt mất ai trong ảnh.
    <figure className="mt-8 overflow-hidden rounded-4xl shadow-lg bg-warm-100">
      <img
        src={TEAM_PHOTO}
        alt="Sáu thành viên nhóm Golden Memories chụp ảnh cùng nhau"
        width={1062}
        height={478}
        loading="lazy"
        onError={() => setBroken(true)}
        className="w-full aspect-[1062/478] object-cover object-center"
      />
    </figure>
  )
}

const TEAM_STATS = [
  { value: '6', label: 'Thành viên' },
  { value: '8 tháng', label: 'Nghiên cứu & xây dựng' },
  { value: '∞', label: 'Kỷ niệm được lưu giữ' },
]

const PROMISES: { icon: IconName; title: string; desc: string }[] = [
  { icon: 'lock', title: 'Riêng tư là mặc định', desc: 'Số liệu sức khoẻ của ông bà chỉ hiện khi chính ông bà bật chia sẻ. Không có ngoại lệ cho quản trị gia đình.' },
  { icon: 'image', title: 'Ảnh của bạn không bị xoá', desc: 'Khi hạ gói, chúng tôi chỉ khoá việc tải ảnh mới. Toàn bộ ảnh cũ vẫn còn nguyên và xem được.' },
  { icon: 'users', title: 'Ông bà không phải người dùng hạng hai', desc: 'Giao diện ông bà được thiết kế riêng từ đầu, không phải bản thu nhỏ của giao diện con cháu.' },
]

const FACTS = [
  { value: '3 thế hệ', label: 'Thiết kế cho cả nhà' },
  { value: '2 giao diện', label: 'Con cháu và ông bà' },
  { value: 'Âm + Dương', label: 'Lịch song song mọi màn' },
  { value: `${PLANS.free.storageGb} GB`, label: 'Miễn phí cho gia đình' },
]

const eyebrow = 'text-xs font-extrabold uppercase tracking-[0.14em] text-primary-dark'

export default function AboutPage() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-bg">
      <PublicHeader />
      <main>
        <PublicPageHero
          eyebrow="Về chúng tôi"
          title={<>Làm phần mềm cho<br />những người ít dùng phần mềm nhất</>}
          subtitle="Golden Memories bắt đầu từ một câu hỏi: vì sao ông bà có điện thoại thông minh nhưng vẫn không dùng được ứng dụng nào của con cháu?"
        >
          <dl className="mt-8 flex flex-wrap justify-center gap-10 md:gap-14">
            {TEAM_STATS.map((s, i) => (
              <div key={s.label} className="flex flex-col-reverse items-center gap-1 animate-scale-in" style={{ animationDelay: `${80 + i * 60}ms`, opacity: 0 }}>
                <dt className="text-xs text-ink-soft">{s.label}</dt>
                <dd className="font-display text-[32px] font-extrabold text-primary-dark leading-none animate-number-pop" style={{ animationDelay: `${100 + i * 60}ms` }}>{s.value}</dd>
              </div>
            ))}
          </dl>
        </PublicPageHero>

        <section className="bg-surface px-4 md:px-6 lg:px-8 py-14 md:py-20">
          <div className="max-w-[1000px] mx-auto flex flex-col md:flex-row items-center gap-10 md:gap-16">
            <div className="flex-1 min-w-0 animate-slide-up" style={{ opacity: 0 }}>
              <p className={eyebrow}>Nguồn cảm hứng</p>
              <h2 className="mt-3 font-display text-[28px] md:text-[34px] font-extrabold text-ink leading-tight">Từ một nỗi nhớ<br />đã tạo nên tất cả</h2>
              <div className="mt-5 space-y-4 text-base text-ink-soft leading-relaxed">
                <p>Phần lớn ứng dụng gia đình được thiết kế cho người trẻ: chữ nhỏ, nhiều tầng menu, đầy thông báo quảng cáo và nhắc nâng cấp. Ông bà mở ra một lần rồi thôi.</p>
                <p>Chúng tôi làm ngược lại. Ông bà có một giao diện riêng: chữ lớn, mỗi màn hình chỉ vài nút, không bao giờ thấy màn hình thanh toán hay cảnh báo hết dung lượng. Con cháu vẫn có đầy đủ tính năng ở giao diện của mình.</p>
                <p>Và vì là sản phẩm cho gia đình Việt, lịch âm không phải là tuỳ chọn phụ — ngày giỗ, rằm, mùng một luôn hiện song song với ngày dương trên mọi màn hình lịch.</p>
              </div>
            </div>
            <div className="flex-shrink-0 h-[460px] overflow-hidden" aria-hidden>
              <div className="scale-[0.88] origin-top"><PhoneMockup screen="memories" /></div>
            </div>
          </div>
        </section>

        <section className="bg-primary-light px-4 md:px-6 lg:px-8 py-14 md:py-16 text-center">
          <blockquote className="max-w-3xl mx-auto font-display text-[22px] md:text-[30px] font-extrabold text-ink leading-snug">
            “Chúng tôi tin rằng công nghệ không chỉ giúp mọi người kết nối nhanh hơn — mà còn có thể giúp họ nhớ nhau nhiều hơn.”
          </blockquote>
          <p className={`mt-5 ${eyebrow}`}>— Sứ mệnh của Golden Memories</p>
        </section>

        <section className="bg-surface px-4 md:px-6 lg:px-8 py-14 md:py-20">
          <div className="max-w-[900px] mx-auto text-center">
            <p className="inline-flex items-center gap-2 rounded-full bg-primary-light px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.12em] text-primary-dark">
              <Icon name="users" size={16} /> Human of Golden Memories
            </p>
            <h2 className="mt-3 font-display text-[28px] md:text-[36px] font-extrabold text-ink">Nhóm thực hiện</h2>
            <p className="mt-3 text-base text-ink-soft max-w-xl mx-auto">
              Sáu sinh viên trường Đại học FPT, tám tháng nghiên cứu và xây dựng — làm cho những khoảnh khắc gia đình không bị bỏ lỡ.
            </p>
            <TeamPhoto />
            <ul className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-4">
              {TEAM.map((m, i) => (
                <li key={m.name} className="bg-primary-light border border-border rounded-2.5xl px-4 py-6 flex flex-col items-center gap-3 animate-scale-in hover:-translate-y-1 hover:shadow-md transition-all duration-200" style={{ animationDelay: `${i * 50}ms`, opacity: 0 }}>
                  <MemberPhoto name={m.name} photo={m.photo} />
                  <span>
                    <span className="block text-sm md:text-base font-bold text-ink leading-tight">{m.name}</span>
                    <span className="block mt-1 text-xs font-extrabold text-primary-dark">{m.role}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-4 rounded-2.5xl bg-primary-light border border-border px-5 py-4 text-left text-sm text-ink-soft leading-relaxed">
              Golden Memories là dự án sinh viên — được tạo ra từ tấm lòng, không phải từ ngân sách. Mỗi dòng mã, mỗi pixel thiết kế đều mang theo tình cảm của chúng tôi dành cho những gia đình Việt Nam.
            </p>
          </div>
        </section>

        <section className="bg-bg px-4 md:px-6 lg:px-8 py-14 md:py-20">
          <div className="max-w-[1176px] mx-auto">
            <h2 className="text-center font-display text-[28px] md:text-[36px] font-extrabold text-ink">Ba điều chúng tôi không đánh đổi</h2>
            <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
              {PROMISES.map((p, i) => (
                <div key={p.title} className="bg-surface border border-border rounded-3xl p-6 animate-scale-in hover:-translate-y-0.5 hover:shadow-md transition-all duration-200" style={{ animationDelay: `${i * 60}ms`, opacity: 0 }}>
                  <span className="inline-flex h-9 w-12 items-center justify-center rounded-full bg-primary-light text-primary-dark"><Icon name={p.icon} size={22} /></span>
                  <h3 className="mt-4 font-sans text-base font-extrabold text-ink">{p.title}</h3>
                  <p className="mt-2 text-sm text-ink-soft leading-relaxed">{p.desc}</p>
                </div>
              ))}
            </div>
            <dl className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
              {FACTS.map((f, i) => (
                <div key={f.label} className="bg-surface border border-border rounded-3xl px-4 py-6 text-center flex flex-col-reverse gap-1 animate-scale-in hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" style={{ animationDelay: `${i * 50}ms`, opacity: 0 }}>
                  <dt className="text-xs text-ink-soft">{f.label}</dt>
                  <dd className="text-lg font-extrabold text-primary-dark">{f.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <div className="bg-bg">
          <PublicCtaSection
            title="Bắt đầu với gia đình của bạn"
            subtitle="Tạo gia đình, mời ông bà, thêm kỷ niệm đầu tiên — tất cả miễn phí."
            cta="Tạo gia đình miễn phí"
            onClick={() => navigate('/login')}
          />
        </div>
      </main>
      <PublicFooter />
    </div>
  )
}
