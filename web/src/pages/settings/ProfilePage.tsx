import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { authService } from '../../services/authService'
import { Button } from '../../components/Button'
import { Input, Select } from '../../components/Input'
import { Avatar } from '../../components/Avatar'
import { FONT_SIZES } from '../../config/constants'

export default function ProfilePage() {
  const navigate = useNavigate()
  const { user, setUser } = useAuthStore()
  const [name, setName] = useState(user?.name ?? '')
  const [fontSize, setFontSize] = useState<'normal' | 'large' | 'x-large'>(user?.font_size ?? 'normal')
  const [loading, setLoading] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  const handleSave = async () => {
    if (!name.trim() || !user?.role) return
    setLoading(true)
    try {
      const res = await authService.updateProfile({ name: name.trim(), role: user.role, font_size: fontSize })
      setUser(res.data.data.user)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch { setError('Không thể lưu thông tin') }
    finally { setLoading(false) }
  }

  const fontSizeOptions = Object.entries(FONT_SIZES).map(([k, v]) => ({ value: k, label: v.label }))

  return (
    <div className="page-container max-w-xl">
      <button onClick={() => navigate('/settings')} className="flex items-center gap-2 text-sm text-muted hover:text-ink mb-6">← Quay lại</button>
      <h1 className="text-2xl font-bold text-ink mb-6">Hồ sơ cá nhân</h1>

      <div className="bg-surface rounded-2xl border border-border p-6 space-y-5">
        <div className="flex justify-center">
          <Avatar src={user?.avatar_url} name={user?.name} size="xl" />
        </div>

        <Input label="Họ và tên" value={name} onChange={e => setName(e.target.value)} />

        <div>
          <label className="text-sm font-medium text-ink block mb-1">Số điện thoại</label>
          <p className="text-sm text-muted bg-bg rounded-xl px-3.5 py-2.5">{user?.phone}</p>
        </div>

        <div>
          <label className="text-sm font-medium text-ink block mb-1">Vai trò</label>
          <p className="text-sm text-muted bg-bg rounded-xl px-3.5 py-2.5">{user?.role === 'elder' ? '👴 Ông bà' : '👨‍💼 Con cháu'}</p>
        </div>

        <Select label="Cỡ chữ" value={fontSize} onChange={e => setFontSize(e.target.value as 'normal' | 'large' | 'x-large')} options={fontSizeOptions} />

        {error && <p className="text-sm text-danger">{error}</p>}
        {saved && <p className="text-sm text-success">✓ Đã lưu thành công</p>}

        <Button onClick={handleSave} loading={loading} className="w-full">Lưu thay đổi</Button>
      </div>
    </div>
  )
}
