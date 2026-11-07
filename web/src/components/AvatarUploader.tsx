import { useRef, useState } from 'react'
import { Avatar } from './Avatar'
import { Icon } from './Icon'
import { ImageCropModal } from './ImageCropModal'
import { useAvatarUpload } from '../hooks/useAvatarUpload'
import { useAuthStore } from '../store/useAuthStore'
import { toast } from '../store/useToastStore'

interface AvatarUploaderProps {
  size?: number
  className?: string
}

/** Ảnh đại diện bấm → chọn ảnh → cắt/căn chỉnh → upload. */
export function AvatarUploader({ size = 112, className = '' }: AvatarUploaderProps) {
  const { user } = useAuthStore()
  const { uploadBlob, uploading } = useAvatarUpload()
  const fileRef = useRef<HTMLInputElement>(null)
  const [cropSrc, setCropSrc] = useState<string | null>(null)

  const onFilePick = (file: File | undefined) => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setCropSrc(url)
    if (fileRef.current) fileRef.current.value = ''
  }

  const onCropConfirm = async (blob: Blob) => {
    closeCrop()
    const ok = await uploadBlob(blob)
    if (!ok) toast.error('Chưa đổi được ảnh. Bạn thử lại nhé.')
  }

  const closeCrop = () => {
    if (cropSrc) URL.revokeObjectURL(cropSrc)
    setCropSrc(null)
  }

  return (
    <>
      <div className={`relative inline-block animate-scale-in ${className}`} style={{ width: size, height: size, opacity: 0 }}>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          aria-label="Đổi ảnh đại diện"
          className="group block w-full h-full rounded-full overflow-hidden ring-4 ring-white/80 shadow-md disabled:opacity-70"
        >
          <span className="block w-full h-full [&>div]:!w-full [&>div]:!h-full [&>div]:!text-3xl">
            <Avatar src={user?.avatar_url} name={user?.name} size="xl" />
          </span>
          {uploading && (
            <span className="absolute inset-0 flex items-center justify-center bg-scrim/40">
              <svg className="animate-spin h-6 w-6 text-white" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
            </span>
          )}
        </button>
        <span
          aria-hidden
          className="absolute -right-1 -bottom-1 w-9 h-9 rounded-full bg-primary text-white flex items-center justify-center shadow-md border-2 border-white pointer-events-none"
        >
          <Icon name="camera" size={18} />
        </span>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={e => onFilePick(e.target.files?.[0])} />
      </div>

      {cropSrc && (
        <ImageCropModal src={cropSrc} onConfirm={blob => void onCropConfirm(blob)} onClose={closeCrop} />
      )}
    </>
  )
}
