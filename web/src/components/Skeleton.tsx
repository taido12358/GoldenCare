/**
 * Skeleton dùng chung cho trạng thái "Đang tải": thanh xám bo 8px thay cho từng dòng chữ, giữ nguyên bố
 * cục thật của màn (đặt đúng chỗ, đúng cỡ của nội dung sẽ hiện). Dùng class `.skeleton` (styles/index.css).
 */
export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return <div aria-hidden className={`skeleton ${className}`} />
}

/** Nhiều dòng chữ giả — dòng cuối ngắn hơn như đoạn văn thật. */
export function SkeletonText({ lines = 3, className = '' }: { lines?: number; className?: string }) {
  return (
    <div aria-hidden className={`space-y-2.5 ${className}`}>
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className={`skeleton h-4 ${i === lines - 1 && lines > 1 ? 'w-2/3' : 'w-full'}`} />
      ))}
    </div>
  )
}
