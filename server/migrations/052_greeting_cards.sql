-- Golden Memories — Thiệp lời chúc công khai (sharing via QR)
-- Tách hoàn toàn khỏi greetings nội bộ gia đình: không cần family_id, sender có thể NULL (khách).
-- recipient_name là tên người nhận do người gửi điền — không cần tài khoản user.
-- Idempotent: kiểm tra INFORMATION_SCHEMA trước mọi thay đổi.

USE golden_memories;

DROP PROCEDURE IF EXISTS gm_add_greeting_cards;

CREATE PROCEDURE gm_add_greeting_cards()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'greeting_cards'
  ) THEN
    CREATE TABLE greeting_cards (
      id             VARCHAR(36)  PRIMARY KEY,
      sender_id      VARCHAR(36)  NULL,                           -- NULL = khách chưa đăng nhập
      sender_name    VARCHAR(200) NOT NULL DEFAULT 'Ẩn danh',
      recipient_name VARCHAR(200) NOT NULL,
      message        TEXT         NOT NULL,
      template       VARCHAR(50)  NOT NULL DEFAULT 'lotus',
      occasion       VARCHAR(100) NOT NULL DEFAULT '20-10',
      view_count     INT          NOT NULL DEFAULT 0,
      created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_greeting_cards_sender
        FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_greeting_cards_sender (sender_id),
      INDEX idx_greeting_cards_created (created_at)
    );
  END IF;
END;

CALL gm_add_greeting_cards();
DROP PROCEDURE IF EXISTS gm_add_greeting_cards;
