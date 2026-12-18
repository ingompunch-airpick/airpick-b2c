/**
 * 가이드 「내 일정으로 요금 보기」 상자와 「더 알아보기」 고르기 (2026-12-18, docs/work/guide-redesign-plan.md).
 *
 * - 상자는 보통 입력 양식이다. 스크립트가 없으면 「요금 보기」가 견적 페이지(/quote)로 넘어가 같은 결과를 보여 준다.
 *   스크립트(public/guide-quote.js)가 있으면 페이지를 떠나지 않고 상자 아래에 결과를 그린다.
 * - 칸 이름은 견적 주소·예약 링크와 같다(terminal, parking, in, out, src).
 * - 이름·연락처·차량번호는 받지 않는다.
 */

/** 주차와 직접 관계없는 가이드 — 상자를 본문 아래에 둔다 (대표 결정 12-18) */
export const BELOW_BODY_SLUGS = new Set([
  'esim-beginner',
  'airport-toll',
  'airport-transport-cost',
  'family-trip-transport',
  'airport-arrival-time',
  'smartpass',
]);

/** 결제 안내 — 온라인 결제를 열면 여기 한 곳만 바꾼다 */
export const PAYMENT_LINE = '요금은 현장 결제';

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function quoteBoxPosition(page) {
  return BELOW_BODY_SLUGS.has(page.slug) ? 'bottom' : 'top';
}

function hrefParams(href) {
  const q = String(href || '').split('?')[1] || '';
  return new URLSearchParams(q.split('#')[0]);
}

/** 가이드 주제로 미리 채울 터미널·주차장 — 버튼 주소, 요금 상자 설정 순으로 본다 */
export function quoteBoxDefaults(page) {
  const params = hrefParams(page.ctaHref);
  const box = page.priceBox && typeof page.priceBox === 'object' ? page.priceBox : {};
  let terminal = '';
  const t = params.get('terminal') || box.terminal || '';
  if (t === 'T1' || t === 'T2') terminal = t;
  let parking = '';
  const p = params.get('parking') || box.parking || '';
  if (p === 'indoor' || p === '실내') parking = 'indoor';
  if (p === 'outdoor' || p === '야외') parking = 'outdoor';
  return { terminal, parking };
}

/** 유입 표시 — 지금 가이드 버튼(withGuideSrc)과 똑같은 이름 (guide_<주소>) */
export function guideSrc(slug) {
  return `guide_${slug}`.slice(0, 40);
}

function option(value, label, selected) {
  return `<option value="${esc(value)}"${selected ? ' selected' : ''}>${esc(label)}</option>`;
}

/**
 * 상자 HTML. priceData 가 있으면 입점 업체 수를 실제 값으로 적는다.
 * position: 'top' 은 첫 화면(제목 아래), 'bottom' 은 본문 아래.
 */
export function quoteBoxHtml(page, priceData) {
  const { terminal, parking } = quoteBoxDefaults(page);
  const count = Array.isArray(priceData?.partners) ? priceData.partners.length : 0;
  const trust = `${count ? `에어픽 입점 업체 ${count}곳` : '에어픽 입점 업체'} · ${PAYMENT_LINE}`;
  const position = quoteBoxPosition(page);
  return `      <section class="section quote-box" id="quote-box" data-position="${position}" aria-labelledby="quote-box-title">
        <h2 id="quote-box-title">내 일정으로 요금 보기</h2>
        <form class="quote-form" action="/quote" method="get" data-quote-box novalidate>
          <div class="quote-grid">
            <label>터미널
              <select name="terminal">${option('T1', '1터미널', terminal !== 'T2')}${option('T2', '2터미널', terminal === 'T2')}</select>
            </label>
            <label>주차장
              <select name="parking">${option('', '실내·야외 모두', !parking)}${option('indoor', '실내', parking === 'indoor')}${option('outdoor', '야외', parking === 'outdoor')}</select>
            </label>
            <label class="wide">차 맡기는 때
              <input type="datetime-local" name="in" required step="600" />
            </label>
            <label class="wide">차 찾는 때
              <input type="datetime-local" name="out" required step="600" />
            </label>
          </div>
          <input type="hidden" name="src" value="${esc(guideSrc(page.slug))}" />
          <p class="quote-error" role="alert" hidden></p>
          <button class="cta quote-submit" type="submit">요금 보기</button>
          <p class="muted quote-trust">${esc(trust)}</p>
        </form>
        <div class="quote-results" aria-live="polite"></div>
      </section>`;
}

function tokens(text) {
  return new Set(String(text || '').match(/[가-힣A-Za-z0-9]{2,}/g) || []);
}

/**
 * 「더 알아보기」 — 제목·검색어가 많이 겹치고 같은 분류인 가이드 max 개.
 * 「인천공항」「주차대행」처럼 거의 모든 가이드에 있는 말은 세지 않는다.
 * 같은 점수면 pages.json 순서를 따른다(빌드마다 같은 결과).
 */
export function relatedGuides(page, publishedPages, max = 6) {
  const toks = new Map(publishedPages.map((p) => [p.slug, tokens(`${p.h1} ${p.keywords || ''}`)]));
  const df = new Map();
  for (const set of toks.values()) for (const t of set) df.set(t, (df.get(t) || 0) + 1);
  const common = Math.max(3, Math.floor(publishedPages.length * 0.3));
  const mine = toks.get(page.slug) || tokens(`${page.h1} ${page.keywords || ''}`);
  const scored = publishedPages
    .filter((p) => p.slug !== page.slug)
    .map((p, index) => {
      let overlap = 0;
      for (const t of toks.get(p.slug) || []) if (mine.has(t) && (df.get(t) || 0) <= common) overlap += 1;
      const sameCategory = p.category && p.category === page.category ? 2 : 0;
      return { p, index, score: sameCategory + overlap };
    })
    .sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.slice(0, max).map((s) => s.p);
}
