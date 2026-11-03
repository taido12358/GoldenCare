import { Icon } from '../../components/Icon'
import { LegalShell, LegalSection, LegalNote } from '../../components/public/LegalShell'
import { APP_NAME } from '../../config/constants'

type Section = {
  id: string
  title: string
  intro: string
  items?: string[]
  allowed?: string[]
  forbidden?: string[]
  warning?: string | null
}

const SECTIONS: Section[] = [
  {
    id: 'conditions',
    title: '1. Điều kiện sử dụng',
    intro: `Để sử dụng Golden Memories, bạn cần đọc và đồng ý với toàn bộ nội dung của bản Điều khoản sử dụng này. Đây là thỏa thuận pháp lý ràng buộc giữa bạn ("Người dùng") và nhóm phát triển Golden Memories ("Chúng tôi"). Nếu bạn không đồng ý với bất kỳ điều khoản nào, vui lòng không sử dụng dịch vụ.`,
    items: [
      'Bạn phải từ 13 tuổi trở lên để sử dụng Golden Memories. Nếu bạn dưới 18 tuổi, hãy đảm bảo được sự cho phép của phụ huynh hoặc người giám hộ.',
      'Việc tiếp tục sử dụng ứng dụng sau khi các điều khoản được cập nhật đồng nghĩa với việc bạn chấp nhận những thay đổi đó.',
      `${APP_NAME} được cung cấp miễn phí dưới dạng dự án phi lợi nhuận, mục đích hoàn toàn là học thuật và nghiên cứu.`,
    ],
    warning: 'Lưu ý quan trọng: Các điều khoản này có thể được cập nhật định kỳ. Chúng tôi sẽ thông báo cho bạn qua email hoặc thông báo trong ứng dụng trước ít nhất 7 ngày khi có thay đổi quan trọng.',
  },
  {
    id: 'account',
    title: '2. Tài khoản và đăng ký',
    intro: `Để truy cập đầy đủ các tính năng của Golden Memories, bạn cần tạo một tài khoản cá nhân. Bạn hoàn toàn chịu trách nhiệm về tính chính xác của thông tin đăng ký và bảo mật tài khoản của mình.`,
    items: [
      'Khi đăng ký, bạn cam kết cung cấp thông tin chính xác, trung thực và đầy đủ. Việc sử dụng thông tin giả mạo hoặc của người khác là vi phạm điều khoản này.',
      'Bạn có trách nhiệm bảo vệ mật khẩu và thông tin đăng nhập của mình. Chúng tôi không chịu trách nhiệm về bất kỳ tổn thất nào phát sinh do bạn không bảo vệ thông tin tài khoản.',
      'Mỗi người dùng chỉ được phép đăng ký một tài khoản duy nhất. Việc tạo nhiều tài khoản để lách qua các giới hạn dịch vụ là không được phép.',
      'Bạn có quyền xóa tài khoản bất cứ lúc nào bằng cách liên hệ với chúng tôi. Sau khi xóa, toàn bộ dữ liệu của bạn sẽ bị xóa vĩnh viễn khỏi hệ thống trong vòng 30 ngày.',
    ],
    warning: null,
  },
  {
    id: 'rules',
    title: '3. Quy tắc sử dụng',
    intro: `Golden Memories được xây dựng như một không gian ấm áp và an toàn để gia đình lưu giữ những kỷ niệm quý giá. Để duy trì môi trường đó, tất cả người dùng đều phải tuân thủ các quy tắc sau.`,
    allowed: [
      'Tải lên, lưu trữ và chia sẻ ảnh, video và câu chuyện gia đình trong vòng kết nối riêng tư của bạn.',
      'Tạo các album kỷ niệm, ghi lại sự kiện gia đình và chia sẻ với các thành viên được mời.',
      'Thêm bình luận, phản ứng cảm xúc và gắn thẻ thành viên gia đình trong ảnh và bài đăng.',
    ],
    forbidden: [
      'Đăng tải nội dung có tính chất bạo lực, khiêu dâm, phân biệt chủng tộc, quấy rối hoặc vi phạm quyền riêng tư của người khác.',
      'Đăng tải nội dung xâm phạm bản quyền, nhãn hiệu hoặc quyền sở hữu trí tuệ của bên thứ ba.',
      'Sử dụng dịch vụ để spam, phát tán phần mềm độc hại hoặc thực hiện các hoạt động lừa đảo.',
      'Cố ý truy cập trái phép vào hệ thống, máy chủ hoặc dữ liệu của người dùng khác.',
      'Sử dụng ứng dụng cho mục đích thương mại, quảng cáo hoặc bất kỳ hoạt động có thu lợi nhuận nào mà chưa có sự cho phép bằng văn bản của chúng tôi.',
    ],
  },
  {
    id: 'content',
    title: '4. Nội dung người dùng',
    intro: 'Chúng tôi tôn trọng quyền sở hữu nội dung của bạn. Những hình ảnh, video, câu chuyện và ký ức gia đình mà bạn tải lên Golden Memories vẫn hoàn toàn thuộc về bạn.',
    items: [
      'Quyền sở hữu: Bạn giữ toàn quyền sở hữu đối với tất cả nội dung mà bạn tạo ra hoặc tải lên. Golden Memories không có bất kỳ quyền nào đối với nội dung cá nhân và gia đình của bạn.',
      'Giấy phép sử dụng hạn chế: Bằng việc tải nội dung lên, bạn cấp cho chúng tôi quyền lưu trữ và hiển thị nội dung đó trong phạm vi dịch vụ một cách bảo mật, chỉ phục vụ cho mục đích cung cấp dịch vụ cho bạn.',
      'Xuất dữ liệu: Bạn có quyền xuất toàn bộ nội dung của mình bất kỳ lúc nào. Chúng tôi cam kết cung cấp công cụ xuất dữ liệu dưới định dạng phổ biến.',
      'Xóa nội dung: Khi bạn xóa nội dung, chúng tôi sẽ xóa vĩnh viễn khỏi máy chủ trong vòng 30 ngày, trừ khi pháp luật yêu cầu lưu trữ lâu hơn.',
    ],
    warning: null,
  },
  {
    id: 'health',
    title: '5. Tính năng sức khỏe',
    intro: 'Các tính năng nhắc thuốc, theo dõi bước chân, cân nặng và chỉ số sức khỏe chỉ mang tính hỗ trợ ghi nhớ.',
    items: [
      `${APP_NAME} KHÔNG thay thế tư vấn, chẩn đoán hay điều trị của bác sĩ hoặc chuyên gia y tế.`,
      `${APP_NAME} không chịu trách nhiệm về quyết định y tế dựa trên thông tin trong ứng dụng.`,
      'Trong trường hợp khẩn cấp y tế, hãy liên hệ ngay với cơ sở y tế gần nhất.',
    ],
    warning: null,
  },
  {
    id: 'plans',
    title: '6. Gói dịch vụ',
    intro: 'Hiện tại dịch vụ được cung cấp miễn phí trong giới hạn dung lượng của gói. Các gói trả phí (nếu có) sẽ được công bố rõ giá và điều kiện trước khi bạn thanh toán.',
    items: [
      'Nguyên tắc bất biến: Ảnh đã lưu KHÔNG BAO GIỜ bị xóa khi thay đổi gói dịch vụ. Hủy gói chỉ khóa tải lên ảnh mới — ảnh cũ luôn an toàn.',
      'Nâng gói có hiệu lực ngay lập tức. Hạ gói có hiệu lực từ chu kỳ thanh toán tiếp theo.',
      'Hoàn tiền: Trong vòng 7 ngày đầu nếu chưa dùng dung lượng vượt gói miễn phí, chúng tôi sẽ hoàn tiền 100%.',
    ],
    warning: null,
  },
  {
    id: 'terminate',
    title: '7. Chấm dứt',
    intro: 'Bạn có thể xóa tài khoản bất kỳ lúc nào trong Cài đặt. Chúng tôi có quyền tạm khóa hoặc chấm dứt tài khoản nếu phát hiện vi phạm các điều khoản sử dụng, đặc biệt là khi có hành vi gian lận hoặc gây hại cho cộng đồng.',
    items: [],
    warning: null,
  },
  {
    id: 'liability',
    title: '8. Giới hạn trách nhiệm',
    intro: 'Dịch vụ được cung cấp "như hiện có". Chúng tôi cố gắng bảo đảm hoạt động ổn định và sao lưu dữ liệu nhưng không cam kết dịch vụ không gián đoạn hay không có lỗi.',
    items: [
      'Chúng tôi không chịu trách nhiệm về gián đoạn dịch vụ do yếu tố ngoài tầm kiểm soát (thiên tai, lỗi hạ tầng, tấn công mạng).',
      'Trách nhiệm tối đa của chúng tôi không vượt quá số tiền bạn đã trả cho dịch vụ trong 3 tháng gần nhất.',
    ],
    warning: null,
  },
]

export default function PublicTermsPage() {
  return (
    <LegalShell
      title="Điều khoản sử dụng"
      updated="29/09/2026"
      intro={`${APP_NAME} là ứng dụng lưu giữ kỷ niệm gia đình, giúp các thành viên gia đình kết nối và đồng hành mỗi ngày — dù sống gần hay xa. Bằng việc sử dụng ứng dụng này, bạn đồng ý với những điều khoản được nêu dưới đây. Vui lòng đọc kỹ trước khi sử dụng dịch vụ của chúng tôi.`}
      toc={SECTIONS.map(s => ({ id: s.id, title: s.title.replace(/^\d+\. /, '') }))}
    >
      {SECTIONS.map((s, idx) => (
        <LegalSection key={s.id} id={s.id} index={idx + 1} title={s.title.replace(/^\d+\. /, '')}>
          {s.intro && <p>{s.intro}</p>}
          {s.items && s.items.length > 0 && (
            <ol className="list-decimal pl-5 space-y-2 marker:font-bold marker:text-primary-dark">
              {s.items.map((item, j) => <li key={j} className="animate-slide-right" style={{ animationDelay: `${j * 30}ms`, opacity: 0 }}>{item}</li>)}
            </ol>
          )}
          {s.allowed && (
            <div>
              <p className="font-bold text-ink mb-2">Bạn được phép sử dụng {APP_NAME} để:</p>
              <ul className="space-y-2">
                {s.allowed.map((item, j) => (
                  <li key={j} className="flex items-start gap-2.5 animate-slide-right" style={{ animationDelay: `${j * 40}ms`, opacity: 0 }}>
                    <Icon name="check" size={18} className="text-sage flex-shrink-0 mt-0.5" /> {item}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {s.forbidden && (
            <div className="rounded-2xl bg-danger-light px-4 py-4 space-y-3">
              <p className="flex items-start gap-2 font-bold text-danger">
                <Icon name="warning" size={20} className="flex-shrink-0 mt-0.5" />
                Nghiêm cấm tuyệt đối: Đăng tải nội dung có tính chất bạo lực, khiêu dâm hoặc vi phạm quyền riêng tư. Hành vi vi phạm sẽ dẫn đến khóa tài khoản ngay lập tức.
              </p>
              <p className="font-bold text-ink">Các hành vi bị cấm bao gồm:</p>
              <ul className="space-y-2">
                {s.forbidden.map((item, j) => (
                  <li key={j} className="flex items-start gap-2.5 text-ink animate-slide-right" style={{ animationDelay: `${j * 40}ms`, opacity: 0 }}>
                    <Icon name="x" size={18} className="text-danger flex-shrink-0 mt-0.5" /> {item}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {s.warning && <LegalNote>{s.warning}</LegalNote>}
        </LegalSection>
      ))}
    </LegalShell>
  )
}
