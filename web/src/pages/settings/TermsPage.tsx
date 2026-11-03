import { Card } from '../../components/Card'
import { PageHeader } from '../../components/PageHeader'
import { Icon } from '../../components/Icon'
import { APP_NAME } from '../../config/constants'

// BẢN NHÁP — cần người có chuyên môn pháp lý rà soát trước khi ra mắt chính thức.
export default function TermsPage() {
  const sections = [
    { title: '1. Chấp nhận điều khoản', content: `Khi tạo tài khoản và sử dụng ${APP_NAME}, bạn đồng ý với các điều khoản này. Nếu không đồng ý, vui lòng không sử dụng dịch vụ.` },
    { title: '2. Tài khoản', content: 'Bạn chịu trách nhiệm về thông tin đăng nhập của mình và mọi hoạt động dưới tài khoản. Bạn cần đủ 16 tuổi, hoặc có sự đồng ý của người giám hộ, để tạo tài khoản.' },
    { title: '3. Nội dung của bạn', content: 'Ảnh, kỷ niệm, lời chúc bạn đăng tải thuộc về bạn và gia đình bạn. Bạn cho phép chúng tôi lưu trữ và hiển thị nội dung đó cho các thành viên trong nhóm gia đình bạn chọn. Bạn cam kết không đăng nội dung vi phạm pháp luật hoặc xâm phạm quyền của người khác.' },
    { title: '4. Thông tin sức khỏe', content: `Các tính năng nhắc thuốc, theo dõi bước chân, cân nặng chỉ mang tính hỗ trợ ghi nhớ, KHÔNG thay thế tư vấn, chẩn đoán hay điều trị của bác sĩ. ${APP_NAME} không chịu trách nhiệm về quyết định y tế dựa trên thông tin trong ứng dụng.` },
    { title: '5. Gói dịch vụ', content: 'Hiện tại dịch vụ được cung cấp miễn phí trong giới hạn dung lượng của gói. Các gói trả phí (nếu có) sẽ được công bố rõ giá và điều kiện trước khi bạn thanh toán.' },
    { title: '6. Chấm dứt', content: 'Bạn có thể xoá tài khoản bất kỳ lúc nào trong Cài đặt. Chúng tôi có thể khoá tài khoản vi phạm điều khoản hoặc gây hại cho hệ thống.' },
    { title: '7. Giới hạn trách nhiệm', content: 'Dịch vụ được cung cấp "như hiện có". Chúng tôi cố gắng bảo đảm hoạt động ổn định và sao lưu dữ liệu nhưng không cam kết dịch vụ không gián đoạn hay không có lỗi.' },
    { title: '8. Thay đổi điều khoản', content: 'Chúng tôi có thể cập nhật điều khoản và sẽ thông báo trong ứng dụng khi có thay đổi quan trọng.' },
  ]

  return (
    <div className="page-container max-w-2xl animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name="shield" size={22} />}
        title="Điều khoản sử dụng"
        subtitle="Bản nháp — chờ rà soát pháp lý"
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
