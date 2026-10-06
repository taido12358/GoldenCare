# Quy tắc xưng hô trong cây dòng họ

Cài đặt: [`server/src/services/familyTree/kinship.ts`](../../server/src/services/familyTree/kinship.ts) (module thuần, không DB).
Kiểm thử: [`server/tests/kinship.test.ts`](../../server/tests/kinship.test.ts) chạy toàn bộ ma trận ~140 cặp trong [`server/tests/fixtures/familyTree.ts`](../../server/tests/fixtures/familyTree.ts).
API: `GET /v1/family-groups/:gid/persons/:pid/relation-to/:otherId?order=rank|age` → `a_calls_b` ("A gọi B là …") và `b_calls_a`.

> **Trạng thái: bản nháp cần 1–2 người lớn tuổi trong họ rà soát** (acceptance TASK-036/041). Mọi chỗ "quy ước" bên dưới là lựa chọn có chủ đích; khi sửa đáp án phải ghi lý do ở đây và trong fixture.

## Quy ước đã chọn (miền Bắc phổ biến)

| Quan hệ (A gọi B) | Cách gọi | Ghi chú |
|---|---|---|
| Cha/mẹ | bố / mẹ (`nuôi` nếu qua quan hệ con nuôi) | Mẹ kế / bố dượng: vợ/chồng của cha/mẹ nhưng không phải cha/mẹ ruột |
| Ông bà | ông/bà **nội** (qua cha), **ngoại** (qua mẹ) | Nội/ngoại theo giới của cha/mẹ nối với **người nhỏ tuổi hơn** trong đường nối |
| Cụ, kỵ | cụ ông/cụ bà (3 đời), kỵ (4 đời), sau đó "tổ tiên đời thứ n" | Bên ngoại thêm "ngoại" |
| Con/cháu/chắt/chút/chít | con trai/gái → cháu → chắt → chút → chít, thêm nội/ngoại theo giới của **cha/mẹ của người được gọi** | Cháu nội = con của con trai; cháu ngoại = con của con gái |
| Anh chị em ruột | anh trai/chị gái (lớn hơn), em trai/em gái (nhỏ hơn) — **theo tuổi thật** | Cùng cha/mẹ khác: thêm "cùng cha khác mẹ"/"cùng mẹ khác cha" |
| Anh/chị/em của **bố** | lớn hơn bố → **bác** (cả nam và nữ); nhỏ hơn: em trai = **chú**, em gái = **cô** | Thứ tự so với bố |
| Anh/chị/em của **mẹ** | anh/em trai = **cậu**, chị/em gái = **dì** (mọi tuổi) | Quy ước đơn giản; một số gia đình Bắc gọi anh/chị của mẹ là "bác" — có thể thêm tuỳ chọn |
| Vợ/chồng của bác/chú/cậu/cô/dì | bác gái (bác trai), thím, mợ, dượng | |
| Anh/chị/em của ông bà | ông bác/ông chú, bà bác/bà cô | Vợ/chồng: bà thím, ông dượng… |
| Anh/chị/em **họ** | anh/chị họ, em họ | Mặc định theo **thứ bậc nhánh** (con của anh/chị lớn là anh/chị, dù nhỏ tuổi hơn); `order=age` đổi sang tuổi thật |
| Con của anh chị em (họ) | cháu | |
| Qua hôn nhân | con dâu/con rể, bố/mẹ vợ/chồng, anh/chị/em vợ/chồng, chị dâu/anh rể/em dâu/em rể | Họ hàng của vợ/chồng: gọi như vợ/chồng mình gọi |
| Vợ/chồng | vợ / chồng (thêm "cũ" nếu đã ly hôn) | |

## Không đoán

Thiếu giới tính hoặc ngày sinh cần thiết (để biết ai lớn hơn, bên nội hay ngoại…) → `status: "insufficient"`, `term: null`, `missing: ["gender:<id>", "birth:<id>"]` kèm giải thích tiếng Việt. Hai người sinh cùng năm (hoặc chỉ biết năm và trùng) cũng bị coi là chưa phân biệt được.

## Chưa hỗ trợ / hạn chế

- Quan hệ chỉ qua cạnh "con riêng" (kind=`step`) ngoài mẹ kế/bố dượng trực tiếp.
- Quan hệ thông gia nhiều tầng (anh em cọc chèo/đồng hao, bố mẹ thông gia…) → `unrelated` với lời giải thích.
- Cách gọi vùng miền khác (Nam: ông/bà cố, "cậu/dì" khác…) — cần tuỳ chọn vùng nếu có nhu cầu.
- Người xem tự gọi ("tôi gọi ông ấy là…") dùng khi người dùng đã liên kết nút cây (TASK-042).
