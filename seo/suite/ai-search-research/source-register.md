# Sổ nguồn

Mọi tệp nằm trong `raw/`, có SHA-256 trong `research-pack.json` / `query-corpus.json`.

| Tệp | Loại | Dùng cho |
|---|---|---|
| raw/access/robots.txt | quan sát trực tiếp 19/12 | robots cho mọi bot |
| raw/access/ua-test.txt | quan sát trực tiếp 19/12 (UA giả) | phản hồi theo User-Agent bot |
| raw/targets/*.html (10 tệp) | bản chụp HTML trang đích 19/12 | trang trả lời từng truy vấn |
| raw/first-party/gsc-*.txt | trích ghi chép Search Console (Windsor.ai) trong `seo/` | truy vấn quan sát được |
| raw/ground-truth/xang.json | chép từ `data/xang.json` (nguồn Petrolimex) | giá xăng E10 RON 95-III vùng 1 |
| raw/ground-truth/thi-bang-lai.json | chép từ `data/thi-bang-lai.json` | cấu trúc đề A1 TT12 / TT108 |

Hạn làm mới: quan sát trực tiếp hết hạn sau 14 ngày (02/01/2027). Giá xăng hết đúng khi Petrolimex điều chỉnh kỳ sau.
