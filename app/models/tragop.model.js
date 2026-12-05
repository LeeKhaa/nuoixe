// Model trả góp. r = lãi theo tháng dạng số thập phân (1,5%/tháng → 0.015), n = số tháng.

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

// Lịch trả lãi giảm dần, làm tròn tới đồng từng dòng; tháng cuối trả nốt dư nợ.
export function schedule(P, r, n) {
  const pay = Math.round(annuityPayment(P, r, n));
  const rows = [];
  let balance = P;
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

// Một gói trả góp đầy đủ. ratePct: %/tháng; method: 'giam-dan' | 'phang';
// insurancePct: % khoản vay trả 1 lần lúc ký; feeMonthly: phí thu hộ mỗi tháng.
export function plan({ price, downPct = 0, months, ratePct = 0, method = 'giam-dan', insurancePct = 0, feeMonthly = 0 }) {
  const down = Math.round((price * downPct) / 100);
  const loan = price - down;
  const r = ratePct / 100;
  const base = method === 'phang' ? flatPayment(loan, r, months) : annuityPayment(loan, r, months);
  const monthlyPay = Math.round(base) + feeMonthly;
  const upfront = Math.round((loan * insurancePct) / 100);
  const totalPaid = monthlyPay * months + upfront;
  const realM = realMonthlyRate(loan - upfront, monthlyPay, months);
  return {
    down, loan, monthly: monthlyPay, upfront,
    interest: Math.round(base * months - loan),
    totalExtra: totalPaid - loan,
    realMonthly: realM,
    realYearly: realM * 12,
  };
}
