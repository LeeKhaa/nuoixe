// /css, /js của bản cũ được cache 1 năm, đổi nội dung thì đổi ?v=<băm> (scripts/build.js → assetVersion).
// Gắn ?v ngay lúc React dựng trang: sửa href sau khi dựng làm React báo lệch khi hydrate.
const V = import.meta.env.VITE_ASSET_V as string | undefined;
export const asset = (p: string) => (V ? `${p}?v=${V}` : p);
