import { useNavigate } from 'react-router-dom'
import { Icon, IconName } from '../../components/Icon'
import { PublicHeader, PublicFooter, PublicPageHero, PublicCtaSection } from '../../components/public/PublicLayout'
import { PhoneMockup } from '../../components/public/PhoneMockup'

// Thiết kế `02 · Trang công khai` → "Cách hoạt động": 4 khối xen kẽ ảnh/chữ, nền luân phiên trắng / bg.

type PhoneScreen = 'memories' | 'connect' | 'greeting' | 'story'

const BLOCKS: { icon: IconName; label: string; title: string; points: string[]; screen: PhoneScreen }[] = [
  {
    icon: 'image',
    label: 'Ký ức & ảnh',
    title: 'Gom ảnh theo từng kỷ niệm, không phải một kho ảnh lộn xộn',
    points: [
      'Mỗi kỷ niệm có ngày, mô tả, người có mặt và nhiều ảnh',
      'Ghi âm giọng ông bà kể chuyện, tự chuyển thành chữ',
      'Bình luận và thả tim ngay dưới mỗi kỷ niệm',
      'Chọn chia sẻ trong gia đình nhỏ hay cả dòng họ',
    ],
    screen: 'memories',
  },
  {
    icon: 'calendar',
    label: 'Lịch âm – dương',
    title: 'Ngày giỗ tính theo âm lịch, nhắc theo dương lịch',
    points: [
      'Mỗi ô ngày hiện cả số dương và số âm, mùng 1 và rằm tô màu',
      'Giỗ, sinh nhật, ngày lễ lặp lại hằng năm theo âm lịch',
      'Nhắc trước nhiều ngày, kèm việc cần chuẩn bị',
      'Xuất ra file .ics để đồng bộ với lịch điện thoại',
    ],
    screen: 'connect',
  },
  {
    icon: 'heart',
    label: 'Sức khoẻ ông bà',
    title: 'Theo dõi nhẹ nhàng, chỉ khi ông bà đồng ý',
    points: [
      'Nhắc uống thuốc kèm ảnh viên thuốc để không nhầm',
      'Ông bà bấm một nút: Tôi khoẻ / Hơi mệt / Gọi cho tôi',
      'Đếm bước chân, ghi ly nước, tính BMI',
      'Con cháu chỉ thấy số liệu khi ông bà bật chia sẻ',
    ],
    screen: 'greeting',
  },
  {
    icon: 'share',
    label: 'Cây gia phả',
    title: 'Thấy rõ từng đời, cả bên nội lẫn bên ngoại',
    points: [
      'Hiển thị theo đời F1, F2, F3…',
      'Thêm cha mẹ, vợ chồng, con cái bằng vài thao tác',
      'Nhập hàng loạt từ danh sách có sẵn hoặc file GEDCOM',
      'Xuất ra để in treo tường ngày họp họ',
    ],
    screen: 'story',
  },
]

export default function HowItWorksPage() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-bg">
      <PublicHeader />
      <main>
        <PublicPageHero
          eyebrow="Cách hoạt động"
          title={<>Bốn việc Golden Memories<br />làm cho gia đình bạn</>}
          subtitle="Mỗi tính năng dưới đây đều có hai phiên bản: đầy đủ cho con cháu và tối giản cho ông bà."
        />

        {BLOCKS.map((b, i) => {
          const flip = i % 2 === 1
          return (
            <section key={b.label} className={`${flip ? 'bg-surface' : 'bg-bg'} px-4 md:px-6 lg:px-8 py-12 md:py-16`}>
              <div className={`max-w-[1176px] mx-auto flex flex-col ${flip ? 'md:flex-row-reverse' : 'md:flex-row'} items-center gap-8 md:gap-14`}>
                <div className={`flex-shrink-0 rounded-4xl ${flip ? 'bg-bg' : 'bg-surface'} border border-border px-8 pt-6 h-[340px] overflow-hidden`} aria-hidden>
                  <div className="scale-[0.78] origin-top"><PhoneMockup screen={b.screen} /></div>
                </div>
                <div className="flex-1 min-w-0 w-full animate-slide-up" style={{ animationDelay: '80ms', opacity: 0 }}>
                  <span className="inline-flex h-9 w-12 items-center justify-center rounded-full bg-primary-light text-primary-dark"><Icon name={b.icon} size={22} /></span>
                  <p className="mt-3 text-xs font-extrabold uppercase tracking-[0.12em] text-primary-dark">{b.label}</p>
                  <h2 className="mt-2 font-display text-[24px] md:text-[28px] font-extrabold text-ink leading-tight">{b.title}</h2>
                  <ul className="mt-5 space-y-3">
                    {b.points.map((p, pi) => (
                      <li key={p} className="flex items-start gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-sm text-ink animate-slide-right hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" style={{ animationDelay: `${pi * 60}ms`, opacity: 0 }}>
                        <Icon name="check" size={18} className="text-sage flex-shrink-0 mt-0.5" /> {p}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          )
        })}

        <PublicCtaSection
          title="Thử miễn phí, không cần thẻ"
          subtitle="Tạo gia đình trong 2 phút và mời ông bà bằng mã QR."
          cta="Bắt đầu ngay"
          onClick={() => navigate('/login')}
        />
      </main>
      <PublicFooter />
    </div>
  )
}
