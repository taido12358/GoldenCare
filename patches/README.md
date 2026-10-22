# patches/

npm patch files — fixes cho dependencies.

## Mục đích

Thư mục này chứa các patch files được tạo bởi `patch-package`.
Patches được apply tự động sau `npm install` qua postinstall script.

## Xem patches hiện tại

```bash
ls patches/
```

## Tạo patch mới

```bash
# Sửa file trong node_modules/ten-package/...
npx patch-package ten-package
# Commit file patch vào repo
git add patches/ten-package+x.y.z.patch
git commit -m "fix: patch ten-package for [lý do]"
```

## Lưu ý

- Patches chỉ là workaround tạm thời — luôn tạo issue lên upstream
- Comment rõ trong patch file lý do patch và issue link
- Review lại khi upgrade dependency
