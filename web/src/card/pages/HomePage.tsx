import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Button } from '../legacy/Button'
import { CardShell } from '../CardShell'
import { PreviewOverlay } from '../PreviewOverlay'
import { useSession } from '../session'
import { TEMPLATE_LIST } from '../templates'
import { TemplateGlyph } from '../scene/TemplateGlyph'

const STEPS = [
  { n: '1', title: 'Viết lời chúc', text: 'Gõ vài dòng từ trái tim, hoặc chọn lời chúc gợi ý.' },
  { n: '2', title: 'Chọn mẫu thiệp', text: 'Hoa sen, hoa hồng, cánh bướm hay ngôi sao — mỗi mẫu một hiệu ứng riêng.' },
  { n: '3', title: 'Gửi bằng QR hoặc link', text: 'Người nhận chạm vào phong thư để mở thiệp.' },
]

const SAMPLE = {
  recipient: 'Mẹ yêu',
  message: 'Chúc mẹ luôn khoẻ mạnh, rạng rỡ và thật nhiều niềm vui. Con yêu mẹ rất nhiều!',
  sender: 'Con của mẹ',
  template: 'lotus' as const,
}

export default function HomePage() {
  const { user } = useSession()
  const [preview, setPreview] = useState(false)

  return (
    <CardShell>
      <section className="flex flex-col items-center pt-6 text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6 }}
          className="relative mb-6 flex h-28 w-28 items-center justify-center rounded-[2rem] bg-white shadow-[0_18px_40px_-12px_rgba(226,92,49,.45)] ring-1 ring-primary-mid"
        >
          <img src="/gm-logo.png" alt="Golden Memories" className="w-20" />
          <span className="absolute -right-2 -top-2 rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold text-white shadow-md">20/10</span>
        </motion.div>
        <h1 className="text-[26px] font-extrabold leading-tight text-ink">
          Gửi lời yêu thương<br /><span className="text-primary">đến người đặc biệt</span>
        </h1>
        <p className="mt-3 max-w-xs text-sm leading-relaxed text-ink-soft">
          Tạo thiệp số có hiệu ứng mở phong thư, lấy mã QR và chia sẻ cho người bạn muốn chúc — chỉ trong một phút.
        </p>

        <div className="mt-6 flex w-full max-w-xs flex-col gap-3">
          <Link to="/tao-thiep"><Button size="lg" className="w-full">{user ? 'Tạo thiệp ngay' : 'Đăng nhập để tạo thiệp'}</Button></Link>
          <Button variant="outline" size="lg" className="w-full" onClick={() => setPreview(true)}>Xem thiệp mẫu</Button>
          {user && <Link to="/thiep-cua-toi"><Button variant="ghost" className="w-full">Thiệp đã tạo</Button></Link>}
        </div>
      </section>

      <section className="mt-9 grid grid-cols-4 gap-2">
        {TEMPLATE_LIST.map((t, i) => (
          <div key={t.id} className="flex flex-col items-center gap-1.5 rounded-2xl border border-border bg-white/80 py-3 animate-scale-in hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" style={{ animationDelay: `${i * 50}ms`, opacity: 0 }}>
            <TemplateGlyph id={t.id} color={t.accent} size={32} />
            <span className="text-[11px] font-semibold text-ink-soft">{t.name}</span>
          </div>
        ))}
      </section>

      <section className="mt-8 flex flex-col gap-3">
        {STEPS.map((s, i) => (
          <div key={s.n} className="flex items-start gap-3 rounded-2xl border border-border bg-white/80 p-4 animate-slide-up hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" style={{ animationDelay: `${200 + i * 60}ms`, opacity: 0 }}>
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-primary text-sm font-bold text-white">{s.n}</span>
            <div>
              <p className="text-sm font-bold text-ink">{s.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{s.text}</p>
            </div>
          </div>
        ))}
      </section>

      {preview && <PreviewOverlay card={SAMPLE} onClose={() => setPreview(false)} />}
    </CardShell>
  )
}
