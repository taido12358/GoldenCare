import { CSSProperties, useMemo } from 'react'
import { Icon } from '../Icon'

/** Trang gửi thiệp yêu thương (entry riêng, tên miền con). */
export const CARD_SITE_URL = 'https://guiyeuthuong.goldenmemories.vn'

/** Số ngày còn lại tới 20/10 của năm hiện tại; null nếu đã qua. */
function daysUntil2010(now = new Date()): number | null {
  const target = new Date(now.getFullYear(), 9, 20)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const d = Math.round((target.getTime() - today.getTime()) / 86_400_000)
  return d >= 0 ? d : null
}

const STEPS = [
  { icon: 'sparkle' as const, title: 'Viết lời chúc', desc: 'Chọn mẫu Hoa sen, Hoa hồng, Cánh bướm hoặc Ngôi sao.' },
  { icon: 'envelope' as const, title: 'Nhận mã QR & link', desc: 'Gửi cho người thương qua tin nhắn hoặc in ra.' },
  { icon: 'heart' as const, title: 'Người nhận mở phong thư', desc: 'Tem vỡ, thiệp được rút ra, lời chúc hiện dần từng chữ.' },
]

const MARQUEE_TEXT = '✿ 20/10 — Ngày Phụ nữ Việt Nam ✿ Gửi thiệp yêu thương cho người đặc biệt ✿ guiyeuthuong.goldenmemories.vn '

/** Phong thư hoạt hình lặp vô hạn: nắp bật lên, tấm thiệp trồi ra rồi cất vào. Thuần CSS, trang trí. */
function AnimatedEnvelope() {
  return (
    <div className="relative w-[230px] sm:w-[280px] aspect-[320/218] motion-safe:animate-env-bob" aria-hidden="true">
      {/* hào quang phía sau */}
      <div className="absolute -inset-10 rounded-full bg-[radial-gradient(circle,rgba(255,214,140,.75),rgba(255,120,175,.25)_55%,transparent_72%)] motion-safe:animate-glow-pulse" />
      {/* lưng phong thư */}
      <div className="absolute inset-0 rounded-[10px] bg-gradient-to-b from-[#5b0f2e] to-[#9d174d] shadow-[0_26px_40px_-14px_rgba(40,0,20,.7)]" />
      {/* tấm thiệp trồi lên */}
      <div className="absolute left-[9%] right-[9%] top-[8%] bottom-[24%] z-[2] motion-safe:animate-card-rise rounded-md bg-gradient-to-b from-[#fffaf6] to-[#ffeef4] shadow-md border border-[#f1d6a0] flex flex-col items-center justify-center">
        <span className="font-display text-[26px] sm:text-[32px] font-black leading-none text-[#be185d]">20/10</span>
        <span className="mt-1 block h-px w-12 bg-[#d6a23a]/70" />
        <span className="mt-1.5 text-[9px] sm:text-[10px] tracking-[.2em] uppercase text-[#a98b78]">Gửi yêu thương</span>
      </div>
      {/* mặt trước phong thư (hai cánh bên + đáy) */}
      <div className="absolute inset-0 z-[4]">
        <div className="absolute inset-0 rounded-[10px] bg-gradient-to-br from-[#f9a8d4] to-[#ec4899]" style={{ clipPath: 'polygon(0 0,50% 58%,0 100%)' }} />
        <div className="absolute inset-0 rounded-[10px] bg-gradient-to-bl from-[#f9a8d4] to-[#be185d]" style={{ clipPath: 'polygon(100% 0,50% 58%,100% 100%)' }} />
        <div className="absolute inset-0 rounded-[10px] bg-gradient-to-t from-[#9d174d] to-[#db2777]" style={{ clipPath: 'polygon(0 100%,50% 45%,100% 100%)' }} />
      </div>
      {/* nắp + tem sáp */}
      <div
        className="absolute left-0 right-0 top-0 h-[56%] origin-top motion-safe:animate-flap-open"
        style={{ zIndex: 5 }}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-[#fbcfe8] to-[#ec4899]" style={{ clipPath: 'polygon(0 0,100% 0,50% 100%)' }} />
        <div className="absolute left-1/2 top-full -ml-[26px] -mt-[26px] h-[52px] w-[52px] rounded-full border-[2.5px] border-[#e6b95c] bg-[radial-gradient(circle_at_35%_25%,#fffdf6,#fff1d6_60%,#f3d79c)] shadow-[0_0_0_5px_rgba(245,197,109,.3),0_0_24px_rgba(255,211,110,.7)] grid place-items-center">
          <img src="/gm-logo.png" alt="" className="w-[62%] h-auto" />
        </div>
      </div>
    </div>
  )
}

/**
 * Banner 20/10 đặt ngay đầu trang giới thiệu: giới thiệu hoạt động gửi thiệp yêu thương
 * (guiyeuthuong.goldenmemories.vn) kèm nhiều chuyển động lặp liên tục — dải chữ chạy, nền đổi sắc, cánh hoa rơi,
 * phong thư tự mở, nút phát sáng — để người xem chú ý. Mọi chuyển động tự tắt khi bật "giảm chuyển động".
 */
export function Banner2010() {
  const days = daysUntil2010()
  const petals = useMemo(() => Array.from({ length: 16 }, (_, i) => ({
    id: i,
    left: 3 + ((i * 6.1 + (i % 3) * 4) % 94),
    size: 9 + ((i * 5) % 9),
    dur: 7 + ((i * 7) % 6),
    delay: -((i * 1.7) % 9),
    drift: (i % 2 ? 1 : -1) * (20 + ((i * 13) % 50)),
  })), [])

  return (
    <section aria-labelledby="banner-2010-title" className="relative overflow-hidden">
      {/* Dải chữ chạy liên tục */}
      <a
        href={CARD_SITE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="block overflow-hidden bg-[#500724] py-2 text-xs font-semibold tracking-wide text-white/90 hover:text-white"
        aria-label="Gửi thiệp 20/10 — mở trang guiyeuthuong.goldenmemories.vn"
      >
        <div className="flex w-max motion-safe:animate-marquee whitespace-nowrap">
          {[0, 1, 2, 3].map(i => <span key={i} className="px-4">{MARQUEE_TEXT}</span>)}
        </div>
      </a>

      <div className="relative bg-[linear-gradient(120deg,#831843,#be185d,#db2777,#be185d,#831843)] bg-[length:300%_300%] motion-safe:animate-bg-shift">
        {/* Cánh hoa rơi */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden" aria-hidden="true">
          {petals.map(p => (
            <span
              key={p.id}
              className="absolute -top-4 animate-petal-fall rounded-[50%_0_50%_0] bg-gradient-to-br from-[#ffe4ef] to-[#f472b6] opacity-0"
              style={{ left: `${p.left}%`, width: p.size, height: p.size, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s`, '--drift': `${p.drift}px` } as CSSProperties}
            />
          ))}
        </div>

        <div className="relative max-w-6xl mx-auto px-5 md:px-8 py-12 md:py-16 flex flex-col md:flex-row items-center gap-10 md:gap-8">
          <div className="flex-1 min-w-0 text-white text-center md:text-left">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur px-4 py-1.5 text-[11px] font-bold uppercase tracking-[.18em]">
              <Icon name="heart" size={14} className="text-[#ffd1e3] motion-safe:animate-heart-beat" />
              Nhân ngày Phụ nữ Việt Nam
            </span>

            <h2 id="banner-2010-title" className="mt-4 font-display font-black leading-[1.02] tracking-tight">
              <span className="block text-[68px] md:text-[104px] drop-shadow-[0_4px_18px_rgba(0,0,0,.35)] bg-gradient-to-b from-white to-[#ffd1e3] bg-clip-text text-transparent">20/10</span>
              <span className="block mt-1 text-[24px] md:text-[34px]">Gửi một tấm thiệp thật đẹp — mở ra như một phong thư</span>
            </h2>

            <p className="mt-4 max-w-xl mx-auto md:mx-0 text-sm md:text-base text-white/90 leading-relaxed">
              Tặng mẹ, bà, cô giáo, người thương… Viết lời chúc, chọn mẫu thiệp, nhận mã QR hoặc đường link để gửi đi.
              Người nhận chạm vào phong thư, tem sáp vỡ ra và lời chúc hiện dần từng chữ — trên trang
              {' '}<strong className="font-bold text-white">guiyeuthuong.goldenmemories.vn</strong>.
            </p>

            {days !== null && (
              <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-black/25 px-4 py-1.5 text-sm font-semibold">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-[#ffd166] opacity-75 motion-safe:animate-ring-pulse" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#ffd166]" />
                </span>
                {days === 0 ? 'Hôm nay là 20/10 — gửi lời yêu thương ngay nhé!' : `Còn ${days} ngày nữa là đến 20/10`}
              </p>
            )}

            <div className="mt-6 flex flex-col items-center md:items-start gap-2">
              <span className="relative inline-flex">
                <span className="absolute inset-0 rounded-2xl bg-white motion-safe:animate-ring-pulse" aria-hidden="true" />
                <a
                  href={CARD_SITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="relative inline-flex items-center gap-2 overflow-hidden rounded-2xl bg-white px-7 py-3.5 text-base font-extrabold text-[#be185d] shadow-[0_14px_30px_-10px_rgba(0,0,0,.45)] transition-transform hover:scale-[1.04] active:scale-[.98]"
                >
                  <span className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#fbcfe8] to-transparent motion-safe:animate-sheen" aria-hidden="true" />
                  <span className="relative">Gửi thiệp 20/10 ngay</span>
                  <Icon name="arrow-right" size={18} className="relative" />
                </a>
              </span>
              <p className="text-xs text-white/75">Đăng nhập bằng email hoặc Google · mở trong tab mới</p>
            </div>
          </div>

          {/* pt lớn trên điện thoại: nắp lật lên + tem sáp nhô cao hơn thân phong thư, không được đè lên nút */}
          <div className="flex-shrink-0 pt-20 md:pt-6 md:pr-6">
            <AnimatedEnvelope />
          </div>
        </div>

        <ol className="relative max-w-6xl mx-auto px-5 md:px-8 pb-10 md:pb-12 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex items-start gap-3 rounded-2xl bg-white/12 backdrop-blur px-4 py-3.5 text-white border border-white/15">
              <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-white text-[#be185d] text-sm font-extrabold">{i + 1}</span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-sm font-bold"><Icon name={s.icon} size={15} className="text-[#ffd1e3]" />{s.title}</span>
                <span className="mt-0.5 block text-xs text-white/85 leading-relaxed">{s.desc}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
