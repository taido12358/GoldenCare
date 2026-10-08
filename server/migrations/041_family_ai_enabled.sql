-- Golden Memories — quản trị gia đình bật/tắt tính năng AI cho cả nhà (đồng ý xử lý bởi bên thứ ba).
-- Mặc định 0 (tắt): phải được admin gia đình bật tường minh. Xem docs/project/ai-integration-plan.md mục 1.5.
-- Idempotent: kiểm tra INFORMATION_SCHEMA trước khi ADD COLUMN (MySQL không có ADD COLUMN IF NOT EXISTS).

USE golden_memories;

DROP PROCEDURE IF EXISTS gm_add_family_ai_enabled;

CREATE PROCEDURE gm_add_family_ai_enabled()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'families' AND COLUMN_NAME = 'ai_enabled'
  ) THEN
    ALTER TABLE families ADD COLUMN ai_enabled TINYINT(1) NOT NULL DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'families' AND COLUMN_NAME = 'ai_enabled_at'
  ) THEN
    ALTER TABLE families ADD COLUMN ai_enabled_at DATETIME DEFAULT NULL;
  END IF;
END;

CALL gm_add_family_ai_enabled();

DROP PROCEDURE IF EXISTS gm_add_family_ai_enabled;
