// Vay mua ô tô ở ngân hàng: lãi tính trên dư nợ còn lại, có lãi ưu đãi vài tháng đầu rồi đổi sang lãi sau ưu đãi.
// kind 'goc-deu': gốc chia đều mỗi tháng, tiền trả giảm dần (cách ngân hàng hay dùng); 'tra-deu': mỗi tháng trả bằng nhau.
// Dùng chung cho build và trình duyệt.
import { annuityPayment } from './tragop.model.js';

// opts: { price, down (0–1), months, rate1, months1, rate2, kind } — rate: lãi mỗi năm dạng số thập phân (0,08 = 8%)
export function carLoan({ price, down, months, rate1, months1, rate2, kind }) {
  const loan = Math.round(price * (1 - down));
  const rows = [];
  let balance = loan, pay = 0;
  for (let month = 1; month <= months; month++) {
    const rate = (month <= months1 ? rate1 : rate2) / 12;
    // Trả đều: tính lại số tiền mỗi tháng khi bắt đầu và khi đổi lãi
    if (kind === 'tra-deu' && (month === 1 || month === months1 + 1)) pay = Math.round(annuityPayment(balance, rate, months - month + 1));
    const interest = Math.round(balance * rate);
    const principal = month === months ? balance : kind === 'tra-deu' ? Math.min(balance, pay - interest) : Math.round(loan / months);
    balance -= principal;
    rows.push({ month, principal, interest, payment: principal + interest, balance });
  }
  const interest = rows.reduce((s, r) => s + r.interest, 0);
  return {
    loan, downPay: price - loan, rows, interest, total: loan + interest,
    first: rows[0].payment, max: Math.max(...rows.map((r) => r.payment)), afterPromo: rows[months1]?.payment ?? null,
  };
}

// Gộp lịch trả theo năm (bảng tóm tắt)
export function byYear(rows) {
  const out = [];
  for (const r of rows) {
    const y = Math.ceil(r.month / 12);
    const o = out[y - 1] || (out[y - 1] = { year: y, principal: 0, interest: 0, payment: 0, balance: 0, from: r.payment, to: r.payment });
    o.principal += r.principal; o.interest += r.interest; o.payment += r.payment; o.balance = r.balance; o.to = r.payment;
  }
  return out;
}

// Các ô nhập: nhãn, đơn vị, giới hạn. Mặc định là số ví dụ (mỗi ngân hàng báo một mức), trang ghi rõ.
export const FIELDS = [
  { id: 'price', param: 'gia', label: 'Giá xe', unit: 'đ', min: 100e6, max: 50e9, required: true },
  { id: 'down', param: 'tt', label: 'Trả trước', unit: '%', min: 0, max: 95, required: true, decimal: true },
  { id: 'years', param: 'nam', label: 'Vay trong', unit: 'năm', min: 1, max: 10, required: true },
  { id: 'rate1', param: 'l1', label: 'Lãi ưu đãi', unit: '%/năm', min: 0, max: 40, required: true, decimal: true },
  { id: 'months1', param: 'ud', label: 'Ưu đãi trong', unit: 'tháng', min: 0, max: 120, required: true },
  { id: 'rate2', param: 'l2', label: 'Lãi sau ưu đãi', unit: '%/năm', min: 0, max: 40, required: true, decimal: true },
];
export const DEFAULTS = { down: 30, years: 7, rate1: 8, months1: 12, rate2: 11, kind: 'goc-deu' };
