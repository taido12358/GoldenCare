import { useEffect, useRef, useState } from 'react'

interface UseRevealOptions {
  threshold?: number
  once?: boolean
  rootMargin?: string
}

export function useReveal(thresholdOrOptions: number | UseRevealOptions = 0.12) {
  const opts: UseRevealOptions =
    typeof thresholdOrOptions === 'number'
      ? { threshold: thresholdOrOptions }
      : thresholdOrOptions

  const { threshold = 0.12, once = true, rootMargin = '0px' } = opts

  const ref = useRef<HTMLElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          if (once) obs.disconnect()
        } else if (!once) {
          setVisible(false)
        }
      },
      { threshold, rootMargin }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [threshold, once, rootMargin])

  return [ref, visible] as const
}
