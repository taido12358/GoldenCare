import { SVGProps } from 'react'

/**
 * Bộ icon line dùng chung — thay emoji ở nav/nút hành động chính theo
 * docs/project/ui-ux-upgrade-plan.md mục 3.2 "Icon set thống nhất". Tự vẽ
 * (không thêm dependency) — mỗi icon là 1 path 24x24 stroke `currentColor`,
 * màu/kích thước điều khiển qua className của component cha.
 * Emoji vẫn giữ nguyên ở nội dung văn hoá (EVENT_TYPES, lời chúc...).
 */
export type IconName =
  | 'home'
  | 'calendar'
  | 'image'
  | 'mail-heart'
  | 'heart-pulse'
  | 'settings'
  | 'search'
  | 'bell'
  | 'logout'
  | 'plus'
  | 'camera'
  | 'users'
  | 'shield'
  | 'chevron-right'
  | 'edit'
  | 'wallet'
  | 'check'
  | 'clock'
  | 'gift'
  | 'footprints'
  | 'droplet'
  | 'moon'
  | 'menu'
  | 'x'
  | 'pill'
  | 'arrow-right'
  | 'history'
  | 'user'
  | 'link'
  | 'copy'
  | 'flame'
  | 'route'
  | 'scale'

const PATHS: Record<IconName, JSX.Element> = {
  home: (
    <path d="M4 11.5 12 4l8 7.5M6 9.8V20h5v-5.5h2V20h5V9.8" />
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="15" rx="3" />
      <path d="M4 10h16M8.5 3v4M15.5 3v4" />
    </>
  ),
  image: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
      <circle cx="9" cy="10" r="1.75" />
      <path d="m5 17.5 5-5 3.5 3.5L18.5 11 21 13.5" />
    </>
  ),
  'mail-heart': (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m4 7 8 6.2L20 7" />
    </>
  ),
  'heart-pulse': (
    <path d="M12 20.5s-7.5-4.6-9.9-9.4C.5 7.4 2.4 4 5.8 4c2 0 3.4 1.1 4.2 2.2C10.8 5.1 12.2 4 14.2 4c3.4 0 5.3 3.4 3.7 7.1-.4 1-1.1 2-1.9 2.9h-3.1l-1.4-2.4-1.8 3.6-1.3-2.2H5.4" />
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l1.8-1.4-2-3.4-2.1.7a7.7 7.7 0 0 0-2.6-1.5L14 2.5h-4l-.5 2.4a7.7 7.7 0 0 0-2.6 1.5l-2.1-.7-2 3.4L4.6 10.5a7.6 7.6 0 0 0 0 3l-1.8 1.4 2 3.4 2.1-.7c.75.66 1.63 1.17 2.6 1.5l.5 2.4h4l.5-2.4a7.7 7.7 0 0 0 2.6-1.5l2.1.7 2-3.4-1.8-1.4Z" />
    </>
  ),
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="6.8" />
      <path d="m20 20-4.35-4.35" />
    </>
  ),
  bell: (
    <>
      <path d="M5.5 17h13l-1.6-2.4a3 3 0 0 1-.5-1.67V10a4.4 4.4 0 0 0-8.8 0v2.93c0 .6-.17 1.18-.5 1.67L5.5 17Z" />
      <path d="M9.5 20a2.5 2.5 0 0 0 5 0" />
    </>
  ),
  logout: (
    <>
      <path d="M9 20H5.5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2H9" />
      <path d="m15 16 4-4-4-4M19 12H9" />
    </>
  ),
  plus: <path d="M12 4.5v15M4.5 12h15" />,
  camera: (
    <>
      <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h1.8l1-1.7A1.5 1.5 0 0 1 9.6 4.5h4.8a1.5 1.5 0 0 1 1.3.8l1 1.7h1.8A1.5 1.5 0 0 1 20 8.5v9A1.5 1.5 0 0 1 18.5 19h-13A1.5 1.5 0 0 1 4 17.5Z" />
      <circle cx="12" cy="13" r="3.4" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8.5" r="3.2" />
      <path d="M3 19c.7-3 2.9-4.7 6-4.7s5.3 1.7 6 4.7" />
      <circle cx="17.2" cy="9.2" r="2.4" />
      <path d="M20.8 19c-.4-2.2-1.6-3.7-3.3-4.4" />
    </>
  ),
  shield: (
    <path d="M12 3.5 19 6v5.3c0 4.5-2.9 7.6-7 9.2-4.1-1.6-7-4.7-7-9.2V6l7-2.5Zm-3.2 8.3 2.2 2.2 4.4-4.4" />
  ),
  'chevron-right': <path d="m9.5 5 7 7-7 7" />,
  edit: (
    <path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3Z M14 6l4 4" />
  ),
  wallet: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="3" />
      <path d="M3 10h18" />
      <circle cx="16.5" cy="14" r="1.1" />
    </>
  ),
  check: <path d="m4.5 12.5 5 5 10-10" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3.2 2" />
    </>
  ),
  gift: (
    <>
      <rect x="3.5" y="9.5" width="17" height="10.5" rx="2" />
      <path d="M3.5 13.5h17M12 9.5V20" />
      <path d="M12 9.5C9 9.5 7.5 8 7.5 6.5a2 2 0 0 1 4-.3c.3.8.5 1.7.5 3.3Zm0 0c3 0 4.5-1.5 4.5-3a2 2 0 0 0-4-.3c-.3.8-.5 1.7-.5 3.3Z" />
    </>
  ),
  footprints: (
    <>
      <path d="M8 3.8c1.6 0 2.6 1.4 2.6 3.4 0 1.6-.5 2.4-.5 4 0 1.5.9 2 .9 3.4a2.5 2.5 0 0 1-5 0c0-2 .9-2.9.9-5.6 0-1.7-.4-2.3-.4-3.6a1.6 1.6 0 0 1 1.5-1.6Z" />
      <path d="M16.5 10c1.6 0 2.6 1.4 2.6 3.4 0 1.6-.5 2.4-.5 4 0 1.5.9 2 .9 3.4a2.5 2.5 0 0 1-5 0c0-2 .9-2.9.9-5.6 0-1.7-.4-2.3-.4-3.6a1.6 1.6 0 0 1 1.5-1.6Z" />
    </>
  ),
  droplet: (
    <path d="M12 3.5s6 6.2 6 10.6a6 6 0 0 1-12 0c0-4.4 6-10.6 6-10.6Z" />
  ),
  moon: <path d="M20 14.2A8.5 8.5 0 1 1 9.8 4a6.7 6.7 0 0 0 10.2 10.2Z" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  x: <path d="M6 18 18 6M6 6l12 12" />,
  pill: (
    <>
      <rect x="3.5" y="9" width="17" height="6" rx="3" transform="rotate(-35 12 12)" />
      <path d="m9.8 8.7 5.5 5.5" />
    </>
  ),
  'arrow-right': <path d="M4.5 12h15M13 5.5 19.5 12 13 18.5" />,
  history: (
    <>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" />
      <path d="M3.5 4v4.5H8" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.3" r="3.6" />
      <path d="M4.8 19.5c.9-3.3 3.4-5.2 7.2-5.2s6.3 1.9 7.2 5.2" />
    </>
  ),
  link: (
    <path d="M9.5 14.5 14.5 9.5M8 15.8l-2 2a3.3 3.3 0 0 1-4.7-4.7l3.2-3.2a3.3 3.3 0 0 1 4.7 0M16 8.2l2-2a3.3 3.3 0 0 1 4.7 4.7l-3.2 3.2a3.3 3.3 0 0 1-4.7 0" />
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="12" height="12" rx="2.5" />
      <path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-9a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2" />
    </>
  ),
  flame: (
    <path d="M12 21.5c-4 0-6.5-2.7-6.5-6.3 0-2.9 1.8-4.6 2.9-6.8.6-1.2.7-2.4.4-3.9 2.6.9 4.3 3 4.6 5.3.2-1 .1-1.9-.3-2.9 2.7 1.3 5.4 4.2 5.4 8 0 3.9-2.6 6.6-6.5 6.6Z" />
  ),
  route: (
    <>
      <circle cx="5" cy="12" r="2" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="2" fill="currentColor" stroke="none" />
      <path d="M7.5 12h2m3 0h2m3 0h2" />
    </>
  ),
  scale: (
    <>
      <rect x="3.5" y="17.5" width="17" height="3.5" rx="1.5" />
      <path d="M12 17.5V5" />
      <path d="M6.5 5h11" />
      <path d="M6.5 5 3.8 10.8a3 3 0 0 0 5.4 0L6.5 5Z" />
      <path d="M17.5 5l-2.7 5.8a3 3 0 0 0 5.4 0L17.5 5Z" />
    </>
  ),
}

interface IconProps extends SVGProps<SVGSVGElement> {
  name: IconName
  size?: number
}

export function Icon({ name, size = 22, strokeWidth = 1.9, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {PATHS[name]}
    </svg>
  )
}
