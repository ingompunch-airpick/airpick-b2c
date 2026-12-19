import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// 가이드 문장은 「~합니다」로 맞춘다 (2026-12-19 대표 결정).
// 부탁하는 말(확인하세요)과 질문(~나요?)은 그대로 둔다.
const SKIP = new Set(['slug', 'keywords', 'sources', 'ctaHref', 'status', 'category', 'published', 'updated', 'verified', 'q', 'eyebrow', 'ctaLabel']);
const HAEYO = /(에요|예요|어요|아요|해요|돼요|와요|워요|져요|려요|줘요|내요|봐요|커요|차요|가요|타요|싸요|써요|매요|여요|아니요)[.!]?(?=\s|$|<|\(|\)|」)/;

function* texts(o: unknown, path = ''): Generator<[string, string]> {
  if (typeof o === 'string') yield [path, o];
  else if (Array.isArray(o)) for (const [i, v] of o.entries()) yield* texts(v, `${path}[${i}]`);
  else if (o && typeof o === 'object')
    for (const [k, v] of Object.entries(o)) if (!SKIP.has(k)) yield* texts(v, `${path}.${k}`);
}

test('가이드 본문에 「~요」 끝말이 없다', () => {
  const pages = JSON.parse(readFileSync(new URL('../data/guides/pages.json', import.meta.url), 'utf8')).pages;
  const found: string[] = [];
  for (const p of pages)
    for (const [path, s] of texts(p)) {
      const m = s.match(HAEYO);
      if (m) found.push(`${p.slug}${path}: …${s.slice(Math.max(0, (m.index ?? 0) - 20), (m.index ?? 0) + m[0].length)}`);
    }
  assert.deepEqual(found, []);
});
