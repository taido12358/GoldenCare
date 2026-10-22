# web/src/config

Configuration constants cho web app.

## Files

| File | Mô tả |
|------|-------|
| `theme.ts` | Color tokens, font sizes, spacing — nguồn sự thật duy nhất cho design system |
| `constants.ts` | App-wide constants (API URL, limits, defaults) |
| `headerPresets.ts` | Header image presets cho từng trang |

## Nguyên tắc

- `theme.ts` là nguồn sự thật duy nhất cho màu sắc — không duplicate sang file khác
- Constants không được hardcode rải rác trong code
- Xem [ADR-0005](../../docs/decisions/ADR-0005-unified-warm-brand-identity.md) về brand identity

## Sử dụng

```typescript
import { colors, fontSizes } from '@/config/theme';
import { MAX_UPLOAD_MB, API_BASE_URL } from '@/config/constants';
```
