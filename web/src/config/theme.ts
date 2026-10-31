/**
 * Bảng màu web — NGUỒN DUY NHẤT cho mọi giá trị hex của web.
 *
 * Các token lõi (primary, primary.dark/light, bg, surface, border, ink, ink.soft, sage, secondary, danger
 * và 5 token tối) theo hợp đồng 01/2026/HĐKV-GM — ràng buộc (v) + Phụ lục 2, bảng ở CLAUDE-CODE-TASK.md
 * mục 3.3: primary = #F47B20. Các token còn lại giữ nguyên giá trị cũ cho tới bước 0 (design system).
 *
 * Lịch sử: bản đầu trích từ file Figma cũ "GoldenMemories-Web" —
 * Giá trị trích trực tiếp từ file Figma (fileKey KkoGGoXYq7HKpiYCTr0fMh): cam thương hiệu #E25C31,
 * nền hồng đào #F9DED6 (= cam 20% trên nền trắng), viền/đường kẻ #EBD8CB & #F4C4B5, nền trang
 * #F3F3F3, chữ đen, badge vàng #FEF3C7/#B45309 và đỏ #FFDAD6/#BA1A1A. Xem
 * docs/project/figma-web-spec.md và ADR-0007.
 *
 * `tailwind.config.ts` import trực tiếp object này để sinh class Tailwind
 * (bg-primary, text-danger...). Những chỗ KHÔNG dùng được class Tailwind —
 * thuộc tính SVG (`stroke`, `fill`), `<input type="color">`, style inline —
 * cũng phải import từ đây thay vì gõ lại mã hex.
 *
 * Đổi màu thương hiệu: sửa DUY NHẤT ở file này (và bộ biến CSS tương ứng trong
 * src/styles/index.css cho các token thích ứng dark mode).
 */
export const palette = {
  // Cam thương hiệu của Figma — CTA, link, nav, banner. `light` = hồng đào panel/tile icon.
  primary: {
    DEFAULT: '#F47B20',
    dark: '#E2603A', // hover/pressed
    light: '#FFF0DC', // Kem đào — nền tile icon, panel phải, track tiến độ
    mid: '#F4C4B5', // Hồng đào đậm — viền tile, điểm sáng gradient
  },
  // Vàng — badge "sắp tới" (Figma: nền #FEF3C7, chữ #B45309)
  secondary: {
    DEFAULT: '#B45309',
    light: '#FEF3C7',
    dark: '#92400E',
  },
  // Xanh lá — trạng thái thành công/sức khoẻ (Figma không có; giữ sắc trung tính dễ đọc)
  sage: {
    DEFAULT: '#2F6B44',
    light: '#DCEEDF',
    dark: '#1F4E30',
  },
  success: {
    DEFAULT: '#027A48',
    light: '#D1FADF',
  },
  danger: {
    DEFAULT: '#BA1A1A', // Figma: chữ badge "gấp"
    light: '#FFDAD6', // Figma: nền badge "gấp"
  },
  warning: {
    DEFAULT: '#B45309',
    light: '#FEF3C7',
  },
  info: {
    DEFAULT: '#0ea5e9',
    light: '#f0f9ff',
    mid: '#22d3ee',
    dark: '#0284c7',
  },
  // Lớp phủ tối (nền mờ hộp thoại, nhãn đè lên ảnh) — CỐ Ý không đổi theo giao diện tối: lớp phủ luôn tối
  // để chữ trắng phía trên đọc được ở cả 2 chế độ (bg-ink/… sẽ hoá màu sáng khi bật tối).
  scrim: '#1F1712',
  surface: '#FFFFFF', // Thẻ/card trắng
  bg: '#F8F5F1', // Nền trang
  border: '#E8DDD6', // Viền/đường kẻ
  // Chữ trên nền primary đặc (nút chính). Bản tối dùng palette.dark.onPrimary — chữ trắng trên
  // #F5902E chỉ đạt 2,42:1, trượt chuẩn tương phản.
  onPrimary: '#FFFFFF',
  muted: '#4C4C4C', // Chữ phụ
  ink: {
    DEFAULT: '#1F1712', // Chữ chính
    soft: '#85705E',
    faint: '#4C4C4C',
  },
  // Thang trung tính "hồng đào" — thay slate/gray. 100 = hồng đào Figma, 200 = viền Figma.
  warm: {
    50: '#FCEFEA',
    100: '#F9DED6',
    200: '#EBD8CB',
    300: '#F4C4B5',
    400: '#D9A08E',
    500: '#A9705C',
    900: '#343434',
    950: '#000000',
  },
  // Bản đồ dòng họ (BAN_DO_DONG_HO.md §8) — CSS var `--map-*` ở src/styles/index.css; giá trị tối ở palette.dark.map.
  map: { grass: '#CFE0A6', grass2: '#BFD48F', paddy: '#A9C96E', paddyRow: '#93B85A', bund: '#E3EBC2', water: '#9CCAD8', waterLight: '#BFE0E8', lotus: '#6E9F4E', roadEdge: '#C9AE84', road: '#E9D7B4', pebble: '#B89A6C', treeDark: '#5E8C3A', treeMid: '#79A64A', treeLight: '#A3C76A', trunk: '#7A5536', bamboo: '#6C9A3C', wall: '#FFF3DF', wallShade: '#EBD9BC', wood: '#8A5A36', woodDark: '#6B4226', tile: '#C9563A', tileDark: '#9E3C26', tileLight: '#E0775A', yard: '#E6C9A2', window: '#FFE6A6', sign: '#FFFDF8', signLine: '#E3D2BE', signText: '#2A1D14', signSubtext: '#7A6656', route: '#F47B20', shadow: '#3C2814', dead: '#A8988A', plaque: '#8E2A1E', gold: '#F7D27A', lotusFlower: '#F2A3B8', onRoute: '#FFFFFF' },
  // Cây gia phả (docs/design/cay-gia-pha.md mục 2) — giá trị tối ở palette.dark.tree.
  tree: {
    male: '#3e6b8f',
    female: '#b05c7a',
    unknown: '#9a8778',
    deceased: '#f4efe9',
    edge: '#d3c0b1',
  },
  tint: {
    blue: '#eff6ff',
    green: '#f0fdf4',
    yellow: '#FEF3C7',
    red: '#FFDAD6',
    purple: '#faf5ff',
    cyan: '#ecfeff',
  },
  // Dark mode — chỉ cho con cháu/phụ huynh, trang Ông bà luôn ép sáng (ràng buộc vii). bg, surface,
  // border, ink, primary theo Phụ lục 2 hợp đồng; các token còn lại giữ giá trị cũ.
  dark: {
    bg: '#201A14',
    surface: '#2E2318',
    surfaceAlt: '#3A2A23',
    border: '#4E3B2A',
    ink: '#FDF6EE',
    inkSoft: '#E6D3C8',
    inkFaint: '#B79A8B',
    primary: '#F5902E',
    onPrimary: '#201A14',
    secondary: '#E0A03B',
    sage: '#5FAE79',
    tree: { male: '#7aa8c9', female: '#d992ab', unknown: '#b3a091', deceased: '#271e16', edge: '#5c4833' },
    map: { grass: '#2D3A25', grass2: '#34442A', paddy: '#3B5129', paddyRow: '#45602F', bund: '#4A5838', water: '#21414C', waterLight: '#2E5663', lotus: '#4E7A38', roadEdge: '#5A4934', road: '#6E5B42', pebble: '#857055', treeDark: '#263C1C', treeMid: '#314D24', treeLight: '#43662F', trunk: '#4A3424', bamboo: '#3E5F26', wall: '#4A3E33', wallShade: '#3B3129', wood: '#5E3E27', woodDark: '#45291A', tile: '#8E3D2A', tileDark: '#6A2A1C', tileLight: '#A95440', yard: '#57483A', window: '#FFC46B', sign: '#2E2620', signLine: '#4A3D31', signText: '#F6ECE2', signSubtext: '#BCA898', route: '#F58A3A', shadow: '#000000', dead: '#857567', plaque: '#6A2A1C', gold: '#E8BC5A', lotusFlower: '#C97A90', onRoute: '#201A14' },
    // Bước 10 — nền nhạt / chữ đậm cho trạng thái (khớp khối .dark trong src/styles/index.css).
    primaryLight: '#3C2418',
    primaryDark: '#F5A65B',
    secondaryLight: '#3A2C12',
    secondaryDark: '#F2C46B',
    sageLight: '#1E3527',
    sageDark: '#93D6A9',
    danger: '#FF8A7A',
    dangerLight: '#44201B',
    info: '#5DB7E8',
    infoLight: '#17303D',
  },
} as const
