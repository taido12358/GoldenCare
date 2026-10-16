// Mẫu thiệp — id PHẢI khớp VALID_TEMPLATES ở server/src/routes/greetingCard.ts.
export type TemplateId = 'lotus' | 'rose' | 'butterfly' | 'star'

export interface CardTemplate {
  id: TemplateId
  name: string
  tagline: string
  /** 3 sắc của phong thư: sáng → vừa → đậm. */
  env: [string, string, string]
  /** Màu nhấn (tên người nhận, tim, đường viền). */
  accent: string
  /** 4 điểm dừng của nền tối quanh thiệp (tâm → rìa). */
  scene: [string, string, string, string]
  /** Màu pháo hoa / hạt sáng. */
  confetti: string[]
  /** Màu cánh hoa / cánh bướm trôi nền. */
  ambient: string[]
  /** Nền giấy thiệp. */
  paper: [string, string]
}

export const TEMPLATES: Record<TemplateId, CardTemplate> = {
  lotus: {
    id: 'lotus', name: 'Hoa sen', tagline: 'Thanh nhã, dịu dàng',
    env: ['#ffb4d1', '#f25a9a', '#b91c65'], accent: '#d72b75',
    scene: ['#6f2b4f', '#3a1440', '#1a0b2b', '#0a0818'],
    confetti: ['#ffe7a3', '#ff72b6', '#ffffff', '#ffc4dd', '#e9a8ff'],
    ambient: ['#ffd5e4', '#ffb3d1', '#ffffff', '#ff8fbd'],
    paper: ['#fffaf6', '#ffeef4'],
  },
  rose: {
    id: 'rose', name: 'Hoa hồng', tagline: 'Nồng ấm, chân thành',
    env: ['#ff9aa2', '#e0344c', '#8f1230'], accent: '#c81e3c',
    scene: ['#6e1f2c', '#3a1020', '#1c0912', '#0b050a'],
    confetti: ['#ffd1d6', '#ff4d6a', '#ffe7a3', '#ffffff', '#ff9aa8'],
    ambient: ['#ff6b81', '#e0344c', '#ff9aa8', '#b81d3a'],
    paper: ['#fff8f6', '#ffe9ec'],
  },
  butterfly: {
    id: 'butterfly', name: 'Cánh bướm', tagline: 'Nhẹ nhàng, bay bổng',
    env: ['#d6c2ff', '#8e63e6', '#5a34a8'], accent: '#7a4bd1',
    scene: ['#4a2f7e', '#27164f', '#130b2d', '#080818'],
    confetti: ['#d8c4ff', '#a98bff', '#ffffff', '#ffc4f0', '#ffe7a3'],
    ambient: ['#c9b3ff', '#a98bff', '#ffc4f0', '#8fd3ff'],
    paper: ['#fbf9ff', '#f0e8ff'],
  },
  star: {
    id: 'star', name: 'Ngôi sao', tagline: 'Rạng rỡ, toả sáng',
    env: ['#ffe9a8', '#e8a92e', '#a56b12'], accent: '#b8860b',
    scene: ['#4d3c1c', '#2a2142', '#150f2c', '#080818'],
    confetti: ['#fff2b0', '#ffd166', '#ffffff', '#ffb347', '#ffe7a3'],
    ambient: ['#fff2b0', '#ffd166', '#ffffff', '#ffe08a'],
    paper: ['#fffdf2', '#fff6d6'],
  },
}

export const TEMPLATE_LIST: CardTemplate[] = [TEMPLATES.lotus, TEMPLATES.rose, TEMPLATES.butterfly, TEMPLATES.star]

export function getTemplate(id: string | undefined | null): CardTemplate {
  return (id && TEMPLATES[id as TemplateId]) || TEMPLATES.lotus
}

/** CSS custom properties của một mẫu — gắn lên phần tử gốc của cảnh để mọi lớp con dùng chung. */
export function templateVars(t: CardTemplate): Record<string, string> {
  return {
    '--env-1': t.env[0], '--env-2': t.env[1], '--env-3': t.env[2], '--accent': t.accent,
    '--sc-1': t.scene[0], '--sc-2': t.scene[1], '--sc-3': t.scene[2], '--sc-4': t.scene[3],
    '--paper-1': t.paper[0], '--paper-2': t.paper[1],
  }
}

/** Lời chúc gợi ý (ngày 20/10) — người dùng bấm để điền nhanh rồi tự sửa. */
export const SAMPLE_MESSAGES: string[] = [
  'Chúc mẹ luôn khoẻ mạnh, rạng rỡ và thật nhiều niềm vui. Con yêu mẹ rất nhiều!',
  'Chúc cô một ngày 20/10 ngập tràn hoa và nụ cười. Cảm ơn cô đã luôn tận tâm với chúng em.',
  'Chúc em luôn xinh đẹp, tự tin và hạnh phúc. Anh luôn ở bên em, hôm nay và mãi mãi.',
  'Chúc bạn một ngày 20/10 thật trọn vẹn: nhiều hoa, nhiều quà và thật nhiều yêu thương nhé!',
]
