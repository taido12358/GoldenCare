> ⚠️ **LỖI THỜI MỘT PHẦN (2026-09-21):** tài liệu này viết cho **mini PC/LAN + Cloudflare Tunnel + domain `taido.fun`**. Hạ tầng hiện tại là **VPS Nhân Hòa + `goldenmemories.vn`** — xem [ADR-0006](../../docs/decisions/ADR-0006-deploy-vps-nhanhoa.md) và [infrastructure.md](../../docs/architecture/infrastructure.md). VPS **vẫn dùng Cloudflare Tunnel**, nên phần Docker/PM2/`.env` và các bước Cloudflare vẫn áp dụng — chỉ cần đổi domain `taido.fun` → `goldenmemories.vn` (web: `goldenmemories.vn`, API: `api.goldenmemories.vn`) và bỏ các bước về LAN/IP nội bộ/máy Ubuntu tại nhà.

# Khắc phục PM2 không tự khởi động sau khi MiniPC khởi động lại

## Người dùng

Tôi dùng PM2 để chạy web nhưng vấn đề khi minipc của tôi tắt và mở lại thì PM2 cũng tự tắt các tiến trình - cách khắc phục.

---

## ChatGPT

Mặc định, PM2 không tự khởi động lại các tiến trình sau khi máy tính reboot, trừ khi bạn cấu hình startup script cho hệ điều hành.

### Bước 1: Kiểm tra các tiến trình PM2 hiện tại

```bash
pm2 list
```

Ví dụ:

```bash
┌────┬─────────────┬──────┐
│ id │ name        │ mode │
├────┼─────────────┼──────┤
│ 0  │ backend     │ fork │
│ 1  │ frontend    │ fork │
└────┴─────────────┴──────┘
```

### Bước 2: Lưu danh sách tiến trình PM2

```bash
pm2 save
```

Lệnh này sẽ tạo file:

```bash
~/.pm2/dump.pm2
```

### Bước 3: Tạo service tự khởi động cùng hệ điều hành

Trên Ubuntu/Debian:

```bash
pm2 startup
```

PM2 sẽ trả về một lệnh tương tự:

```bash
sudo env PATH=$PATH:/home/taido/.nvm/versions/node/v22.0.0/bin \
/home/taido/.nvm/versions/node/v22.0.0/lib/node_modules/pm2/bin/pm2 \
startup systemd -u taido --hp /home/taido
```

Copy nguyên lệnh đó và chạy lại.

### Bước 4: Lưu lại lần nữa

```bash
pm2 save
```

### Bước 5: Kiểm tra

```bash
sudo reboot
pm2 list
```

Nếu thấy các app tự chạy lại thì đã thành công.

Nếu dùng NVM:

```bash
which node
which pm2
pm2 unstartup
pm2 startup
```

Sau đó chạy lại chính xác lệnh mà PM2 sinh ra.

Kiểm tra service:

```bash
systemctl status pm2-$(whoami)
```

Nếu hiện:

```bash
Active: active (running)
```

thì PM2 đã được cấu hình tự khởi động.

---

## Người dùng

```bash
taido@taido:~/GoldenCare/supertonic$ pm2 start server.mjs --name gc-tts
[PM2] Starting /home/taido/GoldenCare/supertonic/server.mjs in fork_mode (1 instance)
[PM2] Done.
┌────┬────────────────────┬──────────┬──────┬───────────┬──────────┬──────────┐
│ id │ name               │ mode     │ ↺    │ status    │ cpu      │ memory   │
├────┼────────────────────┼──────────┼──────┼───────────┼──────────┼──────────┤
│ 0  │ gc-api             │ fork     │ 0    │ online    │ 0%       │ 86.0mb   │
│ 2  │ gc-tts             │ fork     │ 0    │ online    │ 17.1mb   │
│ 1  │ gc-web             │ fork     │ 0    │ online    │ 83.9mb   │
└────┴────────────────────┴──────────┴──────┴───────────┴──────────┴──────────┘

taido@taido:~/GoldenCare/supertonic$ pm2 save
[PM2] Saving current process list...
[PM2] Successfully saved in /home/taido/.pm2/dump.pm2

taido@taido:~/GoldenCare/supertonic$ ~/.pm2/dump.pm2
-bash: /home/taido/.pm2/dump.pm2: Permission denied

taido@taido:~/GoldenCare/supertonic$ pm2 startup
[PM2] Init System found: systemd
[PM2] To setup the Startup Script, copy/paste the following command:
sudo env PATH=$PATH:/home/taido/.nvm/versions/node/v24.18.0/bin \
/home/taido/.nvm/versions/node/v24.18.0/lib/node_modules/pm2/bin/pm2 \
startup systemd -u taido --hp /home/taido

taido@taido:~/GoldenCare/supertonic$ pm2 save
[PM2] Saving current process list...
[PM2] Successfully saved in /home/taido/.pm2/dump.pm2

taido@taido:~/GoldenCare/supertonic$ sudo reboot
```

Sau khi reboot:

```bash
taido@taido:~$ pm2 list
[PM2] Spawning PM2 daemon with pm2_home=/home/taido/.pm2
[PM2] PM2 Successfully daemonized
┌────┬────────────────────┬──────────┬──────┬───────────┬──────────┬──────────┐
│ id │ name               │ mode     │ ↺    │ status    │ cpu      │ memory   │
└────┴────────────────────┴──────────┴──────┴───────────┴──────────┴──────────┘
```

---

## ChatGPT

Bạn đã làm gần đúng rồi, nhưng còn thiếu bước quan trọng nhất.

Bạn chạy:

```bash
pm2 startup
```

PM2 trả về:

```bash
sudo env PATH=$PATH:/home/taido/.nvm/versions/node/v24.18.0/bin \
/home/taido/.nvm/versions/node/v24.18.0/lib/node_modules/pm2/bin/pm2 \
startup systemd -u taido --hp /home/taido
```

Bạn chưa chạy lệnh này, mà chỉ chạy lại `pm2 save`, nên sau khi reboot, systemd không biết phải khởi động PM2.

### Bước sửa

#### 1. Chạy đúng lệnh PM2 yêu cầu

```bash
sudo env PATH=$PATH:/home/taido/.nvm/versions/node/v24.18.0/bin \
/home/taido/.nvm/versions/node/v24.18.0/lib/node_modules/pm2/bin/pm2 \
startup systemd -u taido --hp /home/taido
```

Nếu thành công sẽ hiện:

```bash
[PM2] Writing init configuration in /etc/systemd/system/pm2-taido.service
[PM2] Making script booting at startup...
[PM2] [v] Command successfully executed.
```

#### 2. Kiểm tra service

```bash
systemctl status pm2-taido
```

Phải thấy:

```bash
Loaded: loaded
Active: active (running)
```

#### 3. Save lại danh sách process

```bash
pm2 save
```

#### 4. Kiểm tra file dump

Không chạy:

```bash
~/.pm2/dump.pm2
```

vì đây là file dữ liệu, không phải file thực thi.

Thay vào đó:

```bash
cat ~/.pm2/dump.pm2
```

hoặc:

```bash
ls -lah ~/.pm2/
```

#### 5. Test

```bash
sudo reboot
```

Sau khi máy lên:

```bash
pm2 resurrect
```

Nếu lệnh này khôi phục được các process thì file dump đã đúng.

Kiểm tra thêm:

```bash
systemctl status pm2-taido
journalctl -u pm2-taido -n 50
```

Vì bạn đang dùng NVM (`/home/taido/.nvm/...`), đây là nguyên nhân phổ biến nhất khiến PM2 không tự khởi động. Hãy chạy chính xác lệnh mà PM2 sinh ra, sau đó kiểm tra:

```bash
systemctl status pm2-taido
pm2 save
cat ~/.pm2/dump.pm2 | head -20
```
