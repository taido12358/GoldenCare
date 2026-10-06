-- Golden Memories — nguồn gốc & trạng thái của văn bản "Kể chuyện" (AI nhận dạng giọng nói, docs/project/ai-integration-plan.md mục 2).
--   transcript_source : none | browser (trình duyệt nhận dạng) | ai (OpenRouter) | manual (người dùng sửa tay)
--   transcript_status : none | pending | done | failed  (chỉ có ý nghĩa với nhận dạng bằng AI)
-- Quy tắc ghi đè: chữ 'manual' KHÔNG BAO GIỜ bị AI ghi đè.
-- Idempotent: kiểm tra INFORMATION_SCHEMA trước khi ADD COLUMN; phần backfill chỉ chạm hàng còn 'none'.

USE golden_memories;

DROP PROCEDURE IF EXISTS gm_add_audio_transcript_meta;

CREATE PROCEDURE gm_add_audio_transcript_meta()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'memory_audio' AND COLUMN_NAME = 'transcript_source'
  ) THEN
    ALTER TABLE memory_audio ADD COLUMN transcript_source ENUM('none','browser','ai','manual') NOT NULL DEFAULT 'none';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'memory_audio' AND COLUMN_NAME = 'transcript_status'
  ) THEN
    ALTER TABLE memory_audio ADD COLUMN transcript_status ENUM('none','pending','done','failed') NOT NULL DEFAULT 'none';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'memory_audio' AND COLUMN_NAME = 'transcript_model'
  ) THEN
    ALTER TABLE memory_audio ADD COLUMN transcript_model VARCHAR(80) DEFAULT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'memory_audio' AND COLUMN_NAME = 'transcript_error'
  ) THEN
    ALTER TABLE memory_audio ADD COLUMN transcript_error VARCHAR(200) DEFAULT NULL;
  END IF;
END;

CALL gm_add_audio_transcript_meta();

DROP PROCEDURE IF EXISTS gm_add_audio_transcript_meta;

-- Văn bản đã có từ trước đều do trình duyệt nhận dạng hoặc người dùng sửa tay → coi là 'browser' (không thể phân biệt);
-- AI không tự ghi đè chúng vì chỉ điền khi trống (hoặc khi người dùng chủ động yêu cầu và không phải 'manual').
UPDATE memory_audio SET transcript_source = 'browser'
 WHERE transcript_source = 'none' AND transcript IS NOT NULL AND transcript <> '';
