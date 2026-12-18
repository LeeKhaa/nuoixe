// Bài nháp mẫu đạt chuẩn (dùng trong test). extra: chèn thêm câu để thử lỗi.
const para = 'Nếu bạn đi làm 30 km mỗi ngày, {{vision.ten}} tốn khoảng {{vision.xang30}} tiền xăng mỗi tháng, còn {{lead-125.ten}} tốn khoảng {{lead-125.xang30}}. Đây là số tham khảo theo mức ăn xăng hãng công bố và giá xăng {{xang.gia}} mỗi lít, giá thực tế quanh bạn có thể khác một chút tùy thời điểm và cách đi.';
const body = (extra = '') => `## Giá mua

Vision hay Lead: nói ngắn gọn, Vision rẻ hơn khi mua và tốn ít xăng hơn, Lead rộng cốp hơn.

![Honda Vision màu trắng trong cửa hàng xe](anh-2)

{{vision.ten}} có giá đề xuất từ {{vision.gia}}, {{lead-125.ten}} từ {{lead-125.gia}}. ${para}

${Array(4).fill(para).join('\n\n')}

## Tiền xăng mỗi tháng

![Xe máy xếp hàng đổ xăng ở cây xăng Petrolimex](anh-4)

${Array(4).fill(para).join('\n\n')} Tính với xe của bạn ở [công cụ chi phí](/chi-phi-nuoi-xe?xe=vision).

## Trả góp

${Array(2).fill(para).join('\n\n')}

![Honda Lead màu đỏ dựng bên lề đường](anh-3)

Trả trước 30%, 12 tháng, lãi giảm dần 1,5%/tháng: {{vision.gop12}} mỗi tháng. Xem [trang Lead](/xe/lead-125) và [cách chọn xe máy](/chon-xe-may).${extra}

${Array(4).fill(para).join('\n\n')}
`;
export const draft = ({ title = 'Vision hay Lead: xe nào hợp đi làm trong phố?', extra = '' } = {}) => `---
date: 2026-12-06
draft: true
keyword: "vision hay lead"
title: "${title}"
description: "So sánh Vision hay Lead theo giá đề xuất, tiền xăng mỗi tháng và tiền trả góp. Số tính tự động bằng công cụ MotoMath, có bảng cho từng quãng đường."
category: chon-xe
tool: /chi-phi-nuoi-xe
cars: [vision, lead-125]
anh:
  - commons: "File:Honda Vision 2021 red.jpg"
    alt: "Honda Vision màu đỏ đỗ bên lề đường phố"
  - commons: "File:Honda Vision white.jpg"
    alt: "Honda Vision màu trắng trong cửa hàng xe"
  - commons: "File:Honda Lead red.jpg"
    alt: "Honda Lead màu đỏ dựng bên lề đường"
  - pexels: "19059918"
    alt: "Xe máy xếp hàng đổ xăng ở cây xăng Petrolimex"
summary: "Vision hay Lead chênh nhau vài bước giá, nhưng chọn sai xe là mỗi tháng đều trả thêm tiền xăng, tiền góp mà không hay. Bảng dưới tính sẵn theo quãng đường đi làm thật, đọc hết rồi hãy xuống tiền."
faq:
  - q: "Vision hay Lead tốn xăng hơn?"
    a: "Lead tốn hơn: khoảng {{lead-125.xang30}} so với {{vision.xang30}} mỗi tháng khi đi 30 km/ngày."
  - q: "Trả góp Vision mỗi tháng bao nhiêu?"
    a: "Khoảng {{vision.gop12}} với trả trước 30%, 12 tháng, lãi giảm dần 1,5%/tháng."
---
${body(extra)}`;

