import { Card } from '../../components/Card'
import { PageHeader } from '../../components/PageHeader'
import { Icon } from '../../components/Icon'
import { APP_NAME, SUPPORT_EMAIL } from '../../config/constants'

export default function PrivacyPolicyPage() {
  const sections = [
    { title: '1. Thông tin thu thập', content: `${APP_NAME} thu thập email hoặc tài khoản Google dùng để đăng nhập, tên, ảnh do bạn tải lên, và dữ liệu sức khỏe tự nhập (bước chân, thuốc, cân nặng). Chúng tôi không thu thập dữ liệu vị trí.` },
    { title: '2. Mục đích sử dụng', content: 'Dữ liệu được dùng để cung cấp tính năng ứng dụng (lưu kỷ niệm, gửi lời chúc, nhắc thuốc) và cải thiện trải nghiệm người dùng. Chúng tôi không bán dữ liệu cho bên thứ ba.' },
    { title: '3. Lưu trữ & bảo mật', content: 'Dữ liệu và ảnh được lưu trên máy chủ do chúng tôi quản lý và được sao lưu định kỳ. Kết nối sử dụng HTTPS. Phiên đăng nhập dùng token có thời hạn.' },
    { title: '4. Quyền của bạn', content: 'Bạn có quyền xem, sửa, tải xuống hoặc yêu cầu xoá dữ liệu cá nhân bất kỳ lúc nào, bằng cách xoá tài khoản trong Cài đặt hoặc liên hệ trang Hỗ trợ.' },
    { title: '5. Chia sẻ trong gia đình', content: 'Kỷ niệm và lời chúc được chia sẻ với tất cả thành viên cùng nhóm gia đình. Dữ liệu sức khỏe của người thân có thể được xem bởi Con cháu cùng nhóm.' },
    { title: '6. Tính năng AI (tùy chọn)', content: 'Mặc định tắt; chỉ hoạt động khi quản trị viên gia đình bật trong Cài đặt. Khi bật, tùy tính năng bạn dùng, nội dung cần xử lý (ảnh thu nhỏ của kỷ niệm khi bạn bấm "Gợi ý từ ảnh", tên người nhận và dịp lễ khi nhờ soạn nháp lời chúc, ảnh đơn thuốc khi quét, số liệu tổng hợp của bản tin tuần) được gửi qua OpenRouter tới nhà cung cấp mô hình AI để xử lý. Kết quả chỉ là gợi ý và luôn chỉnh sửa được; chúng tôi không dùng AI để chẩn đoán hay tư vấn y tế. Chúng tôi chỉ ghi số lượt dùng và chi phí (không ghi nội dung); ảnh đơn thuốc được xóa sau khi quét thành công.' },
    { title: '7. Cây dòng họ', content: 'Cây dòng họ (khi được mở cho dòng họ của bạn) có thể chứa tên, giới tính, ngày/năm sinh, ảnh và tiểu sử của người thân, kể cả người chưa dùng ứng dụng và người đã mất. Người đang sống chỉ hiện tên, ảnh và quan hệ cho cả dòng họ; ngày sinh đầy đủ, âm lịch, tiểu sử chỉ hiện cho chính chủ, quản trị và thành viên cùng nhánh. Chỉ quản trị dòng họ và quản trị nhánh được thêm, sửa, xoá; mọi thay đổi được ghi nhật ký. Bất kỳ ai có tên trên cây có quyền yêu cầu ẩn hoặc xoá hồ sơ của mình (nhờ quản trị hoặc liên hệ chúng tôi, xử lý trong 7 ngày). Khi bạn xoá tài khoản, liên kết với hồ sơ được gỡ nhưng hồ sơ vẫn giữ tên đã nhập, trừ khi bạn yêu cầu xoá.' },
    { title: '8. Liên hệ', content: SUPPORT_EMAIL ? `Mọi câu hỏi về bảo mật, liên hệ: ${SUPPORT_EMAIL}` : 'Mọi câu hỏi về bảo mật, vui lòng dùng trang Hỗ trợ trong ứng dụng.' },
  ]

  return (
    <div className="page-container max-w-2xl animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name="shield" size={22} />}
        title="Chính sách bảo mật"
        subtitle="Cập nhật lần cuối: 06/10/2026"
        backTo="/settings"
      />

      <Card padding="lg" className="bg-surface space-y-5">
        {sections.map((sec, i) => (
          <div key={sec.title} className={`animate-slide-up ${i > 0 ? 'pt-5 border-t border-warm-100' : ''}`} style={{ animationDelay: `${i * 50}ms`, opacity: 0 }}>
            <h3 className="font-extrabold text-ink mb-1.5 tracking-tight">{sec.title}</h3>
            <p className="text-sm text-ink-soft leading-relaxed">{sec.content}</p>
          </div>
        ))}
      </Card>
    </div>
  )
}
