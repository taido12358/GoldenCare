import { useEffect, useRef, useState } from 'react'
import { useAuthStore } from '../../store/useAuthStore'
import { authService } from '../../services/authService'
import { calcAge } from '../../utils/age'
import { Link } from 'react-router-dom'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { AvatarUploader } from '../../components/AvatarUploader'
import { SubPageHeader } from '../../components/SubPageHeader'
import { useHeaderStore } from '../../store/useHeaderStore'
import { useFamilyStore } from '../../store/useFamilyStore'
import { Icon } from '../../components/Icon'
import { FONT_SIZES } from '../../config/constants'

function ymdToday() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export default function ProfilePage() {
  const { user, setUser } = useAuthStore()
  const openPicker = useHeaderStore(s => s.openPicker)
  const myRole = useFamilyStore(s => s.currentFamily?.my_role)
  const [name, setName] = useState(user?.name ?? '')
  const [birthDate, setBirthDate] = useState(user?.birth_date ?? '')
  // Vai trò không còn hỏi/đổi ở giao diện: người tự đăng ký là thành viên thường, người lớn tuổi được thêm qua mã QR.
  const role = user?.role ?? null
  const [loading, setLoading] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Bug thật: setTimeout(() => setSaved(false), 2000) không hề dọn dẹp khi unmount — lưu hồ sơ rồi
  // rời trang trong vòng 2s khiến setSaved gọi trên component đã unmount, cùng lỗi rò rỉ timer vừa
  // sửa ở PhotoViewerScreen.tsx (mobile) và copyCode (FamilyGroupPage.tsx).
  useEffect(() => () => {
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current)
  }, [])

  const age = birthDate ? calcAge(birthDate) : null

  const handleSave = async () => {
    // Trước đây return im lặng khi tên rỗng — không có toast/thông báo nào, người dùng bấm "Lưu
    // thay đổi" không thấy phản hồi gì và không biết vì sao. `error` đã có sẵn UI hiển thị (dùng
    // cho lỗi server thật ở catch bên dưới), chỉ là nhánh này chưa set nó.
    if (!name.trim()) { setError('Vui lòng nhập họ và tên'); return }
    if (!user?.role || !role) return
    setError('')
    setLoading(true)
    try {
      // Cỡ chữ chọn ở Cài đặt — màn này gửi lại font_size hiện tại (thiết kế "Hồ sơ cá nhân").
      const res = await authService.updateProfile({ name: name.trim(), role, font_size: user.font_size ?? 'normal', birth_date: birthDate || null })
      setUser(res.data.data.user)
      setSaved(true)
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current)
      savedTimerRef.current = setTimeout(() => setSaved(false), 2000)
    } catch (err) { setError(getFriendlyErrorMessage(err, 'Không thể lưu thông tin')) }
    finally { setLoading(false) }
  }

  // Ông bà: trang hồ sơ đơn giản — chỉ đổi ảnh, tên, ngày sinh. Không vai trò, không BMI, không thanh toán.
  if (user?.role === 'elder') {
    return (
      <div className="max-w-[600px] mx-auto px-4 py-10 space-y-8 animate-fade-in">
        <h1 className="font-display text-[32px] font-extrabold text-ink">Hồ sơ cá nhân</h1>
        <div className="bg-surface border border-border rounded-4xl p-6 space-y-6">
          <div className="flex flex-col items-center gap-4">
            <AvatarUploader size={120} />
            <p className="text-2xl font-bold text-ink-soft">Bấm ảnh để đổi ảnh đại diện</p>
          </div>
          <div>
            <p className="text-xl font-semibold text-ink-soft mb-2">Tên hiển thị</p>
            <input
              className="w-full border border-border rounded-3xl px-5 py-4 text-2xl font-bold text-ink bg-white focus:outline-none focus:ring-2 focus:ring-primary/40"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Nhập tên của bạn"
            />
          </div>
          <div>
            <p className="text-xl font-semibold text-ink-soft mb-2">Ngày sinh</p>
            <input
              type="date"
              className="w-full border border-border rounded-3xl px-5 py-4 text-2xl font-bold text-ink bg-white focus:outline-none focus:ring-2 focus:ring-primary/40"
              value={birthDate ?? ''}
              onChange={e => setBirthDate(e.target.value)}
              max={new Date().toISOString().slice(0, 10)}
            />
            {age !== null && <p className="text-lg text-ink-soft mt-2">{age} tuổi</p>}
          </div>
          {error && <p role="alert" className="text-xl font-semibold text-danger">{error}</p>}
          {saved && <p role="status" className="text-xl font-bold text-sage-dark bg-sage-light rounded-3xl px-5 py-4 text-center">Đã lưu thành công</p>}
          <button
            type="button"
            onClick={handleSave}
            disabled={loading || name.trim().length < 2}
            className="w-full min-h-[64px] rounded-3xl bg-primary text-on-primary text-2xl font-extrabold hover:brightness-95 disabled:opacity-60 transition-all duration-200"
          >
            {loading ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </div>
      </div>
    )
  }

  const card = 'bg-surface border border-border rounded-4xl p-5 md:p-6'
  const bmi = user?.bmi != null ? Number(user.bmi) : null

  // Thiết kế `10 · Cài đặt & Gói dịch vụ` → "Hồ sơ cá nhân": hai cột.
  return (
    <div className="max-w-[1176px] mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-7 space-y-6 animate-fade-in">
      <SubPageHeader backTo={role === 'elder' ? '/elder-home' : '/settings'} backLabel={role === 'elder' ? 'Trang chính' : 'Quay lại Cài đặt'} icon="user" title="Hồ sơ cá nhân" subtitle="Tên, ảnh đại diện và ngày sinh của bạn" />

      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_320px] lg:grid-cols-[minmax(0,1fr)_400px] gap-5 items-start">
        <section className={`${card} space-y-5 animate-slide-up`} style={{ animationDelay: '40ms', opacity: 0 }} aria-label="Thông tin cá nhân">
          <div className="flex flex-col items-center gap-3 pb-2">
            <AvatarUploader size={96} />
            <p className="font-display text-xl font-extrabold text-ink">{user?.name}</p>
          </div>

          <Input label="Họ và tên" value={name} onChange={e => setName(e.target.value)} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <p className="text-sm font-semibold text-ink-soft mb-1.5 ml-0.5">Số điện thoại</p>
              <p className="text-sm font-bold text-ink-soft bg-warm-50 rounded-2xl px-4 py-3">{user?.phone ?? 'Chưa liên kết'}</p>
            </div>
            <div>
              <p className="text-sm font-semibold text-ink-soft mb-1.5 ml-0.5">Email</p>
              <p className="text-sm font-bold text-ink-soft bg-warm-50 rounded-2xl px-4 py-3 truncate">{user?.email ?? 'Chưa liên kết'}</p>
            </div>
          </div>

          <Input
            label="Ngày sinh"
            type="date"
            max={ymdToday()}
            value={birthDate ?? ''}
            onChange={e => setBirthDate(e.target.value)}
            hint={age !== null ? `${age} tuổi — dùng để tự tính tuổi cho trang BMI` : 'Dùng để tự tính tuổi cho trang BMI'}
          />

          {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}
          {saved && (
            <p role="status" className="text-sm font-bold text-sage-dark bg-sage-light rounded-2xl px-4 py-3 flex items-center justify-center gap-1.5">
              <Icon name="check" size={16} /> Đã lưu thành công
            </p>
          )}

          <Button onClick={handleSave} loading={loading} size="lg" className="w-full">Lưu thay đổi</Button>
        </section>

        <div className="space-y-5 min-w-0 animate-slide-up" style={{ animationDelay: '100ms', opacity: 0 }}>
          <section className={`${card} space-y-3`} aria-labelledby="pf-family">
            <h2 id="pf-family" className="font-display text-lg font-extrabold text-ink">Trong gia đình</h2>
            <dl className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-warm-50 px-4 py-3 animate-slide-right hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" style={{ animationDelay: '120ms', opacity: 0 }}>
                <dt className="text-ink-soft font-semibold">Vai trò</dt>
                <dd className="font-extrabold text-ink">{myRole === 'admin' ? 'Quản trị gia đình' : 'Thành viên'}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-warm-50 px-4 py-3 animate-slide-right hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200" style={{ animationDelay: '160ms', opacity: 0 }}>
                <dt className="text-ink-soft font-semibold">Cỡ chữ</dt>
                <dd className="font-extrabold text-ink flex items-center gap-2">{FONT_SIZES[user?.font_size ?? 'normal'].label} {role !== 'elder' && <Link to="/settings" className="text-[13px] text-primary-dark hover:underline">Đổi</Link>}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-warm-50 px-4 py-3">
                <dt className="text-ink-soft font-semibold">Ảnh bìa</dt>
                <dd><button type="button" onClick={openPicker} className="text-[13px] font-extrabold text-primary-dark hover:underline">Đổi ảnh bìa</button></dd>
              </div>
            </dl>
          </section>

          {/* Chỉ số sức khoẻ của chính mình — chỉ khi đã có BMI; giá trị và phân loại lấy từ server. */}
          {user && bmi !== null && (
            <section className={`${card} space-y-3`} aria-labelledby="pf-health">
              <div className="flex items-center justify-between gap-3">
                <h2 id="pf-health" className="font-display text-lg font-extrabold text-ink">Chỉ số sức khoẻ</h2>
                {user.bmi_updated_at && <span className="text-xs text-ink-soft">Cập nhật {new Date(user.bmi_updated_at).toLocaleDateString('vi-VN')}</span>}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-warm-50 rounded-2xl p-3 text-center"><p className="font-display text-lg font-extrabold text-ink">{Number(user.weight_kg).toFixed(1)}</p><p className="text-xs text-ink-soft">kg</p></div>
                <div className="bg-warm-50 rounded-2xl p-3 text-center"><p className="font-display text-lg font-extrabold text-ink">{Number(user.height_cm).toFixed(0)}</p><p className="text-xs text-ink-soft">cm</p></div>
                <div className="bg-warm-50 rounded-2xl p-3 text-center"><p className="font-display text-lg font-extrabold text-ink">{bmi.toFixed(1)}</p><p className="text-xs text-ink-soft">BMI</p></div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-full bg-primary-light text-primary-dark font-bold">{user.bmi_category}</span>
                {user.tdee_kcal && <span className="text-ink-soft">{Number(user.tdee_kcal).toLocaleString('vi-VN')} kcal/ngày</span>}
              </div>
              <Link to="/health/bmi" className="inline-flex items-center gap-1 text-[13px] font-extrabold text-primary-dark hover:underline">Cập nhật chỉ số <Icon name="chevron-right" size={16} /></Link>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
