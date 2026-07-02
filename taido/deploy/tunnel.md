taido@taido:/$ cloudflared tunnel route dns ubuntu-server goldenmemory.taido.fun
2026-07-01T04:48:51Z INF Added CNAME goldenmemory.taido.fun which will route to this tunnel tunnelID=a8eb064b-d2c2-401b-9cf8-863006e5ee36

taido@taido:/$ cloudflared tunnel route dns ubuntu-server api.goldenmemory.taido.fun
2026-07-01T04:55:38Z INF Added CNAME api.goldenmemory.taido.fun which will route to this tunnel tunnelID=a8eb064b-d2c2-401b-9cf8-863006e5ee36


tunnel: a8eb064b-d2c2-401b-9cf8-863006e5ee36
credentials-file: /home/taido/.cloudflared/a8eb064b-d2c2-401b-9cf8-863006e5ee36.json

ingress:
  - hostname: mapstdo2.taido.fun
    service: http://localhost:80

  - hostname: goldenmemory.taido.fun
    service: http://localhost:8082

  - hostname: api.goldenmemory.taido.fun
    service: http://localhost:3000

  - service: http_status:404

---Tạo service tự khởi động cùng hệ điều hành
---Lưu danh sách tiến trình PM2
taido@taido:~/GoldenCare/supertonic$ pm2 save
[PM2] Saving current process list...
[PM2] Successfully saved in /home/taido/.pm2/dump.pm2
taido@taido:~/GoldenCare/supertonic$ ~/.pm2/dump.pm2
-bash: /home/taido/.pm2/dump.pm2: Permission denied
taido@taido:~/GoldenCare/supertonic$ pm2 startup
[PM2] Init System found: systemd
[PM2] To setup the Startup Script, copy/paste the following command:
sudo env PATH=$PATH:/home/taido/.nvm/versions/node/v24.18.0/bin /home/taido/.nvm/versions/node/v24.18.0/lib/node_modules/pm2/bin/pm2 startup systemd -u taido --hp /home/taido