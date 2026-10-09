import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { PublicHeader, PublicFooter } from '../../components/public/PublicLayout'
import { APP_NAME, SUPPORT_EMAIL } from '../../config/constants'

const SECTIONS = [
  {
    id: 'collect',
    title: '1. Thông tin thu thập',
    items: [
      { label: 'Thông tin tài khoản:', desc: 'Họ và tên đầy đủ, địa chỉ email, số điện thoại và ảnh đại diện khi bạn đăng ký.' },
      { label: 'Nội dung gia đình:', desc: 'Ảnh, video, ghi chú, sự kiện và những câu chuyện mà bạn tự nguyện tải lên để chia sẻ với thành viên trong gia đình.' },
      { label: 'Thông tin thiết bị:', desc: 'Loại thiết bị, hệ điều hành, địa chỉ IP và thông tin trình duyệt để đảm bảo hiệu suất và bảo mật.' },
      { label: 'Dữ liệu sử dụng:', desc: 'Cách bạn tương tác với ứng dụng, các tính năng được sử dụng thường xuyên để chúng tôi cải thiện dịch vụ.' },
    ],
    note: 'Chúng tôi chỉ thu thập những thông tin thực sự cần thiết để vận hành dịch vụ. Chúng tôi không bao giờ bán thông tin của bạn cho bên thứ ba với mục đích thương mại.',
  },
  {
    id: 'purpose',
    title: '2. Cách sử dụng',
    items: [
      { label: 'Cá nhân hóa trải nghiệm:', desc: 'Hiển thị nội dung phù hợp, gợi ý kỷ niệm theo ngày đặc biệt và tạo album tự động theo chủ đề.' },
      { label: 'Cải thiện dịch vụ:', desc: 'Phân tích cách người dùng sử dụng ứng dụng để phát triển tính năng mới và khắc phục lỗi.' },
      { label: 'Giao tiếp với bạn:', desc: 'Gửi thông báo về tính năng mới, cập nhật bảo mật và phản hồi yêu cầu hỗ trợ.' },
    ],
    note: null,
  },
  {
    id: 'photos',
    title: '3. Ảnh & nội dung gia đình',
    items: [
      { label: 'Quyền sở hữu:', desc: 'Bạn giữ toàn quyền sở hữu đối với tất cả nội dung bạn tạo ra hoặc tải lên. Golden Memories không có bất kỳ quyền nào đối với nội dung cá nhân và gia đình của bạn.' },
      { label: 'Giấy phép hạn chế:', desc: 'Bằng việc tải nội dung lên, bạn cấp cho chúng tôi quyền lưu trữ và hiển thị nội dung đó trong phạm vi dịch vụ, chỉ phục vụ cho mục đích cung cấp dịch vụ cho bạn.' },
      { label: 'Bảo vệ riêng tư:', desc: 'Chỉ thành viên trong Family Group của bạn mới có thể xem nội dung. Chúng tôi không công khai, không đề xuất cho người lạ và không dùng ảnh của bạn cho bất kỳ mục đích nào khác.' },
    ],
    note: null,
  },
  {
    id: 'access',
    title: '4. Quyền truy cập',
    items: [
      { label: 'Xem dữ liệu:', desc: 'Bạn có thể xem toàn bộ dữ liệu của mình trong ứng dụng bất kỳ lúc nào.' },
      { label: 'Sửa dữ liệu:', desc: 'Bạn có quyền chỉnh sửa thông tin cá nhân, ảnh đại diện và nội dung đã đăng tải.' },
      { label: 'Xuất dữ liệu:', desc: 'Bạn có quyền xuất toàn bộ nội dung của mình bất kỳ lúc nào. Chúng tôi cam kết cung cấp công cụ xuất dữ liệu dưới định dạng phổ biến.' },
    ],
    note: null,
  },
  {
    id: 'delete',
    title: '5. Xóa dữ liệu',
    items: [
      { label: 'Xóa tài khoản:', desc: 'Bạn có thể xóa tài khoản bất cứ lúc nào bằng cách liên hệ với chúng tôi. Sau khi xóa, toàn bộ dữ liệu của bạn sẽ bị xóa vĩnh viễn khỏi hệ thống trong vòng 30 ngày.' },
      { label: 'Nguyên tắc bất biến:', desc: 'Ảnh đã lưu KHÔNG BAO GIỜ bị xóa khi thay đổi gói dịch vụ. Hủy gói chỉ khóa tải ảnh mới — ảnh cũ luôn an toàn.' },
    ],
    note: null,
  },
  {
    id: 'ai',
    title: '6. Tính năng AI (tùy chọn)',
    items: [
      { label: 'Mặc định tắt:', desc: 'Các tính năng AI chỉ hoạt động khi quản trị viên gia đình bật trong Cài đặt. Khi tắt, không có nội dung nào của gia đình được gửi tới dịch vụ AI.' },
      { label: 'Dữ liệu được xử lý:', desc: 'Tùy tính năng bạn dùng: ảnh thu nhỏ của một kỷ niệm (khi bạn bấm "Gợi ý từ ảnh"), tên hiển thị người nhận và dịp lễ (khi nhờ AI soạn nháp lời chúc), ảnh đơn thuốc (khi quét đơn thuốc) và nội dung lời nhắc đọc thành tiếng (nếu được bật). Bản tin tuần chỉ dùng số liệu tổng hợp, tên người được thay bằng ký hiệu trước khi gửi đi.' },
      { label: 'Bên xử lý:', desc: 'Nội dung được gửi qua nền tảng OpenRouter tới nhà cung cấp mô hình AI tương ứng để xử lý. Gợi ý ảnh và soạn nháp lời chúc chỉ là bản nháp — bạn xem và chỉnh sửa rồi mới lưu hoặc gửi. Máy chủ của Golden Memories không gửi bản ghi âm "Kể chuyện" tới nhà cung cấp AI nào (chữ tự nhận dạng, nếu có, do chính trình duyệt của bạn tạo).' },
      { label: 'Lưu trữ:', desc: 'Chúng tôi chỉ ghi số lượt dùng và chi phí (không ghi nội dung) trong tối đa 90 ngày. Ảnh đơn thuốc được xóa khỏi máy chủ sau khi quét thành công.' },
      { label: 'Dữ liệu sức khỏe:', desc: 'Bản tin tuần chỉ tổng hợp thông tin của người thân đã đồng ý chia sẻ sức khỏe với gia đình. Mỗi thành viên con cháu có thể tắt nhận bản tin trong Cài đặt.' },
    ],
    note: 'Chúng tôi không dùng AI để chẩn đoán hay tư vấn y tế.',
  },
  {
    id: 'family-tree',
    title: '7. Cây dòng họ',
    items: [
      { label: 'Dữ liệu về người thân:', desc: 'Khi quản trị dòng họ dựng "cây dòng họ", cây có thể chứa tên, giới tính, ngày/năm sinh, ảnh và tiểu sử của người thân — kể cả người chưa dùng ứng dụng và người đã mất. Người nhập dữ liệu chịu trách nhiệm chỉ nhập thông tin mà họ có quyền chia sẻ.' },
      { label: 'Người đang sống:', desc: 'Với người còn sống, cả dòng họ chỉ thấy tên, ảnh và quan hệ. Ngày sinh đầy đủ, âm lịch, tiểu sử chỉ hiện cho chính chủ, quản trị dòng họ và thành viên cùng nhánh. Người đã mất hiển thị đầy đủ trong dòng họ (trừ khi quản trị chọn hạn chế).' },
      { label: 'Ai được xem và sửa:', desc: 'Chỉ thành viên của dòng họ xem được cây. Chỉ quản trị dòng họ và quản trị nhánh được thêm, sửa, xoá; chính chủ sửa được tiểu sử và ảnh của mình. Mọi thay đổi được ghi nhật ký (ai sửa gì, khi nào) để khôi phục khi nhầm.' },
      { label: 'Quyền yêu cầu ẩn hoặc xoá:', desc: 'Bất kỳ ai có tên trên cây có quyền yêu cầu ẩn chi tiết hoặc xoá hồ sơ của mình bằng cách nhờ quản trị dòng họ hoặc liên hệ chúng tôi; chúng tôi xử lý trong vòng 7 ngày.' },
      { label: 'Khi bạn xoá tài khoản:', desc: 'Liên kết giữa tài khoản và hồ sơ trên cây được gỡ bỏ; hồ sơ trên cây vẫn giữ tên đã nhập để cây không bị đứt, trừ khi bạn yêu cầu xoá hồ sơ đó. Chúng tôi không dùng dữ liệu cây vào quảng cáo và không chia sẻ ra ngoài dòng họ.' },
    ],
    note: 'Cây dòng họ hiện được mở dần cho một số dòng họ thử nghiệm.',
  },

  {
    id: 'security',
    title: '8. Bảo mật',
    items: [
      { label: 'Mã hóa:', desc: 'Tất cả kết nối sử dụng HTTPS/TLS. Dữ liệu được mã hóa khi lưu trữ và truyền tải.' },
      { label: 'Sao lưu:', desc: 'Dữ liệu được sao lưu tự động hàng ngày trên máy chủ tại Việt Nam.' },
      { label: 'Phiên đăng nhập:', desc: 'Sử dụng token xác thực có thời hạn, tự động hết hiệu lực để bảo vệ tài khoản.' },
    ],
    note: null,
  },
  {
    id: 'contact',
    title: '9. Liên hệ',
    items: [
      {
        label: 'Thắc mắc về bảo mật:',
        desc: SUPPORT_EMAIL
          ? `Liên hệ trực tiếp: ${SUPPORT_EMAIL}`
          : 'Vui lòng sử dụng trang Hỗ trợ trong ứng dụng hoặc liên hệ đội ngũ hỗ trợ.',
      },
    ],
    note: null,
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
        <section className="bg-surface pt-[100px] pb-12 border-b border-border/40">
          <div className="max-w-5xl mx-auto px-5 md:px-8">
            <div className="flex items-center gap-2 mb-5">
              <Icon name="shield" size={13} className="text-primary" />
              <span className="text-xs font-semibold text-primary uppercase tracking-wider">Pháp lý</span>
              <span className="mx-2 text-border">·</span>
              <span className="text-xs text-ink-faint">Cập nhật lần cuối: 6 tháng 10, 2026</span>
            </div>
            <h1 className="font-display text-3xl md:text-[52px] font-bold text-ink tracking-tight leading-tight mb-5">
              Chính sách <span className="text-primary">bảo mật</span>
            </h1>
            <p className="text-base md:text-[18px] text-ink-soft font-medium leading-relaxed max-w-2xl">
              Tại {APP_NAME}, chúng tôi hiểu rằng những kỷ niệm gia đình là vô giá và không thể thay thế. Chính sách này giải thích rõ ràng cách chúng tôi thu thập, sử dụng và bảo vệ thông tin cá nhân của bạn, với cam kết về sự riêng tư và tin cậy tuyệt đối.
            </p>
          </div>
        </section>

        {/* Content */}
        <section className="py-10 md:py-16">
          <div className="max-w-5xl mx-auto px-5 md:px-8">
            <div className="flex flex-col md:flex-row gap-8 md:gap-12">
              {/* Sidebar TOC */}
              <aside className="md:w-56 flex-shrink-0">
                <nav className="md:sticky md:top-24 flex flex-row md:flex-col gap-1 overflow-x-auto md:overflow-visible pb-2 md:pb-0">
                  <p className="hidden md:block text-[10px] font-bold text-ink-faint uppercase tracking-widest mb-2 px-3">Nội dung</p>
                  {SECTIONS.map((s, i) => (
                    <button
                      key={s.id}
                      onClick={() => scrollTo(s.id)}
                      className={`text-left text-xs font-semibold px-3 py-2.5 rounded-xl whitespace-nowrap md:whitespace-normal transition-colors flex-shrink-0 md:flex-shrink flex items-center gap-2 ${
                        activeId === s.id
                          ? 'bg-primary/10 text-primary'
                          : 'text-ink-soft hover:text-primary hover:bg-primary/5'
                      }`}
                    >
                      <span className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center flex-shrink-0 ${activeId === s.id ? 'bg-primary text-white' : 'bg-warm-50 text-ink-faint'}`}>{i+1}</span>
                      <span className="hidden md:inline">{s.title.replace(/^\d+\. /, '')}</span>
                    </button>
                  ))}
                </nav>
              </aside>

              {/* Main content */}
              <div className="flex-1 flex flex-col gap-10">
                {SECTIONS.map((s, idx) => (
                  <div key={s.id} id={`section-${s.id}`} className="scroll-mt-24">
                    <div className="flex items-center gap-3 mb-4">
                      <span className="text-xs font-bold text-primary/60">{String(idx+1).padStart(2,'0')} —</span>
                      <h2 className="font-display text-xl md:text-[26px] font-bold text-ink">{s.title.replace(/^\d+\. /, '')}</h2>
                    </div>
                    <div className="flex flex-col gap-3">
                      {s.items.map((item, j) => (
                        <div key={j} className="flex flex-col gap-1">
                          {item.label && (
                            <span className="text-sm font-bold text-ink">{item.label}</span>
                          )}
                          <p className="text-sm md:text-[17px] text-ink-soft font-medium leading-relaxed">{item.desc}</p>
                        </div>
                      ))}
                      {s.note && (
                        <div className="flex items-start gap-3 bg-warm-50 rounded-xl p-4 mt-2">
                          <span className="text-base flex-shrink-0">💡</span>
                          <p className="text-sm md:text-[16px] text-ink-soft font-medium leading-relaxed">{s.note}</p>
                        </div>
                      )}
                    </div>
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
