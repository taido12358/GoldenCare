import type { TemplateId } from '../templates'

/** Biểu tượng vẽ tay (SVG) cho từng mẫu thiệp — dùng thay emoji để mọi thiết bị hiển thị giống nhau. */
export function TemplateGlyph({ id, color, size = 40 }: { id: TemplateId; color: string; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 48 48', 'aria-hidden': true as const }
  switch (id) {
    case 'lotus':
      return (
        <svg {...common} fill={color}>
          <g opacity=".55"><path d="M24 40C12 36 6 26 6 16c9 1 16 8 18 24Z" /><path d="M24 40c12-4 18-14 18-24-9 1-16 8-18 24Z" /></g>
          <path d="M24 6c8 8 9 22 0 34C15 28 16 14 24 6Z" />
          <g opacity=".8"><path d="M24 40C15 38 10 30 12 22c8 2 12 9 12 18Z" /><path d="M24 40c9-2 14-10 12-18-8 2-12 9-12 18Z" /></g>
        </svg>
      )
    case 'rose':
      return (
        <svg {...common} fill={color}>
          <circle cx="24" cy="22" r="16" opacity=".28" />
          <circle cx="24" cy="22" r="11.5" opacity=".5" />
          <circle cx="24" cy="22" r="7" opacity=".75" />
          <path d="M24 17c4 0 6 4 3 7s-8 1-8-3 3-4 5-4Z" fill="#fff" opacity=".55" />
          <path d="M24 38c-6 0-10 3-11 8 6 0 10-3 11-8Zm0 0c6 0 10 3 11 8-6 0-10-3-11-8Z" opacity=".6" />
        </svg>
      )
    case 'butterfly':
      return (
        <svg {...common} fill={color}>
          <path d="M24 24C20 10 8 6 6 14c-2 8 8 12 18 10Z" />
          <path d="M24 24C28 10 40 6 42 14c2 8-8 12-18 10Z" />
          <path d="M24 26c-9-1-14 5-11 11 3 5 10 1 11-11Z" opacity=".7" />
          <path d="M24 26c9-1 14 5 11 11-3 5-10 1-11-11Z" opacity=".7" />
          <rect x="22.8" y="14" width="2.4" height="26" rx="1.2" />
        </svg>
      )
    default:
      return (
        <svg {...common} fill={color}>
          <path d="M24 3c1 12 3 14 15 15-12 1-14 3-15 15-1-12-3-14-15-15 12-1 14-3 15-15Z" />
          <path d="M38 30c.5 5 1.5 6 6 6.5-4.5.5-5.5 1.5-6 6.5-.5-5-1.5-6-6-6.5 4.5-.5 5.5-1.5 6-6.5Z" opacity=".7" />
          <path d="M10 32c.4 3.6 1.2 4.4 4.4 4.8-3.2.4-4 1.2-4.4 4.8-.4-3.6-1.2-4.4-4.4-4.8 3.2-.4 4-1.2 4.4-4.8Z" opacity=".55" />
        </svg>
      )
  }
}
