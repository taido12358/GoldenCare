import { useNavigate } from 'react-router-dom'
import { APP_NAME } from '../../config/constants'

export default function PrivacyPolicyPage() {
  const navigate = useNavigate()
  return (
    <div className="page-container max-w-2xl">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm text-muted hover:text-ink mb-6">← Quay lại</button>
      <h1 className="text-2xl font-bold text-ink mb-6">🔒 Chính sách bảo mật</h1>
      <div className="bg-surface rounded-2xl border border-border p-6 prose prose-sm max-w-none space-y-4">
        <p className="text-sm text-muted">Cập nhật lần cuối: 2026-06-24</p>

        {[
          { title: '1. Thông tin thu thập', content: `${APP_NAME} thu thập số điện thoại, tên, ảnh do bạn tải lên, và dữ liệu sức khỏe tự nhập (bước chân, thuốc, cân nặng). Chúng tôi không thu thập dữ liệu vị trí.` },
          { title: '2. Mục đích sử dụng', content: 'Dữ liệu được dùng để cung cấp tính năng ứng dụng (lưu kỷ niệm, gửi lời chúc, nhắc thuốc) và cải thiện trải nghiệm người dùng. Chúng tôi không bán dữ liệu cho bên thứ ba.' },
          { title: '3. Lưu trữ & bảo mật', content: 'Ảnh được lưu trên Cloudflare R2 với mã hoá AES-256. Token xác thực có thời hạn và mã hoá JWT. Kết nối sử dụng HTTPS/TLS 1.3.' },
          { title: '4. Quyền của bạn', content: 'Bạn có quyền xem, sửa, tải xuống hoặc xoá dữ liệu cá nhân bất kỳ lúc nào. Xoá tài khoản sẽ xoá toàn bộ dữ liệu liên quan trong vòng 30 ngày.' },
          { title: '5. Chia sẻ trong gia đình', content: 'Kỷ niệm và lời chúc được chia sẻ với tất cả thành viên cùng nhóm gia đình. Dữ liệu sức khỏe của Ông bà có thể được xem bởi Con cháu cùng nhóm.' },
          { title: '6. Liên hệ', content: `Mọi câu hỏi về bảo mật, liên hệ: privacy@${APP_NAME.toLowerCase().replace(' ', '')}.vn` },
        ].map(sec => (
          <div key={sec.title}>
            <h3 className="font-semibold text-ink">{sec.title}</h3>
            <p className="text-sm text-ink-soft leading-relaxed">{sec.content}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
