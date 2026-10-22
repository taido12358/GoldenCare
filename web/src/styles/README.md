# web/src/styles

CSS files cho web app.

## Files

| File | Mô tả |
|------|-------|
| `index.css` | Global styles, Tailwind directives, custom CSS variables |

## Color tokens

Màu sắc được định nghĩa trong `../config/theme.ts` và map sang CSS variables trong `index.css`.

```css
:root {
  --color-primary: ...;    /* Cam đào — brand chính */
  --color-secondary: ...; /* Vàng đồng — accent */
}
```

**Không hardcode màu trong component** — luôn dùng class Tailwind hoặc CSS variable.

## Tailwind

Config tại `web/tailwind.config.js`. Theme extend với màu brand, font, spacing tùy chỉnh.
