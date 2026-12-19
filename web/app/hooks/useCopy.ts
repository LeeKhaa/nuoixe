// Nút "Sao chép link": đổi chữ trên nút 2 giây
import { useState } from 'react';

export function useCopy(label: string) {
  const [text, setText] = useState(label);
  const copy = async (value: string) => {
    try { await navigator.clipboard.writeText(value); setText('Đã sao chép'); } catch { setText('Không sao chép được'); }
    setTimeout(() => setText(label), 2000);
  };
  return { text, copy };
}
