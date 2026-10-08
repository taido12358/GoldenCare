@startuml
!include https://raw.githubusercontent.com/plantuml-stdlib/C4-PlantUML/master/C4_Context.puml

LAYOUT_WITH_LEGEND()

title System Context Diagram — Golden Memories

'──────────────────────────── NGƯỜI DÙNG ────────────────────────────
Person(grandchild, "Con Cháu", "Thành viên gia đình (18–45 tuổi).\nThiết lập nhóm gia đình, upload kỷ niệm,\nchi trả gói dịch vụ.")

Person(elder, "Ông Bà", "Người dùng cao tuổi (55+).\nXem kỷ niệm, nhận lời chúc,\ntheo dõi lịch nhắc hàng ngày.")

'──────────────────────────── HỆ THỐNG CHÍNH (hộp đen) ────────────────────────────
System(golden_memories, "Golden Memories", "Ứng dụng FamilyTech kết nối gia đình\nnhiều thế hệ — lưu kỷ niệm, lịch âm,\nlời chúc và theo dõi sức khỏe.")

'──────────────────────────── HỆ THỐNG NGOÀI (external entities) ────────────────────────────
System_Ext(sms_provider, "Nhà Cung Cấp SMS\n(ESMS.vn / Twilio)", "Gửi mã OTP để xác thực\nđăng ký và đăng nhập.")

System_Ext(momo, "Cổng Thanh Toán\n(MoMo)", "Xử lý thanh toán\ngói thuê bao hàng tháng.")

System_Ext(cloud_storage, "Dịch Vụ Lưu Trữ Đám Mây\n(Cloudflare R2)", "Lưu trữ và phân phối\nảnh kỷ niệm gia đình.")

System_Ext(push_service, "Dịch Vụ Push Notification\n(FCM / APNs)", "Gửi thông báo nhắc lịch âm,\nnhắc thuốc, lời chúc mới.")

System_Ext(health_platform, "Nền Tảng Sức Khỏe\n(Google Fit / HealthKit)", "Cung cấp dữ liệu bước chân\nvà hoạt động thể chất.")

System_Ext(app_store, "Kho Ứng Dụng\n(Google Play / App Store)", "Phân phối ứng dụng\ntới người dùng cuối.")

'──────────────────────────── LUỒNG DỮ LIỆU (business-level) ────────────────────────────
Rel(grandchild, golden_memories, "Tạo nhóm, upload ảnh kỷ niệm,\ngửi lời chúc, đặt lịch nhắc,\nmua gói dịch vụ")

Rel(elder, golden_memories, "Xem kỷ niệm & lời chúc,\nxem lịch nhắc, ghi nhận\nsức khỏe hàng ngày")

Rel(golden_memories, sms_provider, "Yêu cầu gửi mã OTP\nxác thực số điện thoại")

Rel(golden_memories, momo, "Khởi tạo giao dịch thanh toán\nvà nhận kết quả xác nhận")

Rel(golden_memories, cloud_storage, "Lưu và truy xuất\nảnh kỷ niệm gia đình")

Rel(golden_memories, push_service, "Gửi thông báo nhắc nhở\ntheo lịch tới thiết bị người dùng")

Rel(golden_memories, health_platform, "Đọc dữ liệu bước chân\nvà hoạt động thể chất")

Rel(app_store, grandchild, "Tải & cập nhật ứng dụng")
Rel(app_store, elder, "Tải & cập nhật ứng dụng")

@enduml
