import { type CSSProperties } from 'react'
import { Card } from '../../components/Card'
import { PageHeader } from '../../components/PageHeader'
import { Icon } from '../../components/Icon'
import { APP_NAME, SUPPORT_EMAIL } from '../../config/constants'

export default function SupportPage() {
  return (
    <div className="page-container max-w-2xl animate-fade-in space-y-6">
      <PageHeader
        icon={<Icon name="headset" size={22} />}
        title="Hỗ trợ"
        subtitle={`Cần giúp đỡ khi dùng ${APP_NAME}?`}
        backTo="/settings"
      />

      <Card padding="lg" className="bg-surface space-y-4 animate-slide-up" style={{ animationDelay: '60ms', opacity: 0 } as CSSProperties}>
        <p className="text-sm text-ink-soft leading-relaxed">
          Nếu bạn gặp lỗi, cần khôi phục dữ liệu hoặc muốn yêu cầu xoá tài khoản, hãy gửi email cho chúng tôi
          kèm mô tả vấn đề (và ảnh chụp màn hình nếu có). Chúng tôi phản hồi trong 1–2 ngày làm việc.
        </p>
        {SUPPORT_EMAIL ? (
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="inline-block font-bold text-primary underline underline-offset-2 hover:-translate-y-0.5 transition-all duration-200"
          >
            {SUPPORT_EMAIL}
          </a>
        ) : (
          <p className="text-sm font-semibold text-ink-faint">Kênh hỗ trợ đang được cập nhật.</p>
        )}
      </Card>
    </div>
  )
}
