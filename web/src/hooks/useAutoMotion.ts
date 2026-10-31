import { useLayoutEffect } from 'react'

/**
 * Lớp chuyển động tự động cho luồng con cháu + trang công khai (KHÔNG dùng cho ông bà — ràng buộc ii):
 * - Khối nội dung (`section`, `article`, `figure`) hiện dần khi vào màn hình (lúc tải và khi cuộn).
 * - Phần tử con của lưới/danh sách trồi lên lần lượt (so le 45ms, tối đa 8 bậc).
 * - Ảnh mờ dần khi tải xong thay vì hiện "bụp".
 * - Nội dung đến sau (thay skeleton, đổi tab, tải thêm) cũng được áp — nhờ MutationObserver.
 *
 * Chỉ dùng thuộc tính `data-gm*` (React không đụng tới khi render lại → không chạy lại hiệu ứng) và thuộc tính
 * CSS `translate`/`scale` riêng (cộng dồn với `transform` của Tailwind, không làm lệch phần tử đang căn giữa).
 * Hỏng ở đâu thì nội dung vẫn hiện (không bao giờ kẹt ở trạng thái ẩn sau khi hiệu ứng kết thúc).
 * Tắt hẳn khi người dùng bật "giảm chuyển động".
 */

const BLOCK = 'section, article, figure'
const LIST = '.grid, ul, ol'
/** Vùng không áp hiệu ứng: hộp thoại, khung vẽ cây, khung chat cuộn liên tục, điều hướng, skeleton. */
const SKIP = '[role=dialog], [role=application], [aria-live], nav, header, footer, [aria-busy=true], [data-gm-skip], .animate-reveal-up, .opacity-0'
const STEP_MS = 45
const MAX_STEPS = 8

function skippable(el: Element): boolean {
  if (el.closest(SKIP)) return true
  const pos = getComputedStyle(el).position
  return pos === 'fixed' || pos === 'sticky'
}

export function useAutoMotion(rootSelector: string, routeKey: string): void {
  // useLayoutEffect: quét lần đầu TRƯỚC khi trình duyệt vẽ — tránh nháy (hiện → ẩn → hiện dần).
  useLayoutEffect(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const root = document.querySelector(rootSelector)
    if (!root) return

    const html = document.documentElement
    html.setAttribute('data-gm-motion', '')

    const reveal = (el: HTMLElement): void => {
      if (el.getAttribute('data-gm') !== 'pending') return
      io.unobserve(el)
      el.setAttribute('data-gm', 'in')
      // Xong hiệu ứng → bỏ hẳn trạng thái (không giữ `translate`/animation trên phần tử).
      const done = (): void => { el.setAttribute('data-gm', 'done'); el.style.removeProperty('--gm-delay') }
      el.addEventListener('animationend', done, { once: true })
      window.setTimeout(done, 1600) // phòng khi animationend không bắn (tab ẩn, trình duyệt tạm dừng hoạt ảnh…)
    }

    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) reveal(e.target as HTMLElement)
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 })

    // Lưới an toàn: phần tử đã nằm trong màn hình mà vẫn chờ (IntersectionObserver chưa/không báo) → hiện luôn.
    // Gọi sau mỗi lần quét và khi cuộn — nội dung không bao giờ kẹt ở trạng thái ẩn.
    const sweep = (): void => {
      const h = window.innerHeight
      root.querySelectorAll<HTMLElement>('[data-gm="pending"]').forEach(el => {
        const r = el.getBoundingClientRect()
        if (r.bottom > 0 && r.top < h && r.width > 0) reveal(el)
      })
    }
    let sweepTimer = 0
    const scheduleSweep = (): void => {
      window.clearTimeout(sweepTimer)
      sweepTimer = window.setTimeout(sweep, 700)
    }

    const mark = (el: HTMLElement, kind: 'fade' | 'rise', delayIdx: number): void => {
      if (el.hasAttribute('data-gm') || skippable(el)) return
      el.setAttribute('data-gm', 'pending')
      el.setAttribute('data-gm-kind', kind)
      if (delayIdx > 0) el.style.setProperty('--gm-delay', `${Math.min(delayIdx, MAX_STEPS) * STEP_MS}ms`)
      io.observe(el)
    }

    const markImg = (img: HTMLImageElement): void => {
      if (img.hasAttribute('data-gm-img') || img.complete || img.closest(SKIP)) return
      img.setAttribute('data-gm-img', 'loading')
      const ok = (): void => img.setAttribute('data-gm-img', 'loaded')
      const fail = (): void => img.removeAttribute('data-gm-img') // ảnh lỗi: để fallback của trang tự xử lý
      img.addEventListener('load', ok, { once: true })
      img.addEventListener('error', fail, { once: true })
    }

    const scan = (scope: ParentNode): void => {
      scope.querySelectorAll<HTMLElement>(BLOCK).forEach(el => mark(el, 'fade', 0))
      scope.querySelectorAll<HTMLElement>(LIST).forEach(list => {
        const kids = Array.from(list.children) as HTMLElement[]
        if (kids.length < 2 || kids.length > 40) return
        let i = 0
        for (const k of kids) {
          if (!k.hasAttribute('data-gm')) mark(k, 'rise', i)
          i++
        }
      })
      scope.querySelectorAll<HTMLImageElement>('img').forEach(markImg)
      scheduleSweep()
    }

    scan(root)

    // Nội dung đến sau (dữ liệu tải xong thay skeleton, trang lazy, đổi tab…). MutationObserver đã tự gom các thay đổi
    // và chạy trước lần vẽ kế tiếp → quét ngay tại đây (không qua requestAnimationFrame: rAF bị dừng khi trang không hiển thị).
    const mo = new MutationObserver(() => scan(root))
    mo.observe(root, { childList: true, subtree: true })

    // Bóng nhẹ cho thanh đầu trang khi đã cuộn + lưới an toàn khi cuộn.
    const onScroll = (): void => {
      if (window.scrollY > 8) html.setAttribute('data-gm-scrolled', '')
      else html.removeAttribute('data-gm-scrolled')
      scheduleSweep()
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      io.disconnect()
      mo.disconnect()
      window.clearTimeout(sweepTimer)
      window.removeEventListener('scroll', onScroll)
      html.removeAttribute('data-gm-scrolled')
      html.removeAttribute('data-gm-motion')
      // Rời trang giữa chừng: hiện ngay mọi phần tử còn chờ (không để kẹt ẩn).
      root.querySelectorAll('[data-gm="pending"]').forEach(el => el.setAttribute('data-gm', 'done'))
    }
  }, [rootSelector, routeKey])
}
