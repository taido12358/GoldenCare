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
  return by === 'chars' ? Array.from(text).filter(c => !/\s/.test(c)).length : text.split(/\s+/).filter(Boolean).length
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

  // Tách theo cụm khoảng trắng: khoảng trắng/xuống dòng giữ nguyên (CSS white-space: pre-line), còn lại là các từ.
  const parts = text.split(/(\s+)/)
  let unit = 0

  if (by === 'chars') {
    // Gom ký tự theo từng từ (nowrap) để khi xuống dòng không bị ngắt giữa từ.
    return (
      <>
        {parts.map((part, k) =>
          part === '' || /^\s+$/.test(part)
            ? ' '
            : (
              <span key={k} style={{ display: 'inline-block', whiteSpace: 'nowrap' }}>
                {Array.from(part).map((ch, j) => <motion.span key={j} custom={unit++} {...common}>{ch}</motion.span>)}
              </span>
            ),
        )}
      </>
    )
  }
  return (
    <>
      {parts.map((part, k) =>
        part === '' || /^\s+$/.test(part)
          ? part
          : <motion.span key={k} custom={unit++} {...common}>{part}</motion.span>,
      )}
    </>
  )
}
