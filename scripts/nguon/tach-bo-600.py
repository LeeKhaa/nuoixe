# Tách bộ 600 câu hỏi sát hạch (PDF của Cục CSGT) → data/thi-bang-lai.json (A1, A),
# data/thi-bang-lai-b.json (ô tô hạng B, đủ 600 câu) + hình webp.
# Chạy tay 1 lần khi có bộ câu hỏi mới (cần: pip install pymupdf pillow):
#   python3 scripts/nguon/tach-bo-600.py <600-cau.pdf> <cong-van-2262.pdf>
# Đáp án đúng trong bản gốc là phần GẠCH CHÂN: đọc các vạch tô đậm mảnh nằm ngay dưới dòng chữ.
# Danh sách 250 câu A1, A và 20 câu điểm liệt lấy từ Phụ lục 1 Công văn 2262/CSGT-P5;
# 60 câu điểm liệt dùng cho hạng B lấy từ Phụ lục 3; chương theo mục I.1 của công văn.
import sys, re, json, io, unicodedata
import pymupdf
from PIL import Image

N = lambda s: unicodedata.normalize('NFC', s)
ROOT = __file__.rsplit('/scripts/', 1)[0]


def parse_bank(path):
    doc = pymupdf.open(path)
    items = []
    for pno in range(len(doc)):
        p = doc[pno]
        unders = [d['rect'] for d in p.get_drawings() if d.get('fill') is not None and max(d['fill']) < 0.35 and d['rect'].height <= 2.5 and d['rect'].width > 3]
        seq = []
        for b in p.get_text('rawdict')['blocks']:
            if b['type'] == 1:
                seq.append(('img', pno, pymupdf.Rect(b['bbox']))); continue
            for l in b.get('lines', []):
                chars = [(c['c'], pymupdf.Rect(c['bbox']), s['font']) for s in l['spans'] for c in s['chars']]
                raw = ''.join(c[0] for c in chars)
                cuts = [0] + [m.start(1) for m in re.finditer(r'\.\s{2,}(\d)\.\s', raw)]
                pieces = [chars[a:b] for a, b in zip(cuts, cuts[1:] + [len(chars)])] if len(cuts) > 1 and re.match(r'\s*\d\.\s', raw) else [chars]
                for pc in pieces:
                    txt = N(''.join(c[0] for c in pc))
                    if not txt.strip(): continue
                    r = pymupdf.Rect(pc[0][1])
                    for c in pc: r |= c[1]
                    if r.y0 < 55 and re.fullmatch(r'\s*\d+\s*', txt): continue
                    fonts = [c[2] for c in pc if c[0].strip()]
                    bold = bool(fonts) and 'Bold' in fonts[0]
                    u = sum(min(r.x1, x.x1) - max(r.x0, x.x0) for x in unders if r.y1 - 6 <= x.y0 <= r.y1 + 3 and min(r.x1, x.x1) > max(r.x0, x.x0))
                    seq.append(('line', pno, r, txt, bold, u))
        seq.sort(key=lambda e: (e[2].y0, e[2].x0))
        items += seq
    qs, cur = [], None
    for e in items:
        if e[0] == 'img':
            if cur: cur['imgs'].append((e[1], tuple(e[2])))
            continue
        _, pno, r, t, bold, u = e
        if re.match(r'\s*CHƯƠNG\s+[IVX]+', t) or re.match(r'\s*[A-ZĐÂĂÊÔƠƯ ,]{12,}$', t): continue
        m = re.match(r'\s*Câu\s+(\d+)\s*[.:]\s*(.*)', t)
        if bold and m:
            cur = {'id': int(m.group(1)), 'q': m.group(2), 'opts': [], 'u': [], 'imgs': []}; qs.append(cur); continue
        if not cur: continue
        om = re.match(r'\s*(\d)\s*\.\s+(.*)', t)
        if om and int(om.group(1)) == len(cur['opts']) + 1 and (not bold or cur['opts']):
            cur['opts'].append(om.group(2)); cur['u'].append(u); continue
        if cur['opts']: cur['opts'][-1] += ' ' + t; cur['u'][-1] += u
        else: cur['q'] += ' ' + t
    sp = lambda s: re.sub(r'\s+', ' ', s).strip()
    out = {}
    for q in qs:
        ans = [i + 1 for i, u in enumerate(q['u']) if u > 20]
        assert len(ans) == 1, ('không đúng 1 đáp án', q['id'], q['u'])
        out[q['id']] = {'id': q['id'], 'q': sp(q['q']), 'opts': [sp(o) for o in q['opts']], 'ans': ans[0], 'imgs': q['imgs']}
    assert sorted(out) == list(range(1, 601)), 'thiếu câu'
    return doc, out


def parse_cv(path):
    t = N('\n'.join(p.get_text() for p in pymupdf.open(path)))
    a = t.split('PHỤ LỤC 1')[1].split('PHỤ LỤC 2')[0]
    parts = re.split(r'\n\s*\d\.\s*Nhóm', a)[1:]
    def nums(p):
        head = p.find(')')
        body = p[head + 1:] if 0 <= head < 200 else p.split('\n', 1)[1]
        return [int(x) for x in re.findall(r'\b\d{1,3}\b', body)]
    groups = [nums(p) for p in parts]
    liet60 = [int(x) for x in re.findall(r'\b\d{1,3}\b', t.split('PHỤ LỤC 3')[1].split('2025)', 1)[1])]
    chap = [tuple(map(int, m)) for m in re.findall(r'Chương [IVX]+:.*?từ (?:câu )?(?:số )?(\d+) đến câu (?:số )?(\d+)', re.sub(r'\s+', ' ', t))]
    return groups, liet60, chap


bank, cv = sys.argv[1], sys.argv[2]
doc, Q = parse_bank(bank)
g, liet60, chap = parse_cv(cv)
keys = ['quy-dinh', 'van-hoa', 'ky-thuat', 'bien-bao', 'sa-hinh']
counts = [100, 10, 15, 90, 35]
for k, c, ids in zip(keys, counts, g[:5]):
    assert len(ids) == c, (k, len(ids), ids[:5])
liet = g[5]
assert len(liet) == 20 and all(x in g[0] for x in liet)


def add_img(i, item):
    q = Q[i]
    if q['imgs']:
            pg = q['imgs'][0][0]
            box = pymupdf.Rect(q['imgs'][0][1])
            for p2, bb in q['imgs'][1:]:
                assert p2 == pg, ('hình nằm 2 trang', i)
                box |= pymupdf.Rect(bb)
            if len(q['imgs']) > 1:  # nhiều biển đặt cạnh nhau: lấy cả số thứ tự biển in dưới hình
                box = pymupdf.Rect(box.x0 - 4, box.y0, box.x1 + 4, box.y1 + 18)
                item['q'] = re.sub(r'(\?)[\s\d]+$', r'\1', item['q'])
            pix = doc[pg].get_pixmap(dpi=110, clip=box)
            im = Image.open(io.BytesIO(pix.tobytes('png'))).convert('RGB')
            im.save(f'{ROOT}/public/img/thi-bang-lai/c{i}.webp', 'WEBP', quality=72, method=6)
            item['img'] = {'w': im.width, 'h': im.height}


def write(name, out):
    out.sort(key=lambda x: x['id'])
    data = json.load(open(f'{ROOT}/data/{name}'))  # giữ nguồn, nhóm, quy tắc đề; chỉ thay câu hỏi
    data['questions'] = out
    json.dump(data, open(f'{ROOT}/data/{name}', 'w'), ensure_ascii=False, indent=1)
    print(name, len(out), 'câu,', sum(1 for x in out if 'img' in x), 'hình')


def item(i, k, liet_ids):
    q = Q[i]
    it = {'id': i, 'group': k, 'q': q['q'], 'opts': q['opts'], 'ans': q['ans']}
    if i in liet_ids: it['liet'] = True
    add_img(i, it)
    return it


# Hạng A1, A: 250 câu theo 5 nhóm của Phụ lục 1
write('thi-bang-lai.json', [item(i, k, liet) for k, ids in zip(keys, g[:5]) for i in ids])

# Hạng B: đủ 600 câu, nhóm theo 6 chương, 60 câu điểm liệt (Phụ lục 3)
assert chap == [(1, 180), (181, 205), (206, 263), (264, 300), (301, 485), (486, 600)], chap
assert len(liet60) == 60 and set(liet) <= set(liet60), liet60
bkeys = ['quy-dinh', 'van-hoa', 'ky-thuat', 'cau-tao', 'bien-bao', 'sa-hinh']
write('thi-bang-lai-b.json', [item(i, k, liet60) for k, (a, b) in zip(bkeys, chap) for i in range(a, b + 1)])
