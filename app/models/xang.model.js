// Giá xăng: đọc data/xang.json. Import JSON để chạy được cả lúc build (Node) lẫn trong Worker (không có fs).
import data from '../../data/xang.json' with { type: 'json' };

export const ron95 = () => data.ron95;
