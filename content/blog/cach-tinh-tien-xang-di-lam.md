---
title: "Cách tính tiền xăng xe máy đi làm mỗi tháng (có bảng)"
description: "Cách tính tiền xăng xe máy mỗi tháng từ quãng đường, mức ăn xăng và giá xăng, kèm bảng tiền xăng các xe phổ biến khi đi 15, 30, 50 km/ngày."
date: 2026-12-06T09:04
updated: 2026-12-11
reviewed: 2026-12-06
keyword: "cách tính tiền xăng xe máy"
category: chi-phi
tool: /chi-phi-nuoi-xe
cars: [air-blade-160, wave-alpha-110, vision]
summary: "Tiền xăng = km mỗi tháng × mức ăn xăng (L/100 km) ÷ 100 × giá xăng. Đi 25 km/ngày, 26 ngày, xe ăn 2 L/100 km, xăng {{xang.gia}}/lít thì hết khoảng {{xang25.tien}} mỗi tháng."
faq:
  - q: "1 lít xăng xe máy đi được bao nhiêu km?"
    a: "Lấy 100 chia cho mức ăn xăng. Ví dụ {{ab160.ten}} ăn {{ab160.l100}} L/100 km thì đi được khoảng {{ab160.kml}} km mỗi lít, theo số hãng công bố."
  - q: "Đi làm 30 km mỗi ngày thì tiền xăng bao nhiêu một tháng?"
    a: "Tùy xe. Đi 26 ngày, xăng {{xang.gia}}/lít: {{vision.ten}} khoảng {{vision.xang30}}, {{ab160.ten}} khoảng {{air-blade-160.xang30}}, {{wave-alpha-110.ten}} khoảng {{wave-alpha-110.xang30}} mỗi tháng."
  - q: "Có nên dùng số ăn xăng của hãng không?"
    a: "Dùng để ước tính và so giữa các xe thì được. Thực tế thường khác vì cách chạy, tải, đường kẹt. Nếu bạn đã đo được số của xe mình thì dùng số đó."
  - q: "Giá xăng tăng thì tiền xăng mỗi tháng tăng bao nhiêu?"
    a: "Tiền xăng tỉ lệ thuận với giá xăng: giá xăng tăng bao nhiêu phần trăm thì tiền xăng tăng đúng bấy nhiêu phần trăm, nếu quãng đường và xe không đổi."
anh:
  - commons: "File:Hanoi Vietnam Waiting-at-the-red-lights-01.jpg"
    alt: "Người đi xe máy đội mũ bảo hiểm dừng chờ đèn xanh trên phố Hà Nội"
    cat: center
---
**Cách tính tiền xăng xe máy** rất đơn giản: lấy số km đi mỗi tháng nhân với mức ăn xăng của xe, chia 100, rồi nhân với giá xăng. Ví dụ đi làm 25 km/ngày, xe ăn 2 L/100 km, xăng {{xang.gia}}/lít thì mỗi tháng hết khoảng **{{xang25.tien}}**.

## Công thức tính tiền xăng xe máy

**Tiền xăng mỗi tháng = km mỗi tháng × mức ăn xăng (L/100 km) ÷ 100 × giá xăng**

Bạn cần đúng 3 con số: quãng đường, mức ăn xăng của xe và giá xăng. Dưới đây là cách lấy từng số cho đúng.

## Bước 1: Tính số km đi mỗi tháng

Km mỗi tháng = km mỗi ngày (tính **cả đi và về**) × số ngày đi.

- Đi làm từ thứ Hai tới thứ Bảy thì lấy 26 ngày. Nghỉ cả thứ Bảy thì số ngày ít hơn, hãy đếm theo lịch làm việc thật của bạn.
- Nhớ cộng quãng đi thêm: đưa đón con, đi chợ, về quê cuối tuần. Phần này hay bị quên và làm tiền xăng thực tế cao hơn dự tính.
- Không biết quãng đường? Mở bản đồ trên điện thoại, nhập điểm đi và điểm đến để xem số km.

## Bước 2: Lấy mức ăn xăng của xe

Mức ăn xăng thường ghi theo **lít/100 km** (L/100 km). Có 2 cách lấy:

- **Số hãng công bố**: tra trong [bảng giá và mức ăn xăng các xe](/xe). Số này đo trong điều kiện chuẩn nên dùng tốt để so giữa các xe, nhưng chạy thực tế thường tốn hơn.
- **Tự đo**: đổ đầy bình, ghi số km; lần sau đổ đầy lại, lấy số lít vừa đổ chia số km đã đi rồi nhân 100. Đây là số sát nhất với cách chạy của bạn.

Nếu bạn quen nói "1 lít đi được bao nhiêu km" thì đổi như sau: **km mỗi lít = 100 ÷ mức ăn xăng**. Ngược lại, mức ăn xăng = 100 ÷ km mỗi lít.

## Bước 3: Lấy giá xăng

Giá xăng trong nước được điều chỉnh theo kỳ, và giá vùng 1 (thành phố lớn) khác vùng 2. Bài này dùng giá xăng {{xang.gia}}/lít ({{xang.ghi-chu}}). Giá mới nhất có ở trang [giá xăng hôm nay](/gia-xang).

Nếu xe bạn đổ loại xăng rẻ hơn, hãy thay giá đó vào công thức; tiền xăng giảm đúng theo tỉ lệ giá.

## Ví dụ 1: đi làm 25 km mỗi ngày

Đi làm 25 km/ngày, 26 ngày/tháng là **{{xang25.km}} km**. Xe ăn 2 L/100 km thì hết {{xang25.lit}} lít. Với xăng {{xang.gia}}/lít, tiền xăng khoảng **{{xang25.tien}}** mỗi tháng.

## Ví dụ 2: {{ab160.ten}} đi 30 km mỗi ngày

Hãng công bố mức ăn xăng {{ab160.l100}} L/100 km. Đi 30 km/ngày, 26 ngày là {{ab30.km}} km, hết {{ab30.lit}} lít, khoảng **{{ab30.tien}}** mỗi tháng. Bình xăng {{ab.binh}} lít, đổ đầy hết khoảng {{ab.day-binh}}.

## Bảng tiền xăng các xe phổ biến

Tính sẵn cho 26 ngày/tháng, xăng {{xang.gia}}/lít, mức ăn xăng là số hãng công bố.

| Mẫu xe | Km mỗi lít | 15 km/ngày | 30 km/ngày | 50 km/ngày |
|---|---:|---:|---:|---:|
| {{future-125-fi.ten}} | {{future-125-fi.kml}} | {{future-125-fi.xang15}} | {{future-125-fi.xang30}} | {{future-125-fi.xang50}} |
| {{wave-alpha-110.ten}} | {{wave-alpha-110.kml}} | {{wave-alpha-110.xang15}} | {{wave-alpha-110.xang30}} | {{wave-alpha-110.xang50}} |
| {{vision.ten}} | {{vision.kml}} | {{vision.xang15}} | {{vision.xang30}} | {{vision.xang50}} |
| {{janus-125.ten}} | {{janus-125.kml}} | {{janus-125.xang15}} | {{janus-125.xang30}} | {{janus-125.xang50}} |
| {{lead-125.ten}} | {{lead-125.kml}} | {{lead-125.xang15}} | {{lead-125.xang30}} | {{lead-125.xang50}} |
| {{exciter-155-vva.ten}} | {{exciter-155-vva.kml}} | {{exciter-155-vva.xang15}} | {{exciter-155-vva.xang30}} | {{exciter-155-vva.xang50}} |
| {{vario-160.ten}} | {{vario-160.kml}} | {{vario-160.xang15}} | {{vario-160.xang30}} | {{vario-160.xang50}} |
| {{ab160.ten}} | {{ab160.kml}} | {{air-blade-160.xang15}} | {{air-blade-160.xang30}} | {{air-blade-160.xang50}} |

Xe số như Future, Wave thường ăn xăng ít hơn xe tay ga cùng tầm giá. Muốn xem riêng nhóm tay ga, đọc bài [xe tay ga tiết kiệm xăng nhất](/blog/xe-tay-ga-tiet-kiem-xang-nhat).

## Tiền xăng thực tế thường cao hơn bảng, vì sao?

- Số hãng công bố đo trong điều kiện chuẩn. **Đi phố kẹt xe, dừng đèn đỏ nhiều** thì tốn hơn.
- **Chở nặng, lốp non hơi**, lâu không thay nhớt hay vệ sinh lọc gió đều làm xe ăn xăng hơn.
- Quãng đi thêm ngoài giờ làm thường bị quên khi tính.

Cách chắc nhất là tự đo mức ăn xăng như ở Bước 2, rồi nhập vào [công cụ tính chi phí nuôi xe](/chi-phi-nuoi-xe).

## Mẹo giảm tiền xăng đi làm

- Bơm lốp đúng áp suất ghi trên xe, kiểm tra mỗi tháng.
- Tăng tốc đều tay, tránh rú ga rồi phanh gấp.
- Tắt máy khi dừng lâu (xe có ngắt động cơ tạm thời thì bật tính năng này).
- Bảo dưỡng đúng hạn: nhớt, lọc gió, bugi.
- Gộp các việc vặt vào một chuyến thay vì đi nhiều lần.

## Tiền xăng chỉ là một phần tiền nuôi xe

Ngoài xăng còn tiền gửi xe, thay nhớt, bảo dưỡng và bảo hiểm. Ví dụ với {{vision.ten}} đi 30 km/ngày, tiền xăng cộng bảo hiểm bắt buộc chia đều khoảng **{{vision.nuoi30}}** mỗi tháng, chưa gồm gửi xe và bảo dưỡng. Bảng đầy đủ có ở bài [chi phí nuôi xe máy 1 tháng](/blog/chi-phi-nuoi-xe-may-1-thang) và [gửi xe máy ở Hà Nội mỗi tháng hết bao nhiêu](/blog/gui-xe-may-o-ha-noi-moi-thang-het-bao-nhieu).

## Nên làm gì tiếp

Mở [công cụ tính chi phí nuôi xe](/chi-phi-nuoi-xe), chọn xe của bạn (hoặc nhập mức ăn xăng tự đo), nhập quãng đường mỗi ngày và giá xăng nơi bạn ở. Công cụ ra ngay tiền xăng, tiền nuôi xe mỗi tháng và cho so tối đa 4 xe cùng lúc.
