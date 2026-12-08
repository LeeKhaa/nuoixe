import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parse } from 'yaml';
import { text, config } from '../scripts/pages-cms.js';
import * as xe from '../app/models/xe.model.js';

test('.pages.yml khớp model (chạy npm run cms nếu lệch)', () => {
  assert.equal(fs.readFileSync(new URL('../.pages.yml', import.meta.url), 'utf8'), text());
});

test('.pages.yml: form bài blog có đủ trường phần đầu bài cần', () => {
  const blog = parse(text()).content[0];
  assert.equal(blog.path, 'content/blog');
  const names = blog.fields.map((f) => f.name);
  for (const k of ['title', 'description', 'date', 'reviewed', 'updated', 'category', 'tool', 'cars', 'summary', 'faq', 'draft', 'body']) assert.ok(names.includes(k), k);
  const cars = blog.fields.find((f) => f.name === 'cars').options.values.map((v) => v.value);
  assert.deepEqual(cars, xe.all().map((c) => c.slug));
  assert.ok(config().settings.content.merge);
});
