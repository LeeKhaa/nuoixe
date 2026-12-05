// Model trả góp. r = lãi theo tháng dạng số thập phân (1,5%/tháng → 0.015), n = số tháng.
// Dùng chung cho build (Node) và trình duyệt (chép sang dist/js/models/): không import gì từ Node.

// Lãi giảm dần (niên kim): trả đều M = P·r / (1 − (1+r)^−n)
export function annuityPayment(P, r, n) {
  if (n <= 0) return 0;
  if (r === 0) return P / n;
  return (P * r) / (1 - Math.pow(1 + r, -n));
}

// Lãi phẳng: lãi mỗi tháng tính trên số vay ban đầu. M = P/n + P·r
export function flatPayment(P, r, n) {
  return n > 0 ? P / n + P * r : 0;
}

// Lịch trả, làm tròn tới đồng từng dòng; tháng cuối trả nốt dư nợ.
// method 'giam-dan': lãi trên dư nợ còn lại; 'phang': lãi cố định trên số vay ban đầu.
export function schedule(P, r, n, method = 'giam-dan') {
  const rows = [];
  let balance = P;
  if (method === 'phang') {
    const principalEach = Math.round(P / n);
    const interest = Math.round(P * r);
    for (let month = 1; month <= n; month++) {
      const principal = month === n ? balance : principalEach;
      balance -= principal;
      rows.push({ month, payment: principal + interest, principal, interest, balance });
    }
    return rows;
  }
  const pay = Math.round(annuityPayment(P, r, n));
  for (let month = 1; month <= n; month++) {
    const interest = Math.round(balance * r);
    const principal = month === n ? balance : pay - interest;
    balance -= principal;
    rows.push({ month, payment: principal + interest, principal, interest, balance });
  }
  return rows;
}

// Lãi thật mỗi tháng: lãi suất làm giá trị hiện tại của các khoản trả đều bằng số tiền thực nhận.
// Tìm bằng chia đôi khoảng (0–100%/tháng).
export function realMonthlyRate(received, payment, n) {
  if (!(received > 0) || !(payment > 0) || payment * n <= received) return 0;
  let lo = 0, hi = 1;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const pv = (payment * (1 - Math.pow(1 + mid, -n))) / mid;
    if (pv > received) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

// Một gói trả góp đầy đủ.
//   price: giá xe · down (đồng) hoặc downPct (%) · months
//   ratePct + rateUnit ('thang' | 'nam') · method ('giam-dan' | 'phang')
//   insurancePct: % khoản vay, trả 1 lần lúc ký · processingFee: phí hồ sơ (đồng, 1 lần) · feeMonthly: phí thu hộ mỗi tháng
export function plan({ price, down, downPct = 0, months, ratePct = 0, rateUnit = 'thang', method = 'giam-dan', insurancePct = 0, processingFee = 0, feeMonthly = 0 }) {
  const downAmount = Number.isFinite(down) ? Math.round(down) : Math.round((price * downPct) / 100);
  const loan = price - downAmount;
  const r = (rateUnit === 'nam' ? ratePct / 12 : ratePct) / 100;
  const exact = method === 'phang' ? flatPayment(loan, r, months) : annuityPayment(loan, r, months);
  const base = Math.round(exact);
  const monthlyPay = base + (feeMonthly || 0);
  const insurance = Math.round((loan * (insurancePct || 0)) / 100);
  const upfront = insurance + Math.round(processingFee || 0);
  // Lãi theo công thức chưa làm tròn (khớp bảng tính ngân hàng); lịch trả chỉ để hiển thị
  const rows = schedule(loan, r, months, method);
  const interest = Math.round(exact * months - loan);
  const fees = upfront + (feeMonthly || 0) * months;
  const totalPaid = downAmount + loan + interest + fees;
  const realM = realMonthlyRate(loan - upfront, monthlyPay, months);
  return {
    down: downAmount, loan, schedule: rows, rateMonthly: r, payment: base, monthly: monthlyPay, upfront, insurance,
    interest, fees, totalPaid,
    totalExtra: totalPaid - price, // đắt hơn mua thẳng
    realMonthly: realM,
    realYearly: realM * 12,
    // Khoản nào làm lãi thật cao hơn lãi quảng cáo (để giải thích cho người dùng)
    causes: [
      method === 'phang' && r > 0 ? { key: 'phang', amount: interest } : null,
      insurance > 0 ? { key: 'bao-hiem', amount: insurance } : null,
      processingFee > 0 ? { key: 'ho-so', amount: Math.round(processingFee) } : null,
      feeMonthly > 0 ? { key: 'thu-ho', amount: feeMonthly * months } : null,
    ].filter(Boolean),
  };
}
