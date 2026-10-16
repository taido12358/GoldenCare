import { motion, Variants } from 'framer-motion'

interface Props {
  text: string
  /** true = bắt đầu hiện (quay lại false thì ẩn ngay để xem lại được). */
  on: boolean
  /** Độ trễ (giây) trước chữ đầu tiên. */
  start: number
  /** Giây giữa hai đơn vị liên tiếp. */
  step: number
  /** 'chars' = từng ký tự (cho tên người nhận); 'words' = từng từ (cho lời chúc). */
  by: 'chars' | 'words'
  /** Hiệu ứng nét dần (chỉ nên dùng cho ít ký tự). */
  blur?: boolean
}

/** Số đơn vị mà SplitText sẽ tách — để tính thời gian nối tiếp giữa các khối chữ. */
export function countUnits(text: string, by: 'chars' | 'words'): number {
  return by === 'chars' ? Array.from(text).length : text.split(/\s+/).filter(Boolean).length
}

/** Hiện chữ lần lượt từng ký tự/từ (trượt nhẹ lên + hiện dần), như đang được viết ra. */
export function SplitText({ text, on, start, step, by, blur = false }: Props) {
  const variants: Variants = {
    hide: { opacity: 0, y: 12, filter: blur ? 'blur(6px)' : 'blur(0px)', transition: { duration: 0.15 } },
    show: (i: number) => ({
      opacity: 1, y: 0, filter: 'blur(0px)',
      transition: { delay: start + i * step, duration: 0.55, ease: 'easeOut' },
    }),
  }
  const common = { variants, animate: on ? 'show' : 'hide', initial: false, style: { display: 'inline-block', willChange: 'transform, opacity' } as const }

  if (by === 'chars') {
    return (
      <>
        {Array.from(text).map((ch, i) => (
          <motion.span key={i} custom={i} {...common}>{ch === ' ' ? ' ' : ch}</motion.span>
        ))}
      </>
    )
  }
  // Giữ nguyên khoảng trắng và xuống dòng (CSS white-space: pre-line) bằng cách tách theo cụm khoảng trắng.
  let word = 0
  return (
    <>
      {text.split(/(\s+)/).map((part, k) =>
        /^\s+$/.test(part) || part === ''
          ? part
          : <motion.span key={k} custom={word++} {...common}>{part}</motion.span>,
      )}
    </>
  )
}
