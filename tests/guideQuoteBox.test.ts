import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BELOW_BODY_SLUGS,
  guideSrc,
  quoteBoxDefaults,
  quoteBoxHtml,
  quoteBoxPosition,
  relatedGuides,
} from '../scripts/guide-quote-box.mjs';

type Page = { slug: string; h1: string; category?: string; keywords?: string; ctaHref?: string; priceBox?: unknown };
const pages: Page[] = JSON.parse(readFileSync(new URL('../data/guides/pages.json', import.meta.url), 'utf8')).pages;
const bySlug = (slug: string) => {
  const p = pages.find((x) => x.slug === slug);
  assert.ok(p, `가이드 없음: ${slug}`);
  return p;
};

test('주차와 관계없는 6개만 상자를 본문 아래에 둔다 (나머지는 첫 화면)', () => {
  assert.equal(BELOW_BODY_SLUGS.size, 6);
  for (const slug of BELOW_BODY_SLUGS) assert.equal(quoteBoxPosition(bySlug(slug)), 'bottom', slug);
  const top = pages.filter((p) => quoteBoxPosition(p) === 'top');
  assert.equal(top.length, pages.length - 6);
  assert.equal(quoteBoxPosition(bySlug('parking-reservation-how')), 'top');
});

test('2터미널 가이드는 2터미널을 미리 골라 둔다', () => {
  assert.equal(quoteBoxDefaults(bySlug('terminal2-valet')).terminal, 'T2');
  const html = quoteBoxHtml(bySlug('terminal2-valet'), null);
  assert.match(html, /<option value="T2" selected>2터미널<\/option>/);
  assert.doesNotMatch(html, /<option value="T1" selected>/);
});

test('상자는 견적 페이지로 넘어가는 보통 양식이고, 유입 표시를 함께 보낸다', () => {
  const html = quoteBoxHtml(bySlug('parking-reservation-how'), { partners: [{}, {}, {}, {}, {}, {}] });
  assert.match(html, /<form class="quote-form" action="\/quote" method="get" data-quote-box/);
  assert.match(html, /name="in"[^>]*required/);
  assert.match(html, /name="out"[^>]*required/);
  assert.match(html, /<input type="hidden" name="src" value="guide_parking-reservation-how" \/>/);
  assert.match(html, /에어픽 입점 업체 6곳 · 요금은 현장 결제/);
  assert.match(html, /aria-live="polite"/);
});

test('개인정보 칸(이름·연락처·차량번호)은 없다', () => {
  for (const p of pages) {
    const html = quoteBoxHtml(p, null);
    assert.doesNotMatch(html, /name="(name|phone|tel|car|carNumber|plate|email)"/, p.slug);
  }
});

test('금지 표현을 쓰지 않는다', () => {
  const html = quoteBoxHtml(bySlug('airport-parking-fee'), { partners: [{}] });
  assert.doesNotMatch(html, /최저가|1위|최고|보장|100%|인증/);
});

test('유입 표시는 지금 가이드 버튼과 같은 이름 규칙', () => {
  assert.equal(guideSrc('terminal2-valet'), 'guide_terminal2-valet');
  assert.ok(guideSrc('a'.repeat(80)).length <= 40);
});

test('「더 알아보기」는 자기 자신 없이 6개, 매번 같은 결과', () => {
  for (const p of pages) {
    const r = relatedGuides(p, pages, 6);
    assert.equal(r.length, 6, p.slug);
    assert.ok(!r.some((x) => x.slug === p.slug), p.slug);
    assert.equal(new Set(r.map((x) => x.slug)).size, 6, p.slug);
  }
  const a = relatedGuides(bySlug('terminal2-valet'), pages).map((x) => x.slug);
  const b = relatedGuides(bySlug('terminal2-valet'), pages).map((x) => x.slug);
  assert.deepEqual(a, b);
  assert.ok(a.includes('terminal1-valet'));
});
