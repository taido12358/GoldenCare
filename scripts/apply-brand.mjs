// apply-brand.mjs — đồng bộ 1 ảnh logo PNG ra mọi nơi cần trong dự án.
//
// NGUỒN DUY NHẤT: web/public/logo.png  (đây là logo web bạn tạo).
// Chạy: npm run apply-brand   (ở thư mục gốc GoldenCare)
//
// Việc nó làm:
//   1) Copy logo vào asset của app di động  → src/assets/brand/logo.png
//   2) Copy logo vào toàn bộ icon khởi chạy Android (mọi mật độ màn hình)
//        mipmap-*/ic_launcher.png + ic_launcher_round.png
//
// Sau khi chạy: web tự cập nhật khi reload; app cần BUILD lại (npm run android).
//
// Ghi chú icon Android: Android sẽ tự co giãn 1 ảnh cho mọi mật độ, nên không cần
// thư viện xử lý ảnh. Để icon nét nhất, dùng PNG vuông >= 512x512, nền phù hợp.

import {existsSync, copyFileSync, mkdirSync, statSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'web/public/logo.png');

if (!existsSync(source)) {
  console.error(`✗ Không tìm thấy logo nguồn: ${source}`);
  console.error('  Hãy đặt ảnh PNG của bạn tại web/public/logo.png rồi chạy lại.');
  process.exit(1);
}

const targets = [
  'src/assets/brand/logo.png',
  'android/app/src/main/res/mipmap-mdpi/ic_launcher.png',
  'android/app/src/main/res/mipmap-mdpi/ic_launcher_round.png',
  'android/app/src/main/res/mipmap-hdpi/ic_launcher.png',
  'android/app/src/main/res/mipmap-hdpi/ic_launcher_round.png',
  'android/app/src/main/res/mipmap-xhdpi/ic_launcher.png',
  'android/app/src/main/res/mipmap-xhdpi/ic_launcher_round.png',
  'android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png',
  'android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png',
  'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png',
  'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png',
];

const {size} = statSync(source);
console.log(`Nguồn: web/public/logo.png (${(size / 1024).toFixed(1)} KB)\n`);

let ok = 0;
for (const rel of targets) {
  const dest = resolve(root, rel);
  mkdirSync(dirname(dest), {recursive: true});
  copyFileSync(source, dest);
  console.log(`  ✓ ${rel}`);
  ok++;
}

console.log(`\n✓ Đã đồng bộ logo ra ${ok} vị trí.`);
console.log('  • Web: reload là thấy (favicon, thẻ chia sẻ, logo).');
console.log('  • App: chạy lại `npm run android` để icon & logo trong app cập nhật.');
