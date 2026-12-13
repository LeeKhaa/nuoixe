# Bộ 300 câu hạng B1 (mô tô) → data/thi-bang-lai-b1.json.
# Danh sách câu và 30 câu điểm liệt lấy từ Phụ lục II Công văn 2262/CSGT-P5; nội dung câu, đáp án, hình
# lấy từ data/thi-bang-lai-b.json (bộ 600 câu đã tách bằng tach-bo-600.py), không gõ lại.
# Chạy tay khi có công văn mới:  python3 scripts/nguon/tach-b1.py <cong-van-2262.pdf>
import sys, re, json
import pymupdf

ROOT = __file__.rsplit('/scripts/', 1)[0]
text = ''.join(p.get_text() for p in pymupdf.open(sys.argv[1]))
start = text.index('PHỤ LỤC 2')
end = text.find('PHỤ LỤC', start + 20)
pl2 = text[start:end if end > 0 else None]
# Các nhóm đánh số 1.–6.; nhóm 6 là câu điểm liệt (đã nằm trong 5 nhóm trên)
parts = re.split(r'\n\s*(\d)\.\s+Nhóm', pl2)
groups = {int(parts[i]): [int(x) for x in re.findall(r'^\s*(\d{1,3})\s*$', parts[i + 1], re.M)] for i in range(1, len(parts), 2)}
ids = sorted(set(n for g in range(1, 6) for n in groups[g]))
liet = set(groups[6])
assert len(ids) == 300, len(ids)
assert len(liet) == 30 and liet <= set(ids), len(liet)

B = json.load(open(f'{ROOT}/data/thi-bang-lai-b.json'))
by = {q['id']: q for q in B['questions']}
qs = []
for i in ids:
    q = {k: v for k, v in by[i].items() if k != 'liet'}
    if i in liet: q['liet'] = True
    qs.append(q)
s = B['sources']
out = {
    'updated': B['updated'],
    'sources': {
        'bank': s['bank'],
        'cv': {**s['cv'], 'note': 'Hạng B1 dùng 300 câu chọn từ bộ 600 câu, trong đó 30 câu điểm liệt (Phụ lục II); cấu trúc đề 25 câu mô tô A1, A, B1 (mục II.5).'},
        'tt12': {**s['tt12'], 'note': 'Phụ lục III: thi lý thuyết hạng B1 25 câu, 19 phút, đạt từ 23/25; mỗi đề có 1 câu điểm liệt, sai là không đạt. Áp dụng đến hết 28/02/2027 (khoản 6 Điều 41 Thông tư 108/2026/TT-BCA).'},
        'tt108': {**s['tt108'], 'note': 'Từ 01/03/2027 (khoản 2 Điều 41) đề lý thuyết theo Thông tư 108/2026/TT-BCA. Web chưa đối chiếu được số câu, thời gian, điểm đạt hạng B1 trong văn bản này.'},
    },
    'groups': B['groups'],
    'rules': [
        {'id': 'tt12', 'until': '2027-02-28', 'count': 25, 'minutes': 19, 'pass': {'B1': 23}, 'liet': True,
         'structure': [{'group': 'liet', 'n': 1}, {'group': 'quy-dinh', 'n': 8}, {'group': 'van-hoa', 'n': 1},
                       {'group': ['ky-thuat', 'cau-tao'], 'n': 1}, {'group': 'bien-bao', 'n': 8}, {'group': 'sa-hinh', 'n': 6}]},
        {'id': 'tt108', 'from': '2027-03-01', 'count': None, 'minutes': None, 'pass': {}, 'structure': None},
    ],
    'questions': qs,
}
json.dump(out, open(f'{ROOT}/data/thi-bang-lai-b1.json', 'w'), ensure_ascii=False, indent=1)
from collections import Counter
print(len(qs), 'câu;', Counter(q['group'] for q in qs), 'điểm liệt', sum(1 for q in qs if q.get('liet')))
