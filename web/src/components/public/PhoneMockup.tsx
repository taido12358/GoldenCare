import { Icon, IconName } from '../Icon'

type PhoneScreen = 'default' | 'register' | 'invite' | 'memories' | 'connect' | 'story' | 'greeting'

function PhoneShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative mx-auto w-fit animate-scale-in" style={{ opacity: 0 }}>
      <div className="w-[220px] md:w-[260px] h-[440px] md:h-[520px] rounded-[40px] border-[8px] border-ink/10 bg-surface shadow-2xl overflow-hidden flex flex-col">
        {/* Status bar */}
        <div className="h-7 bg-white/90 flex items-center justify-between px-4 flex-shrink-0">
          <span className="text-[9px] font-semibold text-ink/70">9:41</span>
          <div className="w-16 h-3.5 bg-ink/10 rounded-full" />
          <div className="flex items-center gap-1">
            <div className="w-3 h-2 rounded-sm border border-ink/30 flex items-center justify-end pr-px"><div className="w-1.5 h-1 bg-ink/40 rounded-sm" /></div>
          </div>
        </div>
        {children}
      </div>
      <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 w-32 h-6 bg-primary/20 blur-xl rounded-full" />
    </div>
  )
}

function AppHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="bg-primary px-4 py-3 flex-shrink-0">
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 rounded-lg bg-white/20 flex items-center justify-center">
          <span className="text-white text-[8px] font-bold">G</span>
        </div>
        <span className="text-white text-[11px] font-bold">Golden Memories</span>
      </div>
      {subtitle && <p className="text-white/70 text-[9px] mt-0.5 ml-8">{subtitle}</p>}
    </div>
  )
}

function BottomNav({ active = 0 }: { active?: number }) {
  const icons: IconName[] = ['home', 'calendar', 'images', 'heart-pulse', 'settings']
  return (
    <div className="h-11 border-t border-border/40 flex items-center justify-around px-1 flex-shrink-0 bg-white">
      {icons.map((ic, idx) => (
        <div key={ic} className={`flex flex-col items-center gap-0.5 ${idx === active ? 'text-primary' : 'text-ink-faint'}`}>
          <Icon name={ic} size={14} />
          {idx === active && <div className="w-1 h-1 rounded-full bg-primary" />}
        </div>
      ))}
    </div>
  )
}

// Screen 1: Register / Onboarding
function RegisterScreen() {
  return (
    <PhoneShell>
      <AppHeader title="Golden Memories" />
      <div className="flex-1 overflow-hidden bg-gradient-to-b from-warm-50 to-surface px-4 py-3 flex flex-col gap-2.5">
        <div className="text-center mb-1">
          <span className="text-lg">🌿</span>
          <p className="text-[11px] font-bold text-ink leading-tight mt-1">Chào mừng đến với<br />Golden Memories</p>
          <p className="text-[9px] text-ink-soft mt-0.5">Tạo không gian gia đình của bạn</p>
        </div>
        {/* Form fields */}
        {['Họ và tên', 'Email hoặc số điện thoại', 'Mật khẩu'].map((label, i) => (
          <div key={i} className="bg-white rounded-xl px-3 py-2 border border-border/40">
            <p className="text-[8px] text-ink-faint mb-0.5">{label}</p>
            <div className="h-2 w-2/3 bg-warm-100 rounded" />
          </div>
        ))}
        {/* CTA button */}
        <div className="bg-primary rounded-xl py-2.5 flex items-center justify-center gap-1">
          <span className="text-white text-[10px] font-bold">Tạo tài khoản</span>
          <span className="text-white text-[10px]">→</span>
        </div>
        {/* Social divider */}
        <div className="flex items-center gap-2">
          <div className="flex-1 h-px bg-border/60" />
          <span className="text-[8px] text-ink-faint">hoặc tiếp tục với</span>
          <div className="flex-1 h-px bg-border/60" />
        </div>
        <div className="flex gap-2">
          {['G Google', 'f Facebook'].map((s) => (
            <div key={s} className="flex-1 bg-white border border-border/60 rounded-xl py-1.5 flex items-center justify-center">
              <span className="text-[8px] font-semibold text-ink-soft">{s}</span>
            </div>
          ))}
        </div>
        {/* Trust badges */}
        <div className="flex justify-center gap-3 mt-1">
          <div className="flex items-center gap-1">
            <Icon name="lock" size={9} className="text-primary" />
            <span className="text-[8px] text-ink-soft font-medium">Bảo mật 100%</span>
          </div>
          <div className="flex items-center gap-1">
            <Icon name="clock" size={9} className="text-primary" />
            <span className="text-[8px] text-ink-soft font-medium">Chỉ 2 phút!</span>
          </div>
        </div>
      </div>
    </PhoneShell>
  )
}

// Screen 2: Invite / QR
function InviteScreen() {
  return (
    <PhoneShell>
      <AppHeader title="Golden Memories" subtitle="Mời người thân" />
      <div className="flex-1 overflow-hidden bg-surface px-3 py-3 flex flex-col gap-2">
        <div className="text-center">
          <span className="text-base">👨‍👩‍👧‍👦</span>
          <p className="text-[10px] font-bold text-ink mt-0.5">Mời người thân</p>
        </div>
        {/* QR Code area */}
        <div className="bg-warm-50 rounded-2xl p-3 flex flex-col items-center gap-1.5">
          <div className="w-16 h-16 bg-white rounded-xl border-2 border-border/60 flex items-center justify-center">
            <div className="grid grid-cols-5 gap-px">
              {Array.from({length: 25}).map((_, i) => (
                <div key={i} className={`w-1.5 h-1.5 rounded-sm ${[0,1,2,3,4,5,9,10,14,15,19,20,21,22,23,24,7,12,17].includes(i) ? 'bg-ink' : 'bg-white'}`} />
              ))}
            </div>
          </div>
          <p className="text-[8px] text-ink-soft">Quét mã để tham gia nhóm</p>
          <div className="bg-primary/10 rounded-lg px-3 py-1">
            <span className="text-[9px] font-bold text-primary">GoldenMem / Nhà Nguyễn</span>
          </div>
        </div>
        {/* Or copy link */}
        <div className="flex items-center gap-2">
          <div className="flex-1 h-px bg-border/60" /><span className="text-[8px] text-ink-faint">hoặc</span><div className="flex-1 h-px bg-border/60" />
        </div>
        <div className="bg-primary rounded-xl py-2 flex items-center justify-center gap-1.5">
          <Icon name="copy" size={10} className="text-white" />
          <span className="text-[9px] font-semibold text-white">Sao chép link mời</span>
        </div>
        {/* Members list */}
        <div>
          <p className="text-[8px] font-semibold text-ink-soft mb-1.5">Thành viên đã tham gia (3)</p>
          {[
            { init: 'N', name: 'Bố Nguyễn Văn A', role: 'Quản trị viên', color: 'bg-primary' },
            { init: 'M', name: 'Mẹ Trần Thị B', role: 'Thành viên', color: 'bg-secondary' },
            { init: 'Ô', name: 'Ông Nội 83 tuổi', role: 'Thành viên', color: 'bg-warm-400' },
          ].map((m, mi) => (
            <div key={m.name} className="flex items-center gap-2 py-1.5 border-b border-border/30 last:border-0 animate-slide-right" style={{ animationDelay: `${mi * 80}ms`, opacity: 0 }}>
              <div className={`w-5 h-5 rounded-full ${m.color} flex items-center justify-center flex-shrink-0`}>
                <span className="text-white text-[8px] font-bold">{m.init}</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[9px] font-semibold text-ink truncate">{m.name}</p>
                <p className="text-[7px] text-ink-faint">{m.role}</p>
              </div>
            </div>
          ))}
        </div>
        {/* Trust badges */}
        <div className="flex justify-center gap-3">
          <div className="flex items-center gap-1">
            <Icon name="users" size={9} className="text-primary" />
            <span className="text-[7px] text-ink-soft">Không giới hạn</span>
          </div>
          <div className="flex items-center gap-1">
            <Icon name="scan" size={9} className="text-primary" />
            <span className="text-[7px] text-ink-soft">QR siêu dễ</span>
          </div>
        </div>
      </div>
    </PhoneShell>
  )
}

// Screen 3: Memories / Photos
function MemoriesScreen() {
  return (
    <PhoneShell>
      <AppHeader title="Golden Memories" subtitle="Kỷ ức gia đình 📸" />
      <div className="flex-1 overflow-hidden bg-surface flex flex-col">
        {/* Add button */}
        <div className="px-3 py-2 border-b border-border/30 flex items-center gap-1.5">
          <div className="flex-1 bg-warm-50 rounded-xl px-3 py-1.5 flex items-center gap-1.5">
            <Icon name="plus" size={10} className="text-primary" />
            <span className="text-[9px] text-ink-soft">Thêm ảnh / Khoảnh khắc mới</span>
          </div>
        </div>
        {/* Album chips */}
        <div className="px-3 py-2 flex gap-1.5 overflow-hidden">
          {['Tết 2024', 'Hè 2023', 'Giỗ tổ', 'TN 2023', 'Du lịch'].map((a, i) => (
            <div key={a} className={`px-2 py-1 rounded-full text-[7px] font-semibold whitespace-nowrap flex-shrink-0 animate-scale-in ${i === 0 ? 'bg-primary text-white' : 'bg-warm-50 text-ink-soft'}`} style={{ animationDelay: `${i * 60}ms`, opacity: 0 }}>{a}</div>
          ))}
          <div className="px-2 py-1 rounded-full bg-warm-100 text-[7px] font-bold text-ink-soft flex-shrink-0">+24</div>
        </div>
        {/* Recent section */}
        <div className="px-3 pb-1">
          <p className="text-[8px] font-semibold text-ink-soft mb-2">Gần đây</p>
          {[
            { emoji: '🍂', title: 'Sinh nhật Bà Nội 80 tuổi', meta: '12 thành viên đã phản hồi' },
            { emoji: '🌸', title: 'Đám cưới chú Minh & cô Hà', meta: '34 ảnh đã được lưu' },
          ].map((item, ii) => (
            <div key={item.title} className="flex items-start gap-2 py-2 border-b border-border/20 animate-slide-up" style={{ animationDelay: `${ii * 60}ms`, opacity: 0 }}>
              <div className="w-10 h-10 rounded-xl bg-warm-50 flex items-center justify-center flex-shrink-0 text-lg">
                {item.emoji}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[9px] font-semibold text-ink leading-tight">{item.title}</p>
                <p className="text-[7px] text-ink-faint mt-0.5">{item.meta}</p>
              </div>
            </div>
          ))}
        </div>
        {/* Stats */}
        <div className="flex justify-center gap-4 px-3 py-2">
          <div className="flex items-center gap-1">
            <Icon name="images" size={9} className="text-primary" />
            <span className="text-[7px] font-semibold text-ink-soft">500+ ảnh lưu trữ</span>
          </div>
          <div className="flex items-center gap-1">
            <Icon name="heart" size={9} className="text-primary" />
            <span className="text-[7px] font-semibold text-ink-soft">4 lượt thích</span>
          </div>
        </div>
      </div>
      <BottomNav active={2} />
    </PhoneShell>
  )
}

// Screen 4: Connect / Calendar + Health
function ConnectScreen() {
  return (
    <PhoneShell>
      <AppHeader title="Golden Memories" subtitle="Kết nối mỗi ngày 🔔" />
      <div className="flex-1 overflow-hidden bg-surface flex flex-col gap-0">
        {/* Mini calendar */}
        <div className="px-3 pt-2.5 pb-2 border-b border-border/20">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[9px] font-bold text-ink">Tháng 6 · 2025</span>
            <Icon name="chevron-right" size={10} className="text-ink-faint" />
          </div>
          <div className="grid grid-cols-7 gap-px">
            {['T2','T3','T4','T5','T6','T7','CN'].map(d => (
              <div key={d} className="text-center text-[6px] text-ink-faint font-medium py-px">{d}</div>
            ))}
            {[2,3,4,5,6,7,8,9,10,11,12,13,14,15].map((n, i) => (
              <div key={n} className={`text-center text-[7px] py-0.5 rounded-full ${n===10 ? 'bg-primary text-white font-bold' : n===13||n===7 ? 'text-secondary font-semibold' : 'text-ink'}`}>{n}</div>
            ))}
          </div>
        </div>
        {/* Reminders */}
        <div className="px-3 py-2 flex flex-col gap-1.5">
          <p className="text-[8px] font-semibold text-ink-soft">Nhắc nhở hôm nay</p>
          {[
            { emoji: '🍂', title: 'Sinh nhật Bố', meta: 'Còn 3 ngày nữa', tag: 'T6', tagColor: 'bg-secondary/10 text-secondary' },
            { emoji: '💊', title: 'Thuốc huyết áp của Ông', meta: 'Nhắc hàng ngày', tag: '8:00', tagColor: 'bg-primary/10 text-primary' },
            { emoji: '📹', title: 'Gọi video Bà Nội', meta: 'Lịch tuần', tag: 'T7', tagColor: 'bg-warm-200 text-ink-soft' },
          ].map((r) => (
            <div key={r.title} className="flex items-center gap-2 bg-warm-50 rounded-xl px-2 py-1.5">
              <span className="text-sm flex-shrink-0">{r.emoji}</span>
              <div className="flex-1 min-w-0">
                <p className="text-[8px] font-semibold text-ink truncate">{r.title}</p>
                <p className="text-[7px] text-ink-faint">{r.meta}</p>
              </div>
              <div className={`px-1.5 py-0.5 rounded-md text-[6px] font-bold ${r.tagColor}`}>{r.tag}</div>
            </div>
          ))}
        </div>
        {/* Health mini */}
        <div className="px-3 pb-2 flex gap-2">
          <div className="flex-1 bg-warm-50 rounded-xl p-2">
            <p className="text-[7px] text-ink-faint mb-0.5">Huyết áp Ông</p>
            <p className="text-[13px] font-bold text-ink leading-none">120<span className="text-[8px] text-ink-faint">/80</span></p>
            <p className="text-[6px] text-success mt-0.5">↓ Tốt hơn hôm qua</p>
          </div>
          <div className="flex-1 bg-warm-50 rounded-xl p-2">
            <p className="text-[7px] text-ink-faint mb-0.5">Đường huyết Bà</p>
            <p className="text-[13px] font-bold text-ink leading-none">5.6<span className="text-[8px] text-ink-faint"> mmol</span></p>
            <p className="text-[6px] text-primary mt-0.5">→ Bình thường</p>
          </div>
        </div>
        {/* Trust badges */}
        <div className="flex justify-center gap-3 py-1">
          <div className="flex items-center gap-1">
            <Icon name="bell" size={9} className="text-primary" />
            <span className="text-[7px] text-ink-soft">Nhắc tự động</span>
          </div>
          <div className="flex items-center gap-1">
            <Icon name="heart-pulse" size={9} className="text-primary" />
            <span className="text-[7px] text-ink-soft">Theo dõi sức khỏe</span>
          </div>
        </div>
      </div>
      <BottomNav active={1} />
    </PhoneShell>
  )
}

// Screen 5: About / Story — family memory feed
function StoryScreen() {
  return (
    <PhoneShell>
      <AppHeader title="Golden Memories" />
      <div className="flex-1 overflow-hidden bg-surface px-3 py-3 flex flex-col gap-2.5">
        {/* Memory card */}
        <div className="bg-warm-50 rounded-2xl overflow-hidden">
          <div className="px-3 pt-2.5 pb-1">
            <p className="text-[8px] text-ink-soft">Mẹ gửi lúc 7:02</p>
          </div>
          {/* Photo placeholder */}
          <div className="mx-3 mb-2 h-20 bg-gradient-to-br from-warm-100 to-primary/10 rounded-xl flex flex-col items-center justify-center gap-1">
            <span className="text-2xl">☀️</span>
            <p className="text-[8px] text-ink-soft font-medium">Bữa sáng hôm nay</p>
          </div>
          <div className="px-3 pb-2.5 flex items-center justify-between">
            <p className="text-[9px] font-semibold text-ink">Ký ức tháng 9</p>
            <div className="flex items-center gap-1">
              <span className="text-[10px]">❤️</span>
              <span className="text-[8px] text-ink-soft">3 người đã thích</span>
            </div>
          </div>
        </div>
        {/* Privacy badge */}
        <div className="flex items-center gap-2 bg-primary/5 rounded-xl px-3 py-2.5">
          <Icon name="lock" size={12} className="text-primary flex-shrink-0" />
          <p className="text-[9px] font-semibold text-ink leading-tight">Không gian riêng tư cho gia đình bạn</p>
        </div>
        {/* Timeline preview */}
        <div className="bg-white border border-border/40 rounded-2xl p-3">
          <p className="text-[8px] font-bold text-ink mb-2">Dòng thời gian</p>
          {[
            { dot: 'bg-primary', label: 'Tết Nguyên Đán 2025 · 48 ảnh' },
            { dot: 'bg-secondary', label: 'Sinh nhật Ông · 12 ảnh' },
            { dot: 'bg-warm-400', label: 'Nghỉ hè · Đà Lạt · 23 ảnh' },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-2 py-1">
              <div className={`w-1.5 h-1.5 rounded-full ${item.dot} flex-shrink-0`} />
              <p className="text-[7px] text-ink-soft">{item.label}</p>
            </div>
          ))}
        </div>
      </div>
      <BottomNav active={0} />
    </PhoneShell>
  )
}

// Default generic screen
function DefaultScreen() {
  return (
    <PhoneShell>
      <AppHeader title="Golden Memories" />
      <div className="flex-1 bg-gradient-to-b from-warm-50 to-surface px-3 py-3 flex flex-col gap-2.5 overflow-hidden">
        <div className="bg-surface rounded-2xl p-3 shadow-card">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center">
              <Icon name="calendar-heart" size={13} className="text-primary" />
            </div>
            <div className="h-2 w-1/2 bg-warm-100 rounded" />
          </div>
          <div className="h-2 w-3/4 bg-warm-100 rounded" />
        </div>
        <div className="bg-primary/10 rounded-2xl flex items-center justify-center" style={{ height: 90 }}>
          <Icon name="images" size={28} className="text-primary/40" />
        </div>
        <div className="bg-surface rounded-2xl p-3 shadow-card flex flex-col gap-1.5">
          <div className="h-2 w-2/3 bg-warm-100 rounded" />
          <div className="h-2 w-1/2 bg-warm-100 rounded" />
          <div className="h-2 w-3/4 bg-warm-100 rounded" />
        </div>
        <div className="bg-surface rounded-2xl p-3 shadow-card flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-secondary-light flex items-center justify-center flex-shrink-0">
            <Icon name="heart-pulse" size={13} className="text-secondary" />
          </div>
          <div className="flex-1">
            <div className="h-2 w-full bg-warm-100 rounded mb-1.5" />
            <div className="h-2 w-2/3 bg-warm-100 rounded" />
          </div>
        </div>
      </div>
      <BottomNav />
    </PhoneShell>
  )
}

// Screen 6: Greeting / Health care
function GreetingScreen() {
  return (
    <PhoneShell>
      <AppHeader title="Golden Memories" subtitle="Lời chúc & Sức khỏe 💌" />
      <div className="flex-1 overflow-hidden bg-surface flex flex-col gap-0">
        {/* Greeting card */}
        <div className="px-3 pt-3 pb-2">
          <div className="bg-warm-50 rounded-2xl p-3">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                <span className="text-white text-[8px] font-bold">H</span>
              </div>
              <div>
                <p className="text-[8px] font-semibold text-ink">Chị Hà gửi lúc 9:00</p>
              </div>
            </div>
            <div className="bg-white rounded-xl p-2.5">
              <p className="text-[9px] font-semibold text-ink leading-tight">🌸 Chúc cả nhà buổi sáng vui vẻ!</p>
              <p className="text-[8px] text-ink-soft mt-1">Hôm nay trời đẹp lắm cả nhà ơi, nhớ uống thuốc nhé! ❤️</p>
            </div>
            <div className="flex items-center gap-3 mt-2">
              <button className="flex items-center gap-1 text-[7px] text-primary font-semibold">
                <Icon name="heart" size={9} weight="fill" className="text-primary" /> Thích (3)
              </button>
              <button className="text-[7px] text-ink-faint font-medium">Trả lời</button>
            </div>
          </div>
        </div>
        {/* AI greeting suggestion */}
        <div className="px-3 pb-2">
          <p className="text-[7px] text-ink-faint font-medium mb-1.5">Gợi ý lời chúc AI</p>
          <div className="flex gap-1.5">
            {['🎂 Sinh nhật', '🌕 Trung thu', '🏮 Tết'].map(s => (
              <div key={s} className="bg-primary/10 rounded-lg px-2 py-1 text-[7px] text-primary font-semibold">{s}</div>
            ))}
          </div>
        </div>
        {/* Health tracking */}
        <div className="px-3 pb-2 border-t border-border/20 pt-2">
          <p className="text-[8px] font-semibold text-ink-soft mb-2">Sức khỏe hôm nay</p>
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-warm-50 rounded-xl p-2">
              <div className="flex items-center gap-1 mb-1">
                <Icon name="footprints" size={9} className="text-primary" />
                <p className="text-[7px] text-ink-faint">Bước chân</p>
              </div>
              <p className="text-[13px] font-bold text-ink leading-none">8,432</p>
              <div className="w-full h-1 bg-border/30 rounded-full mt-1">
                <div className="h-full w-4/5 bg-primary rounded-full" />
              </div>
            </div>
            <div className="bg-warm-50 rounded-xl p-2">
              <div className="flex items-center gap-1 mb-1">
                <Icon name="pill" size={9} className="text-secondary" />
                <p className="text-[7px] text-ink-faint">Thuốc sáng</p>
              </div>
              <p className="text-[10px] font-semibold text-success">✓ Đã uống</p>
              <p className="text-[7px] text-ink-faint mt-0.5">8:00 sáng</p>
            </div>
            <div className="bg-warm-50 rounded-xl p-2">
              <div className="flex items-center gap-1 mb-1">
                <Icon name="droplet" size={9} className="text-primary" />
                <p className="text-[7px] text-ink-faint">Nước uống</p>
              </div>
              <p className="text-[13px] font-bold text-ink leading-none">1.5<span className="text-[7px] text-ink-faint">L</span></p>
            </div>
            <div className="bg-warm-50 rounded-xl p-2">
              <div className="flex items-center gap-1 mb-1">
                <Icon name="heart-pulse" size={9} className="text-danger" />
                <p className="text-[7px] text-ink-faint">Huyết áp</p>
              </div>
              <p className="text-[10px] font-bold text-ink leading-none">120/80</p>
              <p className="text-[6px] text-success mt-0.5">↓ Tốt</p>
            </div>
          </div>
        </div>
      </div>
      <BottomNav active={3} />
    </PhoneShell>
  )
}

export function PhoneMockup({ screen = 'default' }: { screen?: PhoneScreen }) {
  switch (screen) {
    case 'register': return <RegisterScreen />
    case 'invite': return <InviteScreen />
    case 'memories': return <MemoriesScreen />
    case 'connect': return <ConnectScreen />
    case 'story': return <StoryScreen />
    case 'greeting': return <GreetingScreen />
    default: return <DefaultScreen />
  }
}
