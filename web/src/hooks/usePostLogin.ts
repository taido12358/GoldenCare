import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'
import { useFamilyStore } from '../store/useFamilyStore'
import { familyService } from '../services/familyService'
import type { User } from '../services/authService'

interface LoginResult {
  user: User
  access_token: string
  refresh_token: string
  is_new_user: boolean
}

/**
 * Điều hướng sau khi đăng nhập thành công — dùng chung cho mọi phương thức
 * (SĐT+OTP, Google, email OTP, magic link): lưu phiên → hoàn tất hồ sơ nếu là
 * tài khoản mới, ngược lại khôi phục gia đình đã có hoặc đưa sang tạo gia đình.
 */
export function usePostLogin() {
  const navigate = useNavigate()
  const { login } = useAuthStore()
  const { setCurrentFamily } = useFamilyStore()

  return async (data: LoginResult): Promise<void> => {
    const { user, access_token, refresh_token, is_new_user } = data
    login(user, access_token, refresh_token)
    const pendingCode = sessionStorage.getItem('pending_invite_code')
    if (is_new_user) { navigate('/profile-setup'); return }
    if (pendingCode) {
      sessionStorage.removeItem('pending_invite_code')
      navigate(`/join-family?code=${pendingCode}`)
      return
    }
    try {
      const famRes = await familyService.getMyFamilies()
      const fams = famRes.data.data.families
      if (fams.length > 0) {
        setCurrentFamily(fams[0])
        navigate(user.role === 'elder' ? '/elder-home' : '/home')
      } else {
        navigate('/create-family')
      }
    } catch {
      navigate('/create-family')
    }
  }
}
