---
title: "Cách tính tiền xăng đi làm mỗi tháng"
description: "Công thức tính tiền xăng xe máy mỗi tháng từ quãng đường, mức ăn xăng và giá xăng, kèm bảng tiền xăng của vài mẫu xe phổ biến khi đi 30 km/ngày."
date: 2026-12-06T09:04
reviewed: 2026-12-06
category: chi-phi
tool: /chi-phi-nuoi-xe
cars: [air-blade-160, wave-alpha-110, vision]
summary: "Tiền xăng = km mỗi tháng × mức ăn xăng (L/100 km) ÷ 100 × giá xăng. Đi 25 km/ngày, 26 ngày, xe ăn 2 L/100 km, xăng {{xang.gia}}/lít thì hết khoảng {{xang25.tien}} mỗi tháng."
faq:
  - q: "1 lít xăng xe máy đi được bao nhiêu km?"
    a: "Lấy 100 chia cho mức ăn xăng. Ví dụ {{ab160.ten}} ăn {{ab160.l100}} L/100 km thì đi được khoảng {{ab160.kml}} km mỗi lít, theo số hãng công bố."
  - q: "Có nên dùng số ăn xăng của hãng không?"
    a: "Dùng để ước tính và so giữa các xe thì được. Thực tế thường khác vì cách chạy, tải, đường kẹt. Nếu bạn đã đo được số của xe mình thì dùng số đó."
---
Muốn biết mỗi tháng đổ xăng hết bao nhiêu, bạn chỉ cần 3 con số: quãng đường, mức ăn xăng của xe và giá xăng.

## Công thức

**Tiền xăng mỗi tháng = km mỗi tháng × mức ăn xăng (L/100 km) ÷ 100 × giá xăng**

Trong đó km mỗi tháng = km mỗi ngày (tính cả đi và về) × số ngày đi.

## Ví dụ 25 km mỗi ngày

Đi làm 25 km/ngày, 26 ngày/tháng là {{xang25.km}} km. Xe ăn 2 L/100 km thì hết {{xang25.lit}} lít. Với xăng {{xang.gia}}/lít, tiền xăng khoảng **{{xang25.tien}}** mỗi tháng.

## Ví dụ với {{ab160.ten}}

Hãng công bố mức ăn xăng {{ab160.l100}} L/100 km. Đi 30 km/ngày, 26 ngày là {{ab30.km}} km, hết {{ab30.lit}} lít, khoảng **{{ab30.tien}}** mỗi tháng. Bình xăng {{ab.binh}} lít, đổ đầy hết khoảng {{ab.day-binh}}.

## Tiền xăng vài mẫu xe khi đi 30 km/ngày

| Mẫu xe | Ăn xăng (L/100 km) | Tiền xăng/tháng |
|---|---:|---:|
| {{wave-alpha-110.ten}} | {{wave-alpha-110.l100}} | {{wave-alpha-110.xang30}} |
| {{vision.ten}} | {{vision.l100}} | {{vision.xang30}} |
| {{janus-125.ten}} | {{janus-125.l100}} | {{janus-125.xang30}} |
| {{exciter-155-vva.ten}} | {{exciter-155-vva.l100}} | {{exciter-155-vva.xang30}} |
| {{vario-160.ten}} | {{vario-160.l100}} | {{vario-160.xang30}} |

26 ngày/tháng, xăng {{xang.gia}}/lít ({{xang.ghi-chu}}, hãy thay bằng giá gần bạn nếu khác). Mức ăn xăng là số hãng công bố, tra ngày {{ngay-du-lieu}}.

## Lưu ý

- Số hãng công bố đo trong điều kiện chuẩn. Đi phố kẹt xe, chở nặng, lốp non hơi thì tốn hơn.
- Nhớ cộng quãng đi thêm cuối tuần, đi chợ, đưa đón con.
- Tiền xăng chỉ là một phần. Gửi xe, thay nhớt, bảo dưỡng, bảo hiểm cũng cần tính vào tiền nuôi xe.
