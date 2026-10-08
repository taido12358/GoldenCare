USE golden_memories;

-- Mẫu lời chúc
INSERT IGNORE INTO greeting_templates (occasion, style, content) VALUES
-- Sinh nhật
('Sinh nhật', 'warm',   'Chúc mừng sinh nhật! Cả nhà luôn mong ông/bà mạnh khoẻ, hạnh phúc và bình an mỗi ngày. Chúng con yêu ông/bà rất nhiều!'),
('Sinh nhật', 'funny',  'Hehe, một tuổi nữa thêm khôn, thêm khoẻ và thêm được cưng chiều nhé! Chúc mừng sinh nhật ông/bà!'),
('Sinh nhật', 'formal', 'Kính chúc ông/bà nhân ngày sinh nhật thêm một tuổi mới an khang, thịnh vượng, phúc lộc dồi dào.'),
-- Tết Nguyên Đán
('Tết Nguyên Đán', 'warm',   'Chúc mừng năm mới! Kính chúc ông/bà năm mới vạn sự như ý, sức khoẻ dồi dào, gia đình sum vầy hạnh phúc!'),
('Tết Nguyên Đán', 'funny',  'Năm mới tới rồi! Chúc ông/bà tuổi mới tươi như hoa, khoẻ như trâu, vui như Tết nhé!'),
('Tết Nguyên Đán', 'formal', 'Kính chúc ông/bà tân xuân vô lượng phúc, vạn sự giai như ý, an khang thịnh vượng.'),
-- Trung Thu
('Trung Thu', 'warm',   'Chúc Tết Trung Thu vui vẻ! Con cháu nhớ mãi những đêm ngắm trăng bên ông/bà. Chúc ông/bà mạnh khoẻ!'),
('Trung Thu', 'funny',  'Trăng tròn rồi, bánh nướng bánh dẻo đây! Chúc ông/bà Tết Trung Thu thật vui và ngon miệng!'),
-- Vu Lan
('Vu Lan', 'warm',   'Nhân mùa Vu Lan báo hiếu, chúng con kính chúc ông/bà thân tâm an lạc, sức khoẻ dồi dào. Ơn dưỡng dục của ông/bà là vô lượng!'),
('Vu Lan', 'formal', 'Mùa Vu Lan về, con xin kính dâng lòng biết ơn sâu sắc tới ông/bà. Kính chúc ông/bà trường thọ, phúc lộc song toàn.'),
-- 8/3 & 20/10
('8/3',  'warm', 'Chúc mừng ngày Quốc tế Phụ nữ! Người phụ nữ tuyệt vời nhất trong cuộc đời con. Chúc bà luôn xinh đẹp, mạnh khoẻ và hạnh phúc!'),
('20/10','warm', 'Chúc mừng ngày Phụ nữ Việt Nam! Cảm ơn bà đã luôn là chỗ dựa vững chắc cho cả gia đình. Con yêu bà!'),
-- Sức khoẻ
('Phục hồi sức khoẻ', 'warm', 'Chúc ông/bà mau chóng bình phục! Cả nhà đang mong ông/bà khoẻ lại để cùng sum vầy ăn bữa cơm gia đình.');
