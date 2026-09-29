import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { PublicHeader, PublicFooter } from '../../components/public/PublicLayout'
import { APP_NAME, SUPPORT_EMAIL } from '../../config/constants'

const SECTIONS = [
  {
    id: 'collect',
    title: '1. Thông tin thu thập',
    content: `${APP_NAME} thu thập email hoặc tài khoản Google dùng để đăng nhập, tên, ảnh do bạn tải lên, và dữ liệu sức khỏe tự nhập (bước chân, thuốc, cân nặng). Chúng tôi không thu thập dữ liệu vị trí.`,
  },
  {
    id: 'purpose',
    title: '2. Mục đích sử dụng',
    content: 'Dữ liệu được dùng để cung cấp tính năng ứng dụng (lưu kỷ niệm, gửi lời chúc, nhắc thuốc) và cải thiện trải nghiệm người dùng. Chúng tôi không bán dữ liệu cho bên thứ ba.',
  },
  {
    id: 'storage',
    title: '3. Lưu trữ & bảo mật',
    content: 'Dữ liệu và ảnh được lưu trên máy chủ do chúng tôi quản lý và được sao lưu định kỳ. Kết nối sử dụng HTTPS. Phiên đăng nhập dùng token có thời hạn.',
  },
  {
    id: 'rights',
    title: '4. Quyền của bạn',
    content: 'Bạn có quyền xem, sửa, tải xuống hoặc yêu cầu xoá dữ liệu cá nhân bất kỳ lúc nào, bằng cách xoá tài khoản trong Cài đặt hoặc liên hệ trang Hỗ trợ.',
  },
  {
    id: 'sharing',
    title: '5. Chia sẻ trong gia đình',
    content: 'Kỷ niệm và lời chúc được chia sẻ với tất cả thành viên cùng nhóm gia đình. Dữ liệu sức khỏe của Ông bà có thể được xem bởi Con cháu cùng nhóm.',
  },
  {
    id: 'contact',
    title: '6. Liên hệ',
    content: SUPPORT_EMAIL
      ? `Mọi câu hỏi về bảo mật, liên hệ: ${SUPPORT_EMAIL}`
      : 'Mọi câu hỏi về bảo mật, vui lòng dùng trang Hỗ trợ trong ứng dụng.',
  },
]

export default function PublicPrivacyPage() {
  const [activeId, setActiveId] = useState(SECTIONS[0].id)

  const scrollTo = (id: string) => {
    setActiveId(id)
    const el = document.getElementById(`section-${id}`)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="min-h-screen bg-surface">
      <PublicHeader />
      <main>
        {/* Hero */}
        <section className="bg-warm-50 py-12 md:py-16 border-b border-border/60">
          <div className="max-w-5xl mx-auto px-5 md:px-8">
            <div className="flex items-center gap-4">
              <span className="w-12 h-12 rounded-xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0">
                <Icon name="shield" size={24} />
              </span>
              <div>
                <h1 className="font-display text-2xl md:text-[32px] font-bold text-ink tracking-tight">
                  Chính sách bảo mật
                </h1>
                <p className="text-sm text-ink-faint mt-1">Cập nhật lần cuối: 24/06/2026</p>
              </div>
            </div>
          </div>
        </section>

        {/* Content */}
        <section className="py-10 md:py-16">
          <div className="max-w-5xl mx-auto px-5 md:px-8">
            <div className="flex flex-col md:flex-row gap-8 md:gap-12">
              {/* Sidebar */}
              <aside className="md:w-52 flex-shrink-0">
                <nav className="md:sticky md:top-24 flex flex-row md:flex-col gap-1 overflow-x-auto md:overflow-visible pb-2 md:pb-0">
                  {SECTIONS.map(s => (
                    <button
                      key={s.id}
                      onClick={() => scrollTo(s.id)}
                      className={`text-left text-xs font-semibold px-3 py-2 rounded-xl whitespace-nowrap md:whitespace-normal transition-colors flex-shrink-0 md:flex-shrink ${
                        activeId === s.id
                          ? 'bg-primary/10 text-primary'
                          : 'text-ink-soft hover:text-primary hover:bg-primary/5'
                      }`}
                    >
                      {s.title}
                    </button>
                  ))}
                </nav>
              </aside>

              {/* Main content */}
              <div className="flex-1 flex flex-col gap-8">
                {SECTIONS.map(s => (
                  <div
                    key={s.id}
                    id={`section-${s.id}`}
                    className="scroll-mt-24"
                  >
                    <h2 className="font-display text-base font-bold text-ink mb-3">{s.title}</h2>
                    <p className="text-sm text-ink-soft font-medium leading-relaxed">{s.content}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  )
}
