-- Migration 054: thêm CHECK constraint ngăn self-union trong person_unions
-- person_unions đã enforce person_a_id < person_b_id ở service layer nhưng không block
-- person_a_id = person_b_id — MySQL 8.0 hỗ trợ CHECK constraint và enforce tại DB layer.

ALTER TABLE person_unions
  ADD CONSTRAINT chk_person_union_no_self
    CHECK (person_a_id <> person_b_id);
