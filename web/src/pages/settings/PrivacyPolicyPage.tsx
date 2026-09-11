import { Card } from '../../components/Card'
import { PageHeader } from '../../components/PageHeader'
import { Icon } from '../../components/Icon'
import { APP_NAME } from '../../config/constants'

export default function PrivacyPolicyPage() {
  const sections = [
    { title: '1. Thông tin thu thập', content: `${APP_NAME} thu thập số điện thoại, tên, ảnh do bạn tải lên, và dữ liệu sức khỏe tự nhập (bước chân, thuốc, cân nặng). Chúng tôi không thu thập dữ liệu vị trí.` },
    { title: '2. Mục đích sử dụng', content: 'Dữ liệu được dùng để cung cấp tính năng ứng dụng (lưu kỷ niệm, gửi lời chúc, nhắc thuốc) và cải thiện trải nghiệm người dùng. Chúng tôi không bán dữ liệu cho bên thứ ba.' },
    { title: '3. Lưu trữ & bảo mật', content: 'Ảnh được lưu trên Cloudflare R2 với mã hoá AES-256. Token xác thực có thời hạn và mã hoá JWT. Kết nối sử dụng HTTPS/TLS 1.3.' },
    { title: '4. Quyền của bạn', content: 'Bạn có quyền xem, sửa, tải xuống hoặc xoá dữ liệu cá nhân bất kỳ lúc nào. Xoá tài khoản sẽ xoá toàn bộ dữ liệu liên quan trong vòng 30 ngày.' },
    { title: '5. Chia sẻ trong gia đình', content: 'Kỷ niệm và lời chúc được chia sẻ với tất cả thành viên cùng nhóm gia đình. Dữ liệu sức khỏe của Ông bà có thể được xem bởi Con cháu cùng nhóm.' },
    { title: '6. Liên hệ', content: `Mọi câu hỏi về bảo mật, liên hệ: privacy@${APP_NAME.toLowerCase().replace(' ', '')}.vn` },
  ]

  return (
    <div className="page-container max-w-2xl animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name="shield" size={22} />}
        title="Chính sách bảo mật"
        subtitle="Cập nhật lần cuối: 24/06/2026"
        backTo="/settings"
      />

      <Card padding="lg" className="bg-wood-soft space-y-5">
        {sections.map((sec, i) => (
          <div key={sec.title} className={i > 0 ? 'pt-5 border-t border-warm-100' : ''}>
            <h3 className="font-extrabold text-ink mb-1.5 tracking-tight">{sec.title}</h3>
            <p className="text-sm text-ink-soft leading-relaxed">{sec.content}</p>
          </div>
        ))}
      </Card>
    </div>
  )
}
