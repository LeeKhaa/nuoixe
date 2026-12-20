import test from 'node:test';
import assert from 'node:assert/strict';
import { chuanBien, docKetQua } from '../app/models/phatnguoi.model.js';

test('phạt nguội: chuẩn hoá biển số', () => {
  assert.equal(chuanBien('30k1-237.89'), '30K123789');
  assert.equal(chuanBien('51G 123.45'), '51G12345');
  assert.equal(chuanBien('29-AA 123.45'), '29AA12345');
  assert.equal(chuanBien('abc'), null);
  assert.equal(chuanBien(''), null);
});

// HTML mẫu tự dựng theo cấu trúc trang kết quả (không phải dữ liệu thật)
const MAU = `<div id="bodyPrint123">
<div class="form-group"><label class="col-md-3">Biển kiểm soát:</label><div class="col-md-9">99X99999</div></div>
<div class="form-group"><label class="col-md-3">Thời gian vi phạm:</label><div class="col-md-9">01/01/2026 08:00</div></div>
<div class="form-group"><label class="col-md-3">Hành vi vi phạm:</label><div class="col-md-9">Mẫu hành vi</div></div>
<div class="form-group"><label class="col-md-3">Trạng thái:</label><div class="col-md-9">Chưa xử phạt</div></div>
<div class="form-group"><label class="col-md-3">Nơi giải quyết vụ việc:</label><div class="col-md-9">Đơn vị A<br>Địa chỉ: Đường B</div></div>
<div class="form-group"><label class="col-md-3">Biển kiểm soát:</label><div class="col-md-9">99X99999</div></div>
<div class="form-group"><label class="col-md-3">Trạng thái:</label><div class="col-md-9">Đã xử phạt</div></div>
</div>`;

test('phạt nguội: đọc trang kết quả', () => {
  const r = docKetQua(MAU);
  assert.equal(r.viPham.length, 2);
  assert.deepEqual(r.viPham[0], { bien: '99X99999', thoiGian: '01/01/2026 08:00', hanhVi: 'Mẫu hành vi', trangThai: 'Chưa xử phạt', noiGiaiQuyet: 'Đơn vị A\nĐịa chỉ: Đường B' });
  assert.equal(r.viPham[1].trangThai, 'Đã xử phạt');
  const k = docKetQua('<div id="bodyPrint123"><div class="xe_texterror">Không tìm thấy kết quả !</div></div>');
  assert.deepEqual(k, { viPham: [], thongBao: 'Không tìm thấy kết quả !' });
});

// Worker: giả csgt.vn (fetch giả), kiểm luồng lấy mã → tra → đọc kết quả, giữ cookie phiên
test('phạt nguội: worker lấy mã, tra, chuyển cookie phiên', async () => {
  const { phatNguoi } = await import('../worker/phat-nguoi.js');
  const goc = globalThis.fetch;
  const thay = [];
  globalThis.fetch = async (url, init = {}) => {
    thay.push({ url: String(url), cookie: init.headers?.cookie, body: init.body?.toString() });
    if (String(url).endsWith('.html')) return new Response('<html></html>', { headers: { 'set-cookie': 'a=1; path=/' } });
    if (String(url).includes('captcha')) return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png', 'set-cookie': 'PHPSESSID=abc; path=/' } });
    if (String(url).includes('tracuu_post')) return new Response(init.body.get('captcha') === 'xyz12' ? '{"success":"true","href":"https://www.csgt.vn/kq"}' : '404');
    return new Response(MAU);
  };
  try {
    const env = {};
    const ma = await (await phatNguoi(new Request('https://x/api/phat-nguoi/ma'), env)).json();
    assert.match(ma.anh, /^data:image\/png;base64,/);
    const tra = (body) => phatNguoi(new Request('https://x/api/phat-nguoi/tra', { method: 'POST', body: JSON.stringify(body) }), env);
    const sai = await tra({ bien: '99X1-999.99', xe: 2, ma: 'sai00', phien: ma.phien });
    assert.equal(sai.status, 400);
    assert.equal((await sai.json()).saiMa, true);
    const r = await tra({ bien: '99X1-999.99', xe: 2, ma: 'xyz12', phien: ma.phien });
    assert.equal((await r.json()).viPham.length, 2);
    const post = thay.find((t) => t.url.includes('tracuu_post'));
    assert.equal(post.cookie, 'a=1; PHPSESSID=abc');
    assert.match(post.body, /BienKS=99X199999/);
    assert.equal(thay.at(-1).cookie, 'a=1; PHPSESSID=abc');
    assert.equal((await tra({ bien: 'abc', xe: 2, ma: 'xyz12', phien: ma.phien })).status, 400);
  } finally { globalThis.fetch = goc; }
});
