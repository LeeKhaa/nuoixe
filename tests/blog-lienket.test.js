// Trang chủ có "Bài viết mới"; trang công cụ và bài blog có "Bài viết liên quan" dẫn đúng bài
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as blog from '../app/models/blog.model.js';
import { home } from '../app/controllers/page.controller.js';
import { post } from '../app/controllers/blog.controller.js';
import { meta } from '../app/controllers/shared.js';

test('trang chủ: 1 bài lớn, 3 bài vừa, 4 bài nhỏ, mới nhất trước', () => {
  const { data } = home();
  const want = blog.all().slice(0, 8).map((p) => `/blog/${p.slug}`);
  assert.deepEqual([data.lead, ...data.pair, ...data.side].map((p) => p.href), want);
});

test('trang công cụ: bài liên quan đều dẫn tới đúng công cụ đó', () => {
  for (const tool of Object.keys(blog.TOOLS)) {
    const got = meta({ title: 'x', path: tool }).toolPosts;
    const n = blog.all().filter((p) => p.tool?.href === tool).length;
    assert.equal(got.length, Math.min(4, n), tool);
    for (const c of got) assert.equal(blog.all().find((p) => `/blog/${p.slug}` === c.href).tool.href, tool);
  }
  assert.deepEqual(meta({ title: 'x', path: '/tim-xe' }).toolPosts, []);
});

test('bài blog: bài liên quan không gồm chính nó, cùng công cụ hoặc chuyên mục', () => {
  for (const p of blog.all()) {
    const { data } = post(p.slug);
    assert.ok(data.related.length > 0, p.slug);
    for (const r of data.related) {
      assert.notEqual(r.href, `/blog/${p.slug}`);
      const q = blog.all().find((x) => `/blog/${x.slug}` === r.href);
      const shares = (x) => x.slug !== p.slug && (x.tool?.href === p.tool?.href || x.category === p.category);
      // Có bài cùng công cụ/chuyên mục thì chỉ gợi ý những bài đó; chưa có thì gợi ý bài mới nhất
      if (blog.all().some(shares)) assert.ok(shares(q), `${p.slug} → ${r.href}`);
    }
  }
});
