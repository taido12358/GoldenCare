import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { PublicHeader, PublicFooter } from '../../components/public/PublicLayout'
import { APP_NAME } from '../../config/constants'

const SECTIONS = [
  {
    id: 'accept',
    title: '1. Chấp nhận điều khoản',
    content: `Khi tạo tài khoản và sử dụng ${APP_NAME}, bạn đồng ý với các điều khoản này. Nếu không đồng ý, vui lòng không sử dụng dịch vụ.`,
  },
  {
    id: 'account',
    title: '2. Tài khoản',
    content: 'Bạn chịu trách nhiệm về thông tin đăng nhập của mình và mọi hoạt động dưới tài khoản. Bạn cần đủ 16 tuổi, hoặc có sự đồng ý của người giám hộ, để tạo tài khoản.',
  },
  {
    id: 'content',
    title: '3. Nội dung của bạn',
    content: `Ảnh, kỷ niệm, lời chúc bạn đăng tải thuộc về bạn và gia đình bạn. Bạn cho phép chúng tôi lưu trữ và hiển thị nội dung đó cho các thành viên trong nhóm gia đình bạn chọn. Bạn cam kết không đăng nội dung vi phạm pháp luật hoặc xâm phạm quyền của người khác.`,
  },
  {
    id: 'health',
    title: '4. Thông tin sức khỏe',
    content: `Các tính năng nhắc thuốc, theo dõi bước chân, cân nặng chỉ mang tính hỗ trợ ghi nhớ, KHÔNG thay thế tư vấn, chẩn đoán hay điều trị của bác sĩ. ${APP_NAME} không chịu trách nhiệm về quyết định y tế dựa trên thông tin trong ứng dụng.`,
  },
  {
    id: 'plans',
    title: '5. Gói dịch vụ',
    content: 'Hiện tại dịch vụ được cung cấp miễn phí trong giới hạn dung lượng của gói. Các gói trả phí (nếu có) sẽ được công bố rõ giá và điều kiện trước khi bạn thanh toán.',
  },
  {
    id: 'terminate',
    title: '6. Chấm dứt',
    content: 'Bạn có thể xoá tài khoản bất kỳ lúc nào trong Cài đặt. Chúng tôi có thể khoá tài khoản vi phạm điều khoản hoặc gây hại cho hệ thống.',
  },
  {
    id: 'liability',
    title: '7. Giới hạn trách nhiệm',
    content: 'Dịch vụ được cung cấp "như hiện có". Chúng tôi cố gắng bảo đảm hoạt động ổn định và sao lưu dữ liệu nhưng không cam kết dịch vụ không gián đoạn hay không có lỗi.',
  },
  {
    id: 'changes',
    title: '8. Thay đổi điều khoản',
    content: 'Chúng tôi có thể cập nhật điều khoản và sẽ thông báo trong ứng dụng khi có thay đổi quan trọng.',
  },
]

export default function PublicTermsPage() {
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
                  Điều khoản sử dụng
                </h1>
                <p className="text-sm text-ink-faint mt-1">Bản nháp — chờ rà soát pháp lý</p>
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
