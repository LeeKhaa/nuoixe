import { reactRouter } from '@react-router/dev/vite';
import { defineConfig } from 'vite';

// Controller, model cũ (../app) đọc tệp theo vị trí của chính nó (import.meta.url): không gộp vào bản server,
// để lúc prerender Node chạy thẳng tệp gốc
const legacy = (id: string) => /[\\/]nuoixe[\\/]app[\\/]/.test(id) && !/[\\/]web[\\/]/.test(id);

export default defineConfig({
  plugins: [reactRouter()],
  publicDir: '../public', // dùng chung ảnh, font, CSS với bản cũ
  build: { assetsInlineLimit: 0 }, // CSP chặt: không nhúng tệp vào trang
  environments: { ssr: { build: { rollupOptions: { external: legacy, makeAbsoluteExternalsRelative: false } } } },
});
