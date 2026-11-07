import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/Button'
import { OtpCells } from '../../components/OtpCells'
import { SetupStepper } from '../../components/SetupStepper'
import { AuthSplitLayout } from '../../components/AuthSplitLayout'
import { QrScanner } from '../../components/QrScanner'
import { familyService } from '../../services/familyService'
import { familyGroupService } from '../../services/familyGroupService'
import { useFamilyStore } from '../../store/useFamilyStore'
import { useAuthStore } from '../../store/useAuthStore'
import { pathAfterFamilySetup } from '../../utils/welcome'
import { Icon } from '../../components/Icon'
import { getFriendlyErrorMessage } from '../../utils/errorMessage'

// Trả về HTTP status code từ lỗi axios (undefined nếu không phải lỗi HTTP)
function getHttpStatus(err: unknown): number | undefined {
  const e = err as { response?: { status?: number } } | undefined
  return e?.response?.status
}

export default function JoinFamilyPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { setCurrentFamily } = useFamilyStore()
  const { user, isAuthenticated } = useAuthStore()
  const [code, setCode] = useState(() => (searchParams.get('code') ?? '').toUpperCase())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showScanner, setShowScanner] = useState(false)
  const fromQR = !!searchParams.get('code')
  const [preview, setPreview] = useState<{ name: string; type: 'family' | 'group'; member_count: number } | null>(null)
  const [previewing, setPreviewing] = useState(false)

  const joinWithCode = async (joinCode: string) => {
    if (!joinCode.trim()) { setError('Vui lòng nhập mã mời'); return }
    setLoading(true)
    setError('')
    try {
      // Thử tham gia gia đình (nhánh) trước; nếu 404 thì thử tham gia dòng họ
      let family, memberRole: string
      try {
        const res = await familyService.join(joinCode.trim().toUpperCase())
        family = res.data.data.family
        memberRole = res.data.data.member_role
      } catch (familyErr) {
        if (getHttpStatus(familyErr) !== 404) throw familyErr
        // Mã không khớp gia đình → thử dòng họ
        const res = await familyGroupService.joinByGroupCode(joinCode.trim().toUpperCase())
        family = res.data.data.family
        memberRole = res.data.data.member_role
      }
      setCurrentFamily({ ...family, my_role: memberRole as 'admin' | 'member' | 'elder' })
      navigate(pathAfterFamilySetup(user))
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Mã mời không hợp lệ hoặc đã hết hạn'))
    } finally {
      setLoading(false)
    }
  }

  // Khi code đến từ URL param (QR redirect), hiện bước xác nhận trước khi join.
  // Nếu chưa đăng nhập: lưu code vào sessionStorage rồi chuyển sang đăng nhập.
  useEffect(() => {
    const qrCode = searchParams.get('code')
    if (!qrCode || qrCode.length !== 6) return
    if (!isAuthenticated) {
      sessionStorage.setItem('pending_invite_code', qrCode.toUpperCase())
      navigate('/login', { replace: true })
      return
    }
    // Lấy tên gia đình để xác nhận trước khi join
    setPreviewing(true)
    familyService.lookup(qrCode.toUpperCase())
      .then(r => setPreview(r.data.data))
      .catch(() => setError('Mã mời không hợp lệ hoặc đã hết hạn'))
      .finally(() => setPreviewing(false))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault()
    await joinWithCode(code)
  }

  // QR scanner trong app → trích URL param ?code= hoặc dùng thẳng chuỗi 6 ký tự
  const handleQrScan = (text: string) => {
    setShowScanner(false)
    const urlMatch = text.match(/[?&]code=([A-Z0-9]{6})/i)
    const direct = text.trim().match(/^[A-Z0-9]{6}$/i)
    const extracted = urlMatch ? urlMatch[1].toUpperCase() : direct ? direct[0].toUpperCase() : ''
    if (extracted) {
      setCode(extracted)
      void joinWithCode(extracted)
    } else {
      setError('Mã QR không hợp lệ. Vui lòng nhập mã thủ công.')
    }
  }

  const cells = Array.from({ length: 6 }, (_, i) => code[i] ?? '')

  // Thiết kế `03 · Xác thực & Onboarding` → "Tham gia gia đình" (Bước 2/3).
  return (
    <>
      {showScanner && <QrScanner onScan={handleQrScan} onClose={() => setShowScanner(false)} />}

      <AuthSplitLayout>
        <SetupStepper currentStep={2} />
        <h2 className="text-[22px] font-extrabold text-ink leading-tight animate-slide-down">Nhập mã mời</h2>
        <p className="mt-2 text-sm text-ink-soft leading-relaxed animate-fade-in" style={{ animationDelay: '80ms', opacity: 0 }}>
          Mã gồm 6 ký tự, do người tạo gia đình gửi cho bạn qua Zalo hoặc tin nhắn.
        </p>

        {fromQR && previewing ? (
          <div className="flex flex-col items-center gap-4 py-8" aria-live="polite">
            <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
            <p className="text-sm font-semibold text-ink-soft">Đang kiểm tra mã…</p>
          </div>
        ) : fromQR && preview && !error ? (
          <div className="mt-6 flex flex-col gap-4 animate-slide-up" style={{ animationDelay: '120ms', opacity: 0 }}>
            <div className="rounded-3xl bg-primary-light border-2 border-primary/30 px-5 py-4 text-center space-y-1">
              <p className="text-xs font-semibold text-ink-soft uppercase tracking-wide">{preview.type === 'group' ? 'Dòng họ' : 'Gia đình'}</p>
              <p className="font-display text-xl font-extrabold text-ink break-words">{preview.name}</p>
              <p className="text-sm text-ink-soft">{preview.member_count} thành viên</p>
            </div>
            {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}
            <Button size="lg" loading={loading} onClick={() => void joinWithCode(code)} className="w-full">Tham gia</Button>
            <Button variant="outline" onClick={() => { setPreview(null); setError('') }} className="w-full">Hủy</Button>
          </div>
        ) : fromQR && loading ? (
          <div className="flex flex-col items-center gap-4 py-8" aria-live="polite">
            <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
            <p className="text-sm font-semibold text-ink-soft">Đang tham gia gia đình…</p>
          </div>
        ) : (
          <form onSubmit={handleJoin} className="mt-6 flex flex-col gap-4 animate-slide-up" style={{ animationDelay: '120ms', opacity: 0 }}>
            <OtpCells
              label="Mã mời"
              mode="alnum"
              value={cells}
              onChange={next => { setCode(next.join('')); setError('') }}
              error={!!error}
              autoFocus={!fromQR}
            />
            {error ? (
              <p role="alert" className="text-sm font-semibold text-danger">{error}</p>
            ) : (
              <p className="flex items-center gap-2 text-xs font-semibold text-ink-soft">
                <Icon name="info" size={16} /> Không phân biệt chữ hoa, chữ thường — dán cả mã cũng được
              </p>
            )}
            <Button type="submit" size="lg" loading={loading} disabled={code.length < 6} className="w-full">Tham gia gia đình</Button>
            <Button type="button" variant="outline" onClick={() => setShowScanner(true)} className="w-full">
              <Icon name="qr-code" size={20} /> Quét mã QR bằng camera
            </Button>
          </form>
        )}

        <p className="mt-5 flex items-start gap-2 rounded-2xl bg-warm-50 px-4 py-3 text-xs font-semibold text-ink-soft">
          <Icon name="chat-circle" size={18} className="flex-shrink-0 text-primary-dark" />
          Chưa có mã? Nhờ người đã tạo gia đình mở mục Gia đình → thẻ mời, rồi gửi mã hoặc ảnh QR cho bạn.
        </p>
        <Button variant="ghost" onClick={() => navigate('/create-family')} className="w-full mt-3">
          Tạo gia đình mới thay vì tham gia
        </Button>
      </AuthSplitLayout>
    </>
  )
}
