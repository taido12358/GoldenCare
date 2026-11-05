-- Golden Memories — Yêu cầu hợp tác (partner/partnership requests)
-- Form công khai trên landing page; admin xem và cập nhật trạng thái.
-- Idempotent: kiểm tra INFORMATION_SCHEMA trước mọi thay đổi.

USE golden_memories;

DROP PROCEDURE IF EXISTS gm_add_partner_requests;

CREATE PROCEDURE gm_add_partner_requests()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'partner_requests'
  ) THEN
    CREATE TABLE partner_requests (
      id         VARCHAR(36)                              PRIMARY KEY,
      full_name  VARCHAR(200)                             NOT NULL,
      email      VARCHAR(254)                             NOT NULL,
      phone      VARCHAR(30)                              NOT NULL,
      org_name   VARCHAR(300)                             NOT NULL,
      message    TEXT                                     NOT NULL,
      status     ENUM('new','contacted','closed')  NOT NULL DEFAULT 'new',
      note       VARCHAR(1000)                            NULL,
      created_at TIMESTAMP                                NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP                                NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_partner_requests_created (created_at),
      INDEX idx_partner_requests_status  (status)
    );
  END IF;
END;

CALL gm_add_partner_requests();
DROP PROCEDURE IF EXISTS gm_add_partner_requests;
