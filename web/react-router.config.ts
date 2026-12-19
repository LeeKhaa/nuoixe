// Bản React của web (đang chuyển dần, chạy song song với scripts/build.js).
// Mọi trang dựng sẵn HTML lúc build (prerender) như bản cũ: Google đọc được ngay, React gắn vào sau.
import type { Config } from '@react-router/dev/config';
import { prerenderPaths } from './prerender';

export default {
  appDirectory: 'app',
  buildDirectory: 'build',
  ssr: false,
  prerender: prerenderPaths(),
} satisfies Config;
