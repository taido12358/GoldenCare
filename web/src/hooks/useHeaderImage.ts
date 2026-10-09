import { useEffect } from 'react'
import { useAuthStore } from '../store/useAuthStore'
import { useFamilyStore } from '../store/useFamilyStore'
import { useHeaderStore } from '../store/useHeaderStore'
import { presetByKey } from '../config/headerPresets'

function dayOfYear(d = new Date()) {
  return Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 86_400_000)
}

/** Địa chỉ ảnh header của người dùng hiện tại, theo chế độ đã chọn (mặc định luôn có ảnh để giao diện không trống). */
export function useHeaderImage(): string {
  const user = useAuthStore(s => s.user)
  const familyId = useFamilyStore(s => s.currentFamily?.id ?? null)
  const photos = useHeaderStore(s => s.photos)
  const loadedFor = useHeaderStore(s => s.loadedFor)
  const loadPhotos = useHeaderStore(s => s.loadPhotos)

  const mode = user?.header_mode ?? 'default'
  useEffect(() => {
    if (mode === 'memories' && familyId) void loadPhotos(familyId)
  }, [mode, familyId, loadPhotos])

  if (mode === 'custom' && user?.header_photo_url) return user.header_photo_url
  if (mode === 'memories' && loadedFor === familyId && photos.length > 0) return photos[dayOfYear() % photos.length]
  return presetByKey(user?.header_preset).src
}
