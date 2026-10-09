/** Ảnh header có sẵn của web (SVG vẽ tay trong `public/headers/`). Thay bằng ảnh thật chỉ cần thay file cùng tên. */
export interface HeaderPreset { key: string; label: string; src: string }

export const HEADER_PRESETS: HeaderPreset[] = [
  { key: 'binh-minh', label: 'Bình minh', src: '/headers/binh-minh.svg' },
  { key: 'vuon-xuan', label: 'Vườn xuân', src: '/headers/vuon-xuan.svg' },
  { key: 'den-long', label: 'Đèn lồng', src: '/headers/den-long.svg' },
  { key: 'mai-am', label: 'Mái ấm', src: '/headers/mai-am.svg' },
]

export function presetByKey(key: string | null | undefined): HeaderPreset {
  return HEADER_PRESETS.find(p => p.key === key) ?? HEADER_PRESETS[0]
}
