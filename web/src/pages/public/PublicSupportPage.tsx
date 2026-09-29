import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { Button } from '../../components/Button'
import { PublicHeader, PublicFooter } from '../../components/public/PublicLayout'
import { APP_NAME, SUPPORT_EMAIL } from '../../config/constants'

type FaqItem = { q: string; a: string }
type FaqGroup = { group: string; items: FaqItem[] }

const FAQ_GROUPS: FaqGroup[] = [
  {
    group: 'Tài khoản',
    items: [
      {
        q: 'Tôi quên mật khẩu, phải làm gì?',
        a: 'Trên màn hình đăng nhập, chọn "Quên mật khẩu". Nhập email của bạn và làm theo hướng dẫn trong email để đặt lại mật khẩu.',
      },
      {
        q: 'Tôi có thể thay đổi tên hiển thị không?',
        a: 'Được. Vào Cài đặt → Hồ sơ cá nhân → chỉnh sửa tên và ảnh đại diện bất kỳ lúc nào.',
      },
      {
        q: 'Làm sao để xoá tài khoản?',
        a: 'Vào Cài đặt → Hồ sơ → Xoá tài khoản. Sau khi xoá, tất cả dữ liệu cá nhân sẽ bị xóa vĩnh viễn. Nội dung bạn đã đăng trong nhóm gia đình sẽ do người quản lý nhóm quyết định.',
      },
    ],
  },
  {
    group: 'Nhóm gia đình',
    items: [
      {
        q: 'Một tài khoản có thể tham gia bao nhiêu nhóm gia đình?',
        a: 'Bạn có thể tham gia tối đa 3 nhóm gia đình — ví dụ nhóm bên nội, bên ngoại và nhóm gia đình nhỏ của bạn.',
      },
      {
        q: 'Làm sao mời ông bà tham gia?',
        a: 'Vào trang Nhóm gia đình → Mời thành viên → gửi link hoặc mã QR cho ông bà. Ông bà chỉ cần bấm vào link là vào được, không cần biết email hay mật khẩu.',
      },
      {
        q: 'Ai có thể xoá thành viên khỏi nhóm?',
        a: 'Chỉ người tạo nhóm (Quản lý nhóm) mới có quyền xoá thành viên.',
      },
    ],
  },
  {
    group: 'Dữ liệu & ảnh',
    items: [
      {
        q: 'Ảnh của tôi có bị xoá nếu hết dung lượng không?',
        a: 'Không. Khi hết dung lượng, bạn chỉ bị khoá tải ảnh mới lên. Toàn bộ ảnh cũ vẫn được giữ nguyên vĩnh viễn.',
      },
      {
        q: 'Dữ liệu của tôi được lưu ở đâu?',
        a: `Dữ liệu được lưu trên máy chủ của ${APP_NAME} tại Việt Nam. Chúng tôi sao lưu tự động mỗi ngày và không chia sẻ dữ liệu với bên thứ ba.`,
      },
      {
        q: 'Tôi có thể tải xuống toàn bộ ảnh của mình không?',
        a: 'Chức năng xuất dữ liệu đang được phát triển. Hiện tại bạn có thể tải từng ảnh về máy từ màn hình xem ảnh.',
      },
    ],
  },
  {
    group: 'Gói dịch vụ',
    items: [
      {
        q: 'Tôi có thể huỷ gói bất kỳ lúc nào không?',
        a: 'Được. Vào Cài đặt → Gói dịch vụ → Huỷ gói. Gói vẫn còn hiệu lực đến hết chu kỳ đã thanh toán.',
      },
      {
        q: 'Có hoàn tiền khi huỷ gói không?',
        a: 'Trong vòng 7 ngày đầu, nếu dung lượng đã dùng không vượt gói miễn phí, chúng tôi hoàn tiền 100%. Liên hệ email hỗ trợ để yêu cầu.',
      },
    ],
  },
]

export default function PublicSupportPage() {
  const navigate = useNavigate()
  const [openItem, setOpenItem] = useState<string | null>(null)

  const toggleItem = (key: string) => setOpenItem(openItem === key ? null : key)

  return (
    <div className="min-h-screen bg-surface">
      <PublicHeader />
      <main>
        {/* Hero */}
        <section className="bg-warm-50 py-16 md:py-20">
          <div className="max-w-3xl mx-auto px-5 md:px-8 text-center">
            <span className="inline-block w-14 h-14 rounded-2xl bg-primary-light text-primary flex items-center justify-center mx-auto mb-5">
              <Icon name="heart" size={28} />
            </span>
            <h1 className="font-display text-3xl md:text-[40px] font-bold text-ink tracking-tight">
              Chúng tôi ở đây để hỗ trợ bạn
            </h1>
            <p className="mt-4 text-base text-ink-soft font-medium max-w-lg mx-auto">
              Tìm câu trả lời bên dưới, hoặc liên hệ trực tiếp với đội ngũ hỗ trợ của chúng tôi.
            </p>
          </div>
        </section>

        {/* FAQ */}
        <section className="py-12 md:py-20 bg-surface">
          <div className="max-w-3xl mx-auto px-5 md:px-8">
            <div className="flex flex-col gap-10">
              {FAQ_GROUPS.map(group => (
                <div key={group.group}>
                  <h2 className="font-display text-lg font-bold text-ink mb-4 flex items-center gap-2">
                    <span className="w-1.5 h-5 rounded-full bg-primary inline-block" />
                    {group.group}
                  </h2>
                  <div className="flex flex-col gap-2">
                    {group.items.map((item, i) => {
                      const key = `${group.group}-${i}`
                      const isOpen = openItem === key
                      return (
                        <div key={key} className="bg-surface border border-border/60 rounded-2xl overflow-hidden shadow-card">
                          <button
                            className="w-full flex items-center justify-between px-5 py-4 text-left gap-3"
                            onClick={() => toggleItem(key)}
                          >
                            <span className="text-sm font-semibold text-ink">{item.q}</span>
                            <Icon
                              name="caret-down"
                              size={18}
                              className={`text-ink-faint flex-shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                            />
                          </button>
                          {isOpen && (
                            <div className="px-5 pb-4 border-t border-border/40">
                              <p className="text-sm text-ink-soft font-medium leading-relaxed pt-3">{item.a}</p>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Contact */}
        <section className="py-12 md:py-16 bg-warm-50">
          <div className="max-w-xl mx-auto px-5 md:px-8">
            <div className="bg-surface rounded-card shadow-card p-8 text-center">
              <span className="inline-flex w-14 h-14 rounded-2xl bg-primary-light text-primary items-center justify-center mb-4">
                <Icon name="mail-heart" size={28} />
              </span>
              <h2 className="font-display text-xl font-bold text-ink mb-2">Vẫn cần trợ giúp?</h2>
              <p className="text-sm text-ink-soft font-medium mb-5">
                Đội ngũ hỗ trợ phản hồi trong vòng 1–2 ngày làm việc.
              </p>
              {SUPPORT_EMAIL ? (
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-primary text-white text-sm font-semibold hover:bg-primary-dark transition-colors"
                >
                  <Icon name="mail-heart" size={16} />
                  {SUPPORT_EMAIL}
                </a>
              ) : (
                <Button onClick={() => navigate('/login')}>Đăng nhập để liên hệ</Button>
              )}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="bg-figma-gradient">
          <div className="max-w-3xl mx-auto px-5 md:px-8 py-14 md:py-16 text-center text-white">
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
