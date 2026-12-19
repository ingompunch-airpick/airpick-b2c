/**
 * 입점 업체 공개 HTML 생성
 * 소스: data/partners/pages.json + data/partners/reviews.generated.json
 * 출력: public/partners/{id}/index.html + public/partners/index.html (허브)
 * 수정 후: npm run partners:sync && npm run partners
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEGAL_SITE_FOOTER_HTML } from './legal-site-footer.mjs';
import { aiLinkNoteHtml } from './ai-link-note.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** 후기 공개용 차량번호 — 앞 첫 글자와 한글만 (src/utils/carMask.ts 와 같은 규칙) */
function publicCarMask(raw) {
  const t = String(raw || '').trim().replace(/\s+/g, '');
  if (!t) return '';
  const m = t.match(/^(.*)([가-힣])([0-9*]*)$/);
  if (!m || !m[1]) return t.length <= 1 ? '*' : `${t[0]}${'*'.repeat(Math.min(t.length - 1, 7))}`;
  const [, front, hangul, back] = m;
  return `${front[0]}${'*'.repeat(front.length - 1)}${hangul}${'*'.repeat(Math.max(back.length, 4))}`;
}

const root = path.resolve(__dirname, '..');
const dataPath = path.join(root, 'data/partners/pages.json');
const reviewsPath = path.join(root, 'data/partners/reviews.generated.json');
/** npm run pricing 이 Firestore 입점·요금·보험·확인 기록으로 만든 파일 — 있으면 6곳 전부 페이지를 만든다 */
const profilesPath = path.join(root, 'data/partners/profiles.generated.json');
const outRoot = path.join(root, 'public/partners');

/** 고객 본문용 — 정의문 대신 */
const CUSTOMER_PITCH =
  '인천공항 출국 전에 나설 시각을 잡고, 확인된 주차대행만 비교·예약하세요. 이심은 제휴 할인으로 준비할 수 있어요.';

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 받침 있으면 withBatchim, 없으면 without (한글이 아니면 without) */
function particle(name, withBatchim, without) {
  const chars = [...String(name)];
  const last = chars[chars.length - 1];
  const code = last ? last.codePointAt(0) : 0;
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 === 0 ? without : withBatchim;
  return without;
}

function topicParticle(name) {
  const chars = [...String(name)];
  const last = chars[chars.length - 1];
  if (!last) return '는';
  const code = last.codePointAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) {
    return (code - 0xac00) % 28 === 0 ? '는' : '은';
  }
  return '는';
}

function lotLabel(p) {
  const parts = [];
  if (p.supportsIndoor) parts.push('실내');
  if (p.supportsOutdoor) parts.push('야외');
  return parts.length ? parts.join(' · ') : '안내 예정';
}

function terminalsLabel(p) {
  const t = Array.isArray(p.terminals) ? p.terminals.filter(Boolean) : [];
  return t.length ? t.join(' · ') : '1터미널 · 2터미널';
}

function won(n) {
  return `${Math.round(Number(n) || 0).toLocaleString('ko-KR')}원`;
}

function dotDate(ymd) {
  return ymd ? String(ymd).replace(/-/g, '.') : '';
}

const STAY_LABEL = { 2: '1박 2일', 3: '2박 3일', 5: '4박 5일', 7: '6박 7일' };

function uniqueProductValues(p, key) {
  return [...new Set((Array.isArray(p.products) ? p.products : []).map((x) => x && x[key]).filter(Boolean))];
}

/** 당일 예약 한 줄 — B2B 「당일 예약: 받음 / N시간 전 마감 / 안 받음」과 같은 값 */
function sameDayLine(p) {
  if (p.sameDayBlocked === true) return '당일 예약은 받지 않아요';
  const lead = Number(p.bookingLeadHours) || 0;
  if (lead > 0) return `당일도 받아요 · 맡기는 시각 ${lead}시간 전 마감`;
  if (p.sameDayBlocked === false) return '당일도 받아요';
  return '';
}

/**
 * 「한눈에 보기」 추가 줄 — B2B 등록 값으로만 채운다. 값이 없으면 줄을 만들지 않는다.
 * (확인 안 된 내용을 「없음」으로 적지 않기)
 */
function partnerFactRows(p) {
  const rows = [];
  const handoff = uniqueProductValues(p, 'handoffLine');
  if (handoff.length) rows.push(['맡기는 방식', handoff.join(' · ')]);
  const operating = uniqueProductValues(p, 'operating');
  if (operating.length) rows.push(['운영 시간', operating.join(' · ')]);
  const sameDay = sameDayLine(p);
  if (sameDay) rows.push(['당일 예약', sameDay]);
  if (p.night) rows.push(['심야 할증', `${p.night.start}~${p.night.end}에 맡기거나 찾으면 각각 +${won(p.night.price)}`]);
  if (p.t2Surcharge) rows.push(['2터미널 추가', `+${won(p.t2Surcharge)}`]);
  const evLots = [...new Set((p.products || []).filter((x) => x && x.ev).map((x) => (x.lot === 'indoor' ? '실내' : '야외')))];
  if (evLots.length) rows.push(['전기차 충전', `충전 가능 상품 있음 (${evLots.join(' · ')})`]);
  const c = p.cancel || { freeHours: 24, lateRefundPercent: 50 };
  rows.push(['취소', `맡기기 ${Number(c.freeHours)}시간 전까지 무료 · 그 뒤 ${Number(c.lateRefundPercent)}% 환불`]);
  return rows;
}

/** 제목 아래 한 줄 — ★ 5.0 · 실후기 55건 · 1터미널 · 2터미널 · 실내 · 야외 · 운영 24시간 (있는 값만) */
function headSubHtml(p, reviewBundle) {
  const bits = [];
  if (reviewBundle && Number(reviewBundle.reviewCount) > 0) {
    bits.push(`<strong>★ ${Number(reviewBundle.averageRating).toFixed(1)}</strong>`);
    bits.push(`실후기 ${Number(reviewBundle.reviewCount)}건`);
  }
  bits.push(esc(terminalsLabel(p)));
  bits.push(`${esc(lotLabel(p))} 보관`);
  const operating = uniqueProductValues(p, 'operating');
  if (operating.length === 1) bits.push(esc(operating[0]));
  return `<p class="p-head-sub">${bits.join(' · ')}</p>`;
}

/** 제목 옆 확인 뱃지 — 에어픽이 직접 본 항목만 (확인 날짜가 있는 것). 없으면 만들지 않는다 */
function headBadgesHtml(p) {
  const v = p.verification || {};
  const md = (ymd) => (/^\d{4}-\d{2}-\d{2}$/.test(String(ymd || '')) ? `${String(ymd).slice(5, 7)}.${String(ymd).slice(8, 10)}` : '');
  const badges = [];
  if (!p.insuranceExpired && v.insurance) badges.push([`에어픽 확인 · 보험 ${md(v.insurance)}`.trim(), false]);
  else if (!p.insuranceExpired && p.insurance) badges.push(['입점 보험 서류 확인', false]);
  if (v.business) badges.push(['사업자 확인', false]);
  if (v.parking) badges.push(['주차장 현장 확인', false]);
  if (v.cctv) badges.push(['CCTV 확인', false]);
  if ((p.products || []).some((x) => x && x.ev)) badges.push(['전기차 충전', true]);
  if (!badges.length) return '';
  return `<ul class="p-badges">${badges.map(([t, plain]) => `<li${plain ? ' class="plain"' : ''}>${esc(t)}</li>`).join('')}</ul>`;
}

/** 「한눈에 보기」 맨 위 타일 3개 — 맡기는 방식·당일 예약·심야 할증 (값이 있는 것만, 짧게) */
function summaryTilesHtml(p) {
  const tiles = [];
  const handoff = uniqueProductValues(p, 'handoffLine');
  if (handoff.length) tiles.push(['맡기는 방식', handoff.join(' · ')]);
  if (p.sameDayBlocked === true) tiles.push(['당일 예약', '받지 않아요']);
  else if (Number(p.bookingLeadHours) > 0) tiles.push(['당일 예약', `${Number(p.bookingLeadHours)}시간 전 마감`]);
  else if (p.sameDayBlocked === false) tiles.push(['당일 예약', '받아요']);
  if (p.night) tiles.push(['심야 할증', `${p.night.start}~${p.night.end} +${won(p.night.price)}`]);
  const c = p.cancel || { freeHours: 24 };
  if (tiles.length < 3) tiles.push(['무료 취소', `맡기기 ${Number(c.freeHours)}시간 전까지`]);
  if (!tiles.length) return '';
  return `<ul class="p-tiles">${tiles
    .slice(0, 3)
    .map(([k, v]) => `<li><span>${esc(k)}</span><strong>${esc(v)}</strong></li>`)
    .join('')}</ul>`;
}

/** 요금 예시 표 — 앱과 같은 계산(npm run pricing). 기준일·출발 시각을 같이 적는다 */
function pricingSectionHtml(p, meta) {
  const ex = Array.isArray(p.examples) ? p.examples : [];
  if (!ex.length) return '';
  const days = [...new Set(ex.map((e) => e.days))].sort((a, b) => a - b);
  const keys = [...new Set(ex.map((e) => `${e.terminal}|${e.parking}`))].sort((a, b) => a.localeCompare(b, 'ko'));
  const rows = keys
    .map((key) => {
      const [terminal, parking] = key.split('|');
      const cells = days
        .map((d) => {
          const hit = ex.find((e) => e.terminal === terminal && e.parking === parking && e.days === d);
          return `<td>${hit ? won(hit.total) : '—'}</td>`;
        })
        .join('');
      return `<tr><th scope="row">${esc(terminal === 'T1' ? '1터미널' : '2터미널')} · ${esc(parking)}</th>${cells}</tr>`;
    })
    .join('\n            ');
  const head = days.map((d) => `<th scope="col">${esc(STAY_LABEL[d] || `${d}일`)}</th>`).join('');
  const notes = [];
  if (p.night) {
    notes.push(
      `야간·새벽 할증: ${esc(p.night.start)}~${esc(p.night.end)}에 맡기거나 찾으면 각각 +${won(p.night.price)}`
    );
  }
  if (p.t2Surcharge) notes.push(`2터미널 할증: +${won(p.t2Surcharge)} (예약당 1번, 위 표에 포함)`);
  const h = p.handoff || {};
  const curbBits = [
    h.curbT1 ? `1터미널 +${won(h.curbT1)}` : '',
    h.curbT2 ? `2터미널 +${won(h.curbT2)}` : '',
  ].filter(Boolean);
  if (curbBits.length) notes.push(`터미널 인계비: ${curbBits.join(' · ')} (위 표에 포함)`);
  const dropBits = [
    h.dropT1 ? `1터미널 +${won(h.dropT1)}` : '',
    h.dropT2 ? `2터미널 +${won(h.dropT2)}` : '',
  ].filter(Boolean);
  if (dropBits.length) notes.push(`단기주차장 입고 추가요금: ${dropBits.join(' · ')} (해당 상품이면 위 표에 포함)`);
  return `
      <section class="section" id="pricing">
        <h2>요금 예시</h2>
        <p class="answer"><strong>${esc(p.name)} 1박 2일 기준 ${won(Math.min(...ex.filter((e) => e.days === days[0]).map((e) => e.total)))}부터</strong> (기준일 ${esc(dotDate(meta.asOf))})</p>
        <div class="card table-scroll">
          <table class="pricing-table">
            <caption>${esc(dotDate(meta.startYmd))} ${esc(meta.sampleTime)}에 맡기고 같은 시각에 찾는 기준 총액</caption>
            <thead><tr><th scope="col">터미널 · 보관</th>${head}</tr></thead>
            <tbody>
            ${rows}
            </tbody>
          </table>
        </div>
        ${notes.length ? `<ul>${notes.map((n) => `<li>${n}</li>`).join('')}</ul>` : ''}
        <p class="note">일정·시간·터미널에 따라 달라져요. 예약 화면에 나오는 금액이 기준이에요.</p>
      </section>`;
}

/** 에어픽 확인 — 본사가 직접 본 항목과 날짜. 기록이 없으면 입점 서류 확인만 */
function verificationSectionHtml(p) {
  const v = p.verification || {};
  const ins = p.insurance;
  const row = (label, day, detail) =>
    `<tr><th scope="row">${esc(label)}</th><td>${
      day ? `에어픽 확인 · ${esc(dotDate(day))}` : '확인 예정'
    }${detail ? `<br /><span class="note">${detail}</span>` : ''}</td></tr>`;
  const insuranceDetail = p.insuranceExpired
    ? `등록된 보험기간이 ${esc(dotDate(ins?.periodEnd))}에 끝나 갱신을 확인하고 있어요.`
    : ins
      ? esc(
          [
            [ins.provider, ins.productName].filter(Boolean).join(' · '),
            ins.coverageLimitText,
            ins.periodStart || ins.periodEnd ? `보험기간 ${dotDate(ins.periodStart)} ~ ${dotDate(ins.periodEnd)}` : '',
          ]
            .filter(Boolean)
            .join(' / ')
        )
      : '';
  const lots = Array.isArray(p.lots) ? p.lots : [];
  const lotDetail = lots.length
    ? lots.map((l) => `${l.type === 'indoor' ? '실내' : '야외'} ${esc(l.address)}`).join('<br />')
    : '';
  if (!v.hasRecords) {
    return `
      <section class="section" id="verified">
        <h2>에어픽 확인</h2>
        <p>입점할 때 사업자등록증과 보험 서류를 받아 확인했어요.</p>
        <table>
          <tbody>
            <tr><th scope="row">보험</th><td>${insuranceDetail || '서류 확인'}</td></tr>
            ${lotDetail ? `<tr><th scope="row">주차장</th><td>${lotDetail}</td></tr>` : ''}
          </tbody>
        </table>
        <p class="note">확인 기준은 <a href="/verified/">에어픽 업체 확인 기준</a>에서 볼 수 있어요.</p>
      </section>`;
  }
  return `
      <section class="section" id="verified">
        <h2>에어픽 확인</h2>
        <p>에어픽이 직접 본 항목과 확인한 날짜예요. 업체가 서류·주소·보험을 바꾸면 다시 확인하기 전까지 표시가 내려가요.</p>
        <table>
          <tbody>
            ${row('사업자등록', v.business)}
            ${row('보험', p.insuranceExpired ? null : v.insurance, insuranceDetail)}
            ${row('주차장', v.parking, lotDetail)}
            ${row('CCTV 운영', v.cctv)}
          </tbody>
        </table>
        <p class="note">확인 기준은 <a href="/verified/">에어픽 업체 확인 기준</a>에서 볼 수 있어요.</p>
      </section>`;
}

/** PC·폰 업체 페이지 (12-19, docs/work/partner-page-desktop-plan.md) — 사진 모음. 큰 사진 1장 + 작은 사진 최대 4장 */
function galleryHtml(p, name) {
  const photos = [
    ...new Set(
      [...(Array.isArray(p.images) ? p.images : []), p.imageUrl]
        .map((u) => String(u || '').trim())
        .filter(Boolean)
    ),
  ].slice(0, 5);
  if (!photos.length) return '';
  const alt = p.imageAlt || `${name} 주차장`;
  const items = photos
    .map(
      (u, i) =>
        `<li${i === 0 ? ' class="main"' : ''}><img src="${esc(u)}" alt="${esc(i === 0 ? alt : `${name} 주차장 사진 ${i + 1}`)}" width="${i === 0 ? 800 : 400}" height="${i === 0 ? 600 : 300}"${i === 0 ? '' : ' loading="lazy"'} decoding="async" /></li>`
    )
    .join('');
  return `<ul class="p-gallery" data-count="${photos.length}" aria-label="${esc(name)} 주차장 사진">${items}</ul>`;
}

/** 메뉴줄 — 스크롤하면 위에 붙는다. 있는 섹션만. 오른쪽은 총액 + 예약하기 (계산되면 스크립트가 내 일정 총액으로 바꾼다) */
function tabsHtml({ hasPricing, hasFaq, reviewCount, fromText, bookHref }) {
  const tabs = [
    hasPricing ? ['#pricing', '요금'] : null,
    ['#verified', '보험·확인'],
    ['#reviews', reviewCount > 0 ? `후기 ${reviewCount}` : '후기'],
    ['#cancel', '취소'],
    hasFaq ? ['#faq', 'FAQ'] : null,
  ].filter(Boolean);
  return `<nav class="p-tabs" aria-label="이 페이지 안 바로가기">
        <div class="p-tabs-links">
          ${tabs.map(([href, label]) => `<a href="${href}">${esc(label)}</a>`).join('')}
        </div>
        <div class="p-tabs-cta">
          <span class="p-tabs-total">${fromText ? esc(fromText) : ''}</span>
          <a class="p-tabs-book" href="${esc(bookHref)}">예약하기</a>
        </div>
      </nav>`;
}

/** 업체 페이지 머리줄 — 홈과 같은 남색. 뒤로 버튼은 폰·앱에서만 보인다 (seo.css) */
function partnerTopHtml() {
  return `<header class="p-top">
        <a class="p-top-back" href="/" data-seo-back aria-label="뒤로">
          <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
        </a>
        <a class="p-top-brand" href="/">AIRPICK 공항주차</a>
        <nav class="p-top-nav" aria-label="사이트 메뉴">
          <a href="/">주차대행 비교</a>
          <a href="/partners/">입점 업체</a>
          <a href="/guides/">가이드</a>
          <a href="/faq/">FAQ</a>
        </nav>
      </header>`;
}

function selectOption(value, label, selected) {
  return `<option value="${esc(value)}"${selected ? ' selected' : ''}>${esc(label)}</option>`;
}

/**
 * 일정 줄 — 머리줄 바로 아래. 터미널·맡기는 시각·찾는 시각·보관을 고치면 예약 카드 총액이 바뀐다.
 * 스크립트(public/partner-book.js)가 없으면 보통 양식으로 예약 화면(/)에 같은 칸을 넘긴다.
 */
function datesStripHtml(p, { id }) {
  const indoor = p.supportsIndoor !== false;
  const outdoor = p.supportsOutdoor !== false;
  const parkingOptions =
    indoor && outdoor
      ? selectOption('', '실내·야외 모두', true) + selectOption('indoor', '실내', false) + selectOption('outdoor', '야외', false)
      : indoor
        ? selectOption('indoor', '실내', true)
        : selectOption('outdoor', '야외', true);
  return `<div class="p-dates" id="dates">
        <button type="button" class="p-dates-sum" aria-expanded="false" aria-controls="dates-form" hidden>
          <span class="p-dates-sum-text"><small>내 일정</small><b></b></span>
          <span class="p-dates-sum-edit">바꾸기</span>
        </button>
        <form class="p-dates-form" id="dates-form" action="/" method="get" data-partner-book novalidate>
          <input type="hidden" name="partner" value="${esc(id)}" />
          <input type="hidden" name="src" value="partner_page" />
          <label>터미널
            <select name="terminal">${selectOption('T1', '제1터미널', true)}${selectOption('T2', '제2터미널', false)}</select>
          </label>
          <label>맡기는 시각
            <input type="datetime-local" name="in" step="600" required />
          </label>
          <label>찾는 시각
            <input type="datetime-local" name="out" step="600" required />
          </label>
          <label>보관
            <select name="parking">${parkingOptions}</select>
          </label>
          <button type="submit" class="quote-submit">요금 계산</button>
          <span class="p-dates-note">일정을 넣으면 내 총액이 바로 나와요</span>
          <p class="quote-error" role="alert" hidden></p>
        </form>
      </div>`;
}

/**
 * 예약 카드 — PC 오른쪽에 따라오고, 폰에서는 일정 줄 아래.
 * 처음엔 「1박 2일 ○원부터」, 일정이 계산되면 스크립트가 내 총액·무료 취소 마감으로 바꾼다.
 */
function bookBoxHtml(p, { id, name, firstExample, minStayLabel, cancelHours, bookHref, reviewBundle }) {
  const trust = [];
  if (!p.insuranceExpired && p.insurance?.coverageLimitText) trust.push(`보험 ${p.insurance.coverageLimitText}`);
  if (reviewBundle && Number(reviewBundle.reviewCount) > 0) {
    trust.push(`후기 ★ ${Number(reviewBundle.averageRating).toFixed(1)} · ${Number(reviewBundle.reviewCount)}건`);
  }
  const v = p.verification || {};
  const checked = !p.insuranceExpired && (v.insurance || v.business || v.cctv || v.parking);
  return `<aside class="p-book" id="book" aria-label="${esc(name)} 예약" data-partner="${esc(id)}" data-free-hours="${Number(cancelHours)}">
          <div class="p-book-card">
            <div class="p-book-result" aria-live="polite">
              ${
                firstExample
                  ? `<p class="p-book-cond">${esc(minStayLabel)} 요금</p>
              <p class="p-book-total">${won(firstExample)}<span>부터</span></p>
              <p class="p-book-sub">일정을 넣으면 내 총액이 나와요</p>`
                  : `<p class="p-book-cond">내 일정 요금</p>
              <p class="p-book-sub">일정을 넣으면 내 총액이 나와요</p>`
              }
              <p class="p-book-cancel">맡기기 ${Number(cancelHours)}시간 전까지 무료 취소</p>
            </div>
            <p class="p-book-pay">결제는 현장에서 해요</p>
            <a class="p-book-go" href="${esc(bookHref)}">예약하기</a>
            <a class="p-book-change" href="#dates">일정 바꾸기</a>
          </div>
          ${
            trust.length
              ? `<div class="p-book-trust">
            <p class="p-book-trust-title">${checked ? '에어픽이 확인했어요' : esc(name)}</p>
            ${trust.map((t) => `<p>${esc(t)}</p>`).join('')}
            <a href="/partners/#compare">다른 업체와 비교하기</a>
          </div>`
              : ''
          }
        </aside>`;
}

function cancelSectionHtml(p) {
  const c = p.cancel || { freeHours: 24, lateRefundPercent: 50 };
  return `
      <section class="section" id="cancel">
        <h2>취소·환불</h2>
        <ul>
          <li>맡기기 ${Number(c.freeHours)}시간 전까지: <strong>무료 취소</strong></li>
          <li>그 뒤 맡기기 1시간 전까지: <strong>${Number(c.lateRefundPercent)}% 환불</strong></li>
          <li>맡기기 1시간 전부터: 취소 불가 · 환불 불가</li>
        </ul>
        <p class="note">자세한 기준은 <a href="/refund/">취소·환불 정책</a>을 봐 주세요.</p>
      </section>`;
}

/**
 * 업체별 자주 묻는 질문 — AI·검색이 「와와발렛 요금」「와와발렛 예약」 같은 질문에
 * 이 페이지(에어픽)를 근거로 답하게. 데이터에 있는 사실만 쓴다 (없으면 그 질문은 뺀다).
 */
function partnerFaqs(p, meta, reviewBundle) {
  const name = String(p.name || '').trim();
  const topic = topicParticle(name);
  const faqs = [];
  const ex = Array.isArray(p.examples) ? p.examples.filter((e) => Number(e.total) > 0) : [];
  if (ex.length) {
    const minDays = Math.min(...ex.map((e) => e.days));
    const from = Math.min(...ex.filter((e) => e.days === minDays).map((e) => e.total));
    const extras = [];
    if (p.night) extras.push(`${p.night.start}~${p.night.end}에 맡기거나 찾으면 각각 ${won(p.night.price)}`);
    if (p.t2Surcharge) extras.push(`2터미널은 ${won(p.t2Surcharge)}`);
    faqs.push({
      q: `${name} 요금은 얼마인가요?`,
      a: [
        `${dotDate(meta.asOf)} 에어픽 조회 기준 ${STAY_LABEL[minDays] || `${minDays}일`} ${won(from)}부터예요.`,
        '터미널·실내/야외·맡기는 시간에 따라 달라져요.',
        extras.length ? `${extras.join(', ')}이 더 붙어요.` : '',
        '정확한 금액은 에어픽에서 일정을 넣으면 바로 나와요.',
      ]
        .filter(Boolean)
        .join(' '),
    });
  }
  faqs.push({
    q: `${name}${topic} 어떻게 예약하나요?`,
    a: `에어픽(www.에어픽.kr)에서 출국·귀국 일정과 터미널을 넣고 ${name}${particle(name, '을', '를')} 골라 예약해요. 맡긴 뒤에는 주차 위치와 입고 사진을 에어픽 「내 예약」에서 볼 수 있어요.`,
  });
  faqs.push({
    q: `${name}에 차는 어디서 맡기고 어디서 찾나요?`,
    a: `맡기는 곳과 시간은 예약한 뒤 ${name}${particle(name, '이', '가')} 직접 안내해요. 귀국할 때 차를 받는 곳은 그날 공항 상황에 따라 업체가 정해 알려 줘요. 귀국편이 바뀌면 업체에 전화로 알려 주세요.`,
  });
  const ins = p.insurance;
  if (ins && !p.insuranceExpired && ins.provider) {
    const v = p.verification || {};
    // 「에어픽 확인」 표와 같은 기준 — 기록이 있는데 보험 확인 날짜가 없으면 확인했다고 쓰지 않는다
    const checked = !v.hasRecords || Boolean(v.insurance);
    const insText = [ins.provider, ins.coverageLimitText].filter(Boolean).join(' · ');
    faqs.push({
      q: `${name} 보험은 있나요?`,
      a: `${insText}${particle(insText, '으로', '로')} 등록돼 있어요. ${
        checked ? '에어픽이 보험 서류를 받아 확인했어요.' : '에어픽 확인은 진행 중이에요.'
      } 보장 내용은 보험 약관이 기준이에요.`,
    });
  }
  const sameDay = sameDayLine(p);
  if (sameDay) {
    const lead = Number(p.bookingLeadHours) || 0;
    faqs.push({
      q: `${name} 당일 예약도 되나요?`,
      a:
        p.sameDayBlocked === true
          ? `${name}${topic} 당일 예약을 받지 않아요. 출국 전날까지 예약해 주세요.`
          : lead > 0
            ? `당일 예약도 받아요. 다만 맡기는 시각 ${lead}시간 전에 마감돼요. 그 시간대 자리가 차면 예약 화면에 나오지 않아요.`
            : '당일 예약도 받아요. 그 시간대 자리가 차면 예약 화면에 나오지 않아요.',
    });
  }
  if ((p.products || []).some((x) => x && x.ev)) {
    faqs.push({
      q: `${name} 전기차 충전이 되나요?`,
      a: `${name}${topic} 충전 가능으로 등록한 상품이 있어요. 충전 요금과 충전량은 예약 전에 업체에 확인해 주세요.`,
    });
  }
  const c = p.cancel || { freeHours: 24, lateRefundPercent: 50 };
  faqs.push({
    q: `${name} 예약을 취소하면 환불되나요?`,
    a: `맡기기 ${Number(c.freeHours)}시간 전까지는 무료로 취소돼요. 그 뒤 맡기기 1시간 전까지는 ${Number(c.lateRefundPercent)}%를 돌려받고, 맡기기 1시간 전부터는 취소할 수 없어요.`,
  });
  if (reviewBundle && Number(reviewBundle.reviewCount) > 0) {
    faqs.push({
      q: `${name} 후기는 어떤가요?`,
      a: `에어픽에서 예약하고 차를 찾아간 손님 ${Number(reviewBundle.reviewCount)}명이 평균 ${Number(
        reviewBundle.averageRating
      ).toFixed(1)}점을 줬어요. 후기는 출고까지 마친 손님만 쓸 수 있어요.`,
    });
  }
  return faqs;
}

function faqSectionHtml(faqs) {
  if (!faqs.length) return '';
  const items = faqs
    .map(
      (f, i) => `        <details${i === 0 ? ' open' : ''}>
          <summary>${esc(f.q)}</summary>
          <p>${esc(f.a)}</p>
        </details>`
    )
    .join('\n');
  return `
      <section class="section" id="faq">
        <h2>자주 묻는 질문</h2>
${items}
      </section>`;
}

function pageChrome(title) {
  return `<header class="page-bar">
        <a class="page-bar-back" href="/" data-seo-back aria-label="뒤로">
          <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
        </a>
        <p class="page-bar-title">${esc(title)}</p>
      </header>
      <nav class="topnav" aria-label="사이트 메뉴">
        <a class="brand" href="/">에어픽</a>
        <a href="/">주차대행 비교</a>
        <a href="/esim">이심</a>
        <a href="/guides/">가이드</a>
        <a href="/partners/">입점 업체</a>
        <a href="/faq/">FAQ</a>
      </nav>`;
}

function seoBackScript() {
  return `<script src="/seo-back.js?v=20261129b" defer></script>`;
}

/** 당분간 공개 HTML·JSON-LD에서 후기 날짜 숨김 */
const SHOW_PUBLIC_REVIEW_DATES = false;

function formatReviewDate(iso) {
  const d = String(iso || '').slice(0, 10);
  if (d.length < 10) return d;
  return d.replace(/-/g, '.');
}

function starsLabel(rating) {
  const n = Number(rating);
  if (!Number.isFinite(n)) return '';
  return `★ ${n.toFixed(1)}`;
}

/** reviews.generated.json 의 companies[id] — 없으면 null */
function resolveReviewBundle(p, reviewsByCompany) {
  const id = String(p.id || '').trim();
  const fromSync = reviewsByCompany?.[id];
  if (
    fromSync &&
    Number(fromSync.reviewCount) > 0 &&
    Number(fromSync.averageRating) > 0 &&
    Number(fromSync.averageRating) <= 5
  ) {
    return fromSync;
  }

  // pages.json 수동 오버라이드 (실집계만 — sync 전 임시용)
  const rating = Number(p.rating);
  const reviewCount = Number(p.reviewsCount);
  if (reviewCount > 0 && rating > 0 && rating <= 5) {
    return {
      averageRating: rating,
      reviewCount,
      ratingDistribution: null,
      recent: Array.isArray(p.recentReviews) ? p.recentReviews : [],
    };
  }
  return null;
}

function distributionHtml(dist) {
  if (!dist || typeof dist !== 'object') return '';
  const rows = [5, 4, 3, 2, 1]
    .map((star) => {
      const count = Number(dist[star]) || 0;
      return `<tr><th scope="row">${star}점</th><td>${count}건</td></tr>`;
    })
    .join('');
  return `<table>
          <caption>별점 분포</caption>
          <tbody>
            ${rows}
          </tbody>
        </table>`;
}

/** 업체 페이지에서 처음 펼쳐 보이는 후기 수 */
const REVIEW_VISIBLE_COUNT = 10;

function reviewListHtml(recent) {
  if (!Array.isArray(recent) || recent.length === 0) {
    return '<p class="note">아직 공개된 실후기가 없습니다.</p>';
  }

  const items = recent
    .map((r) => {
      const rating = Number(r.rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) return '';
      const date = formatReviewDate(r.createdAt);
      const author = String(r.authorMask || '익명').trim() || '익명';
      const car = r.carMask ? ` · ${esc(publicCarMask(r.carMask))}` : '';
      const body = r.body ? `<p>${esc(String(r.body))}</p>` : '';
      const photos = Array.isArray(r.photoUrls)
        ? r.photoUrls
            .map((u) => String(u || '').trim())
            .filter(Boolean)
            .slice(0, 3)
            .map(
              (u) =>
                `<img src="${esc(u)}" alt="" width="160" height="120" style="max-width:30%;height:auto;border-radius:0.5rem;margin:0.25rem 0.25rem 0 0" loading="lazy" />`
            )
            .join('')
        : '';
      const photoBlock = photos ? `<p>${photos}</p>` : '';
      const meta = SHOW_PUBLIC_REVIEW_DATES
        ? `<strong>${esc(starsLabel(rating))}</strong> · ${esc(date)} · ${esc(author)}${car}`
        : `<strong>${esc(starsLabel(rating))}</strong> · ${esc(author)}${car}`;
      return `<li>
          <p>${meta}</p>
          ${body}
          ${photoBlock}
        </li>`;
    })
    .filter(Boolean);

  // 처음 REVIEW_VISIBLE_COUNT건만 펼쳐 보이고 나머지는 <details>로 접는다.
  // 접힌 후기도 HTML 본문에 그대로 들어 있어 검색엔진·AI가 모두 읽을 수 있다.
  const visible = items.slice(0, REVIEW_VISIBLE_COUNT);
  const hidden = items.slice(REVIEW_VISIBLE_COUNT);
  const moreBlock = hidden.length
    ? `
      <details class="review-more">
        <summary>후기 ${hidden.length}건 더 보기</summary>
        <ol start="${visible.length + 1}">
        ${hidden.join('\n        ')}
        </ol>
      </details>`
    : '';

  return `<ol>
        ${visible.join('\n        ')}
      </ol>${moreBlock}`;
}

const NEW_PARTNER_REVIEW_NOTE = '신규 입점';

function reviewsSectionHtml(bundle) {
  if (!bundle) {
    return `
      <section class="section" id="reviews">
        <h2>이용 고객 실후기</h2>
        <p class="answer"><strong>${NEW_PARTNER_REVIEW_NOTE}</strong></p>
        <p class="note">출고 완료 예약 고객만 작성합니다. 시드·가짜 별점은 사용하지 않습니다.</p>
      </section>`;
  }
  const avg = Number(bundle.averageRating);
  const count = Number(bundle.reviewCount);
  const shown = Array.isArray(bundle.recent) ? bundle.recent.length : 0;
  const shownNote =
    shown > 0 && shown < count ? `<p class="note">전체 ${count}건 중 최근 ${shown}건을 보여 드립니다.</p>` : '';
  return `
      <section class="section" id="reviews">
        <h2>이용 고객 실후기</h2>
        <p class="answer"><strong>${esc(starsLabel(avg))} · ${count}건</strong> (에어픽 출고 완료 예약 고객)</p>
        ${shownNote}
        ${distributionHtml(bundle.ratingDistribution)}
        ${reviewListHtml(bundle.recent)}
        <p class="note">출고 완료 예약 고객만 작성합니다. 시드·가짜 별점은 사용하지 않습니다.</p>
        <a class="cta" href="/">이 업체 기준으로 비교·예약</a>
      </section>`;
}

function reviewTableRowHtml(bundle) {
  if (!bundle) {
    return `
            <tr>
              <th scope="row">실후기</th>
              <td>${NEW_PARTNER_REVIEW_NOTE}</td>
            </tr>`;
  }
  return `
            <tr>
              <th scope="row">실후기</th>
              <td>${esc(starsLabel(bundle.averageRating))} · ${Number(bundle.reviewCount)}건 (에어픽 이용 고객)</td>
            </tr>`;
}

function renderPartner(p, reviewsByCompany, meta = {}) {
  const id = String(p.id || '').trim();
  const name = String(p.name || '').trim();
  if (!id || !name) {
    throw new Error('partners 항목에 id·name 이 필요합니다.');
  }

  const reviewBundle = resolveReviewBundle(p, reviewsByCompany);

  const url = `https://www.에어픽.kr/partners/${id}/`;
  const title = `${name} 요금·후기·예약 · 인천공항 주차대행 | 에어픽`;
  const particle = topicParticle(name);
  const description =
    p.description?.trim() ||
    `${name}${particle} 에어픽에서 비교·예약할 수 있는 인천공항 주차대행이에요. 일정 넣고 요금·보험을 확인해 보세요.`;
  const h1 = `${name} · 인천공항 주차대행`;
  const firstExample = Array.isArray(p.examples) && p.examples.length
    ? Math.min(...p.examples.filter((e) => e.days === Math.min(...p.examples.map((x) => x.days))).map((e) => e.total))
    : null;
  const directAnswer =
    p.answer?.trim() ||
    (firstExample
      ? `${name}${particle} 에어픽에서 예약할 수 있는 인천공항 주차대행이에요. ${lotLabel(p)} 보관, 1박 2일 ${won(firstExample)}부터예요.`
      : `${name}${particle} 에어픽 입점 업체예요. 일정 넣어 예약하면, 맡긴 뒤 위치·사진·보험을 앱에서 볼 수 있어요.`);
  const bookHref = `/?partner=${encodeURIComponent(id)}&src=partner_page`;
  // 예시 주소는 이 업체가 실제로 받는 조건으로 (야외만 하는 업체는 야외)
  const aiLinkNote = aiLinkNoteHtml({
    asOf: meta.asOf,
    partnerId: id,
    partnerName: name,
    parking: p.supportsIndoor === false && p.supportsOutdoor ? 'outdoor' : 'indoor',
  });
  const faqs = partnerFaqs(p, meta, reviewBundle);
  const photo = (Array.isArray(p.images) && p.images[0]) || p.imageUrl?.trim() || '';
  const prototypeNote = p.isPrototype
    ? `<p class="note">이 페이지는 공개용 초안이에요. 입점 정보가 바뀌면 바로 반영됩니다.</p>`
    : '';

  // 사진은 첫 화면 사진 모음으로 옮겼다 (12-19). 「한눈에 보기」 안에는 넣지 않는다.
  const galleryBlock = galleryHtml(p, name);
  const cancelHours = Number((p.cancel || {}).freeHours ?? 24);
  const minDays = Array.isArray(p.examples) && p.examples.length ? Math.min(...p.examples.map((x) => x.days)) : null;
  const minStayLabel = minDays ? STAY_LABEL[minDays] || `${minDays}일` : '';
  const fromText = firstExample ? `${minStayLabel} ${won(firstExample)}부터` : '';
  const bookBox = bookBoxHtml(p, {
    id,
    name,
    firstExample,
    minStayLabel,
    cancelHours,
    bookHref,
    reviewBundle,
  });

  const localBusiness = {
    '@type': 'LocalBusiness',
    '@id': `${url}#business`,
    name,
    url,
    description: `${name} — 에어픽 입점 인천공항 주차대행·발렛`,
    image: photo || 'https://www.에어픽.kr/icon-512.png',
    ...(p.phone ? { telephone: String(p.phone) } : {}),
    // 도로명 미공개 — 가짜 streetAddress 넣지 않음. 지역·서비스권만 명시
    address: {
      '@type': 'PostalAddress',
      addressLocality: '인천',
      addressRegion: '인천광역시',
      addressCountry: 'KR',
    },
    areaServed: {
      '@type': 'Place',
      name: '인천국제공항',
    },
    parentOrganization: { '@id': 'https://www.에어픽.kr/#organization' },
    // 예약은 에어픽에서 — AI·검색이 예약 주소를 바로 알 수 있게
    potentialAction: {
      '@type': 'ReserveAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `https://www.에어픽.kr${bookHref}`,
        inLanguage: 'ko-KR',
        actionPlatform: ['http://schema.org/DesktopWebPlatform', 'http://schema.org/MobileWebPlatform'],
      },
      result: { '@type': 'Reservation', name: `${name} 인천공항 주차대행 예약` },
    },
  };

  if (Array.isArray(p.examples) && p.examples.length) {
    const totals = p.examples.map((e) => Number(e.total)).filter((n) => n > 0);
    localBusiness.makesOffer = {
      '@type': 'Offer',
      name: `${name} 인천공항 주차대행`,
      priceCurrency: 'KRW',
      priceSpecification: {
        '@type': 'PriceSpecification',
        priceCurrency: 'KRW',
        minPrice: Math.min(...totals),
        maxPrice: Math.max(...totals),
        description: `기준일 ${meta.asOf || ''} · 1박 2일~6박 7일 · 1·2터미널 · 앱 예약 화면 금액 기준`,
      },
      url: `https://www.에어픽.kr${bookHref}`,
    };
  }

  if (reviewBundle) {
    localBusiness.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: reviewBundle.averageRating,
      reviewCount: reviewBundle.reviewCount,
      bestRating: 5,
      worstRating: 1,
    };

    const reviewsLd = (reviewBundle.recent || [])
      .map((r) => {
        const rating = Number(r.rating);
        if (!Number.isInteger(rating) || rating < 1 || rating > 5) return null;
        const item = {
          '@type': 'Review',
          author: {
            '@type': 'Person',
            name: String(r.authorMask || '익명').trim() || '익명',
          },
          reviewRating: {
            '@type': 'Rating',
            ratingValue: rating,
            bestRating: 5,
            worstRating: 1,
          },
        };
        const date = String(r.createdAt || '').slice(0, 10);
        if (SHOW_PUBLIC_REVIEW_DATES && date.length === 10) item.datePublished = date;
        if (r.body?.trim()) item.reviewBody = String(r.body).trim().slice(0, 200);
        return item;
      })
      .filter(Boolean);
    if (reviewsLd.length > 0) localBusiness.review = reviewsLd;
  }

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '에어픽', item: 'https://www.에어픽.kr/' },
          { '@type': 'ListItem', position: 2, name: '입점 업체', item: 'https://www.에어픽.kr/partners/' },
          { '@type': 'ListItem', position: 3, name: name, item: url },
        ],
      },
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: title,
        description,
        isPartOf: { '@id': 'https://www.에어픽.kr/#website' },
        breadcrumb: { '@id': `${url}#breadcrumb` },
        about: { '@id': `${url}#business` },
        inLanguage: 'ko-KR',
        ...(meta.asOf ? { dateModified: meta.asOf } : {}),
      },
      localBusiness,
      ...(faqs.length
        ? [
            {
              '@type': 'FAQPage',
              '@id': `${url}#faq`,
              mainEntity: faqs.map((f) => ({
                '@type': 'Question',
                name: f.q,
                acceptedAnswer: { '@type': 'Answer', text: f.a },
              })),
            },
          ]
        : []),
    ],
  };

  return `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <script src="/canonical-host.js"></script>
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#0f1a2e" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${esc(url)}" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${esc(h1)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${esc(url)}" />
    <meta property="og:image" content="https://www.에어픽.kr/brand/og-default.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:locale" content="ko_KR" />
    <meta property="og:site_name" content="에어픽" />
    <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48.png" />
    <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css" />
    <link rel="stylesheet" href="/seo.css?v=20261220a" />
    <script type="application/ld+json">
${JSON.stringify(graph, null, 2)}
    </script>
  </head>
  <body class="partner-page">
    <div class="wrap wrap-wide">
      ${partnerTopHtml()}

      <div class="p-page">
      ${datesStripHtml(p, { id })}

      <header class="hero p-head">
        <p class="p-crumb"><a href="/">에어픽</a> › <a href="/partners/">입점 업체</a> › ${esc(name)}</p>
        <div class="p-head-row">
          <div class="p-head-title">
            <h1>${esc(h1)}</h1>
            ${headSubHtml(p, reviewBundle)}
          </div>
          ${headBadgesHtml(p)}
        </div>
        ${prototypeNote}
        <a class="cta" href="${esc(bookHref)}" data-dock-label="${esc(name)} 예약하기">${esc(name)} 예약하기</a>
      </header>

      ${galleryBlock}
      ${tabsHtml({
        hasPricing: Array.isArray(p.examples) && p.examples.length > 0,
        hasFaq: faqs.length > 0,
        reviewCount: reviewBundle ? Number(reviewBundle.reviewCount) || 0 : 0,
        fromText,
        bookHref,
      })}

      <div class="p-layout">
        ${bookBox}
        <div class="p-main">
      <section class="section" id="summary">
        <h2>한눈에 보기</h2>
        <p class="p-answer"><strong>${esc(directAnswer)}</strong></p>
        <p>
          요금은 출국·귀국 일정·터미널·실내/야외에 따라 달라져요.
          아래 요금 예시를 보고, <strong>일정을 넣어</strong> 정확한 금액으로 예약해 주세요.
        </p>
        ${summaryTilesHtml(p)}
        <table>
          <tbody>
            <tr>
              <th scope="row">주차 유형</th>
              <td>${esc(lotLabel(p))}</td>
            </tr>
            <tr>
              <th scope="row">터미널</th>
              <td>${esc(terminalsLabel(p))}</td>
            </tr>
            <tr>
              <th scope="row">주차장</th>
              <td>${
                Array.isArray(p.lots) && p.lots.length
                  ? p.lots.map((l) => `${l.type === 'indoor' ? '실내' : '야외'} · ${esc(l.address)}`).join('<br />')
                  : esc(p.distanceNote || p.addressNote || '비교 화면·앱에서 확인')
              }</td>
            </tr>
${partnerFactRows(p)
  .map(
    ([label, value]) => `            <tr>
              <th scope="row">${esc(label)}</th>
              <td>${esc(value)}</td>
            </tr>
`
  )
  .join('')}            <tr>
              <th scope="row">보험</th>
              <td>${
                p.insuranceExpired
                  ? '보험 갱신 확인 중'
                  : p.insurance
                    ? esc([p.insurance.provider, p.insurance.coverageLimitText].filter(Boolean).join(' · '))
                    : esc(p.insuranceNote || '앱 업체 상세·예약 카드에서 확인')
              }</td>
            </tr>${
              p.phone
                ? `
            <tr>
              <th scope="row">업체 전화</th>
              <td><a href="tel:${esc(String(p.phone).replace(/[^0-9]/g, ''))}">${esc(String(p.phone).replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3'))}</a></td>
            </tr>`
                : ''
            }${reviewTableRowHtml(reviewBundle)}
          </tbody>
        </table>
      </section>
${pricingSectionHtml(p, meta)}
${verificationSectionHtml(p)}
${reviewsSectionHtml(reviewBundle)}
${cancelSectionHtml(p)}
${faqSectionHtml(faqs)}
      <section class="section">
        <h2>에어픽에서 예약하면</h2>
        <ul>
          <li>일정·터미널·실내/야외 기준으로 <strong>예상 요금</strong>을 비교할 수 있어요</li>
          <li>맡긴 뒤 <strong>주차 위치·입고 사진·보험 안내</strong>를 예약 탭에서 볼 수 있어요</li>
          <li>온라인 결제(카드·간편결제)를 준비 중이며, 오픈 전까지는 현장에서 결제합니다.</li>
        </ul>
        <a class="cta" href="${esc(bookHref)}">${esc(name)} 예약하기</a>
        <a class="cta secondary" href="/">다른 업체와 비교</a>
      </section>

${aiLinkNote}

      <section class="section">
        <h2>더 알아보기</h2>
        <ul>
          <li><a href="/guides/parking-compare/">주차대행, 어떻게 비교·예약하나요?</a></li>
          <li><a href="/guides/parking-insurance/">보험, 예약 전에 뭘 확인하나요?</a></li>
          <li><a href="/guides/official-vs-private/">공식 주차장 vs 사설 대행</a></li>
          <li><a href="/">전체 업체 요금 비교</a></li>
          <li><a href="/faq/">자주 묻는 질문</a></li>
        </ul>
      </section>
        </div>
      </div>
      </div>

      <p class="footer-note">현장 입고·출고·차량 문의는 예약하신 업체로, 앱·예약 조회는 에어픽 고객센터로 문의해 주세요.</p>
${LEGAL_SITE_FOOTER_HTML}
    </div>
    ${seoBackScript()}
    <script src="/partner-book.js?v=20261220a" defer></script>
  </body>
</html>
`;
}

/** 허브 비교표 — 업체별 2박 3일 요금(앱과 같은 계산)·보관·할증·보험·후기 */
function hubCompareTableHtml(partners, reviewsByCompany, meta) {
  const DAYS = 3;
  const rows = partners
    .map((p) => {
      const ex = Array.isArray(p.examples) ? p.examples.filter((e) => Number(e.days) === DAYS) : [];
      const minFor = (t) => {
        const v = ex.filter((e) => e.terminal === t).map((e) => Number(e.total)).filter((n) => n > 0);
        return v.length ? won(Math.min(...v)) + '부터' : '—';
      };
      const price = ex.length ? `1터미널 ${minFor('T1')}<br />2터미널 ${minFor('T2')}` : '일정 넣고 확인';
      const night = p.night ? `+${won(p.night.price)}<br /><span class="note">${esc(p.night.start)}~${esc(p.night.end)}</span>` : '—';
      const ins = p.insurance;
      const insName = ins ? (String(ins.productName || '').includes('위험') ? '주차대행 보험' : ins.productName || '보험') : '';
      const insCell = p.insuranceExpired
        ? '갱신 확인 중'
        : ins
          ? `${esc(insName)}${ins.coverageLimitText ? `<br /><span class="note">${esc(ins.coverageLimitText)}</span>` : ''}`
          : '서류 확인';
      const bundle = resolveReviewBundle(p, reviewsByCompany);
      const review = bundle ? `${esc(starsLabel(bundle.averageRating))}<br /><span class="note">${Number(bundle.reviewCount)}건</span>` : '새 업체';
      return `              <tr>
                <th scope="row"><a href="/partners/${esc(p.id)}/">${esc(p.name)}</a></th>
                <td>${esc(lotLabel(p))}</td>
                <td>${price}</td>
                <td>${night}</td>
                <td>${insCell}</td>
                <td>${review}</td>
              </tr>`;
    })
    .join('\n');
  const when = meta?.startYmd ? `${esc(dotDate(meta.startYmd))} ${esc(meta.sampleTime || '10:00')}에 맡기고 2박 3일 뒤 같은 시각에 찾는 기준 총액` : '2박 3일 기준 총액';
  return `
      <section class="section" id="compare">
        <h2>한눈에 비교</h2>
        <p>요금은 앱 비교 화면과 같은 계산이에요${meta?.asOf ? ` (${esc(dotDate(meta.asOf))} 기준)` : ''}. 업체 이름을 누르면 요금 예시·보험·주차장·후기를 자세히 볼 수 있어요.</p>
        <div class="card table-scroll">
          <table class="pricing-table">
            <caption>${when}</caption>
            <thead><tr><th scope="col">업체</th><th scope="col">보관</th><th scope="col">2박 3일</th><th scope="col">야간·새벽 할증</th><th scope="col">보험(업체 등록)</th><th scope="col">후기</th></tr></thead>
            <tbody>
${rows}
            </tbody>
          </table>
        </div>
        <p class="note">야간·새벽 할증은 그 시간대에 맡기거나 찾을 때 각각 붙어요. 보험은 종류마다 보상 범위가 달라서, 업체 페이지의 보험 내용과 <a href="/guides/parking-insurance/">주차대행 보험 확인법</a>을 같이 보세요. 최종 금액은 예약 화면 기준이에요.</p>
      </section>`;
}

function renderHub(partners, reviewsByCompany, meta = {}) {
  const url = 'https://www.에어픽.kr/partners/';
  const title = '인천공항 주차대행 업체 비교 — 요금·보험·후기 한눈에 · 에어픽';
  const description =
    '에어픽에서 예약할 수 있는 인천공항 주차대행 업체를 2박 3일 요금, 실내·야외, 야간 할증, 보험, 후기로 한 표에 비교했어요. 요금은 매일 갱신돼요.';
  const answer =
    '에어픽이 확인한 업체만 모았어요. 비교·예약하고, 맡긴 뒤에는 위치·사진·보험까지 앱에서 볼 수 있어요.';

  const listItems = partners.map((p, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: p.name,
    url: `https://www.에어픽.kr/partners/${p.id}/`,
  }));

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '에어픽', item: 'https://www.에어픽.kr/' },
          { '@type': 'ListItem', position: 2, name: '입점 업체', item: url },
        ],
      },
      {
        '@type': 'CollectionPage',
        '@id': `${url}#webpage`,
        url,
        name: title,
        description,
        isPartOf: { '@id': 'https://www.에어픽.kr/#website' },
        breadcrumb: { '@id': `${url}#breadcrumb` },
        inLanguage: 'ko-KR',
      },
      {
        '@type': 'ItemList',
        '@id': `${url}#list`,
        name: '에어픽 입점 주차대행',
        numberOfItems: partners.length,
        itemListElement: listItems,
      },
    ],
  };

  const cards = partners
    .map((p) => {
      const lot = lotLabel(p);
      const bundle = resolveReviewBundle(p, reviewsByCompany);
      const reviewBit = bundle
        ? ` · ${starsLabel(bundle.averageRating)}(${bundle.reviewCount})`
        : ` · ${NEW_PARTNER_REVIEW_NOTE}`;
      const ex = Array.isArray(p.examples) ? p.examples.filter((e) => e.days === 2) : [];
      const priceBit = ex.length ? ` · 1박 2일 ${won(Math.min(...ex.map((e) => e.total)))}부터` : '';
      return `<li>
          <a href="/partners/${esc(p.id)}/"><strong>${esc(p.name)}</strong></a>
          — ${esc(lot)} · ${esc(terminalsLabel(p))}${esc(priceBit)}${esc(reviewBit)}
        </li>`;
    })
    .join('\n        ');

  return `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <script src="/canonical-host.js"></script>
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#0f1a2e" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${esc(url)}" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${esc(url)}" />
    <meta property="og:locale" content="ko_KR" />
    <meta property="og:site_name" content="에어픽" />
    <meta property="og:image" content="https://www.에어픽.kr/brand/og-default.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48.png" />
    <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css" />
    <link rel="stylesheet" href="/seo.css?v=20261201a" />
    <script type="application/ld+json">
${JSON.stringify(graph, null, 2)}
    </script>
  </head>
  <body>
    <div class="wrap">
      ${pageChrome('입점 업체')}

      <header class="hero">
        <p class="eyebrow">에어픽이 직접 확인한 업체</p>
        <h1>인천공항 주차대행 업체, 한눈에 비교</h1>
        <p class="answer"><strong>${esc(answer)}</strong></p>
        <p>지금 입점한 주차대행이에요. 사설주차장(키 맡김·셔틀)은 준비 중이에요. 아래에서 고른 뒤, 출국·귀국 일정을 넣고 바로 비교해 보세요.</p>
        <a class="cta" href="/">일정 넣고 비교·예약</a>
        <a class="cta secondary" href="/guides/parking-insurance/">보험은 어떻게 확인하나요?</a>
      </header>

${hubCompareTableHtml(partners, reviewsByCompany, meta)}

      <section class="section">
        <h2>입점 업체</h2>
        <ul>
        ${cards}
        </ul>
      </section>

      <section class="section">
        <h2>알아두면 좋아요</h2>
        <ul>
          <li>요금은 업체별 페이지에 기준일과 함께 예시로 적어 두었어요. 예약 화면 금액이 기준이에요.</li>
          <li>별점·후기는 에어픽에서 이용을 마친 고객이 쓴 것만 보여 드려요.</li>
          <li>요금은 일정·터미널·실내/야외를 넣은 뒤 비교 화면에서 확인해 주세요.</li>
          <li>현장 입고·출고는 예약하신 업체, 앱·예약 조회는 에어픽 고객센터로 문의해 주세요.</li>
        </ul>
      </section>

      <section class="section">
        <h2>더 알아보기</h2>
        <ul>
          <li><a href="/">주차대행 요금 비교</a></li>
          <li><a href="/guides/parking-compare/">주차대행, 어떻게 비교·예약하나요?</a></li>
          <li><a href="/faq/">자주 묻는 질문</a></li>
          <li><a href="/about/">에어픽 소개 · 고객센터</a></li>
        </ul>
      </section>

      <p class="footer-note">${esc(CUSTOMER_PITCH)}</p>
${LEGAL_SITE_FOOTER_HTML}
    </div>
    ${seoBackScript()}
  </body>
</html>
`;
}

async function loadReviewsByCompany() {
  try {
    const raw = await readFile(reviewsPath, 'utf8');
    const data = JSON.parse(raw);
    return data?.companies && typeof data.companies === 'object' ? data.companies : {};
  } catch {
    console.warn('[partners] reviews.generated.json 없음 — 실후기 섹션 생략');
    return {};
  }
}

/** profiles.generated.json(입점 6곳 자동) + pages.json(문구 덮어쓰기) */
async function loadPartners() {
  const raw = await readFile(dataPath, 'utf8');
  const manual = JSON.parse(raw).partners || [];
  const byId = new Map(manual.map((p) => [String(p.id || '').trim(), p]));
  let profiles = null;
  try {
    profiles = JSON.parse(await readFile(profilesPath, 'utf8'));
  } catch {
    console.warn('[partners] profiles.generated.json 없음 — pages.json 업체만 만듦 (npm run pricing 먼저)');
  }
  if (!profiles?.partners?.length) return { partners: manual, meta: {} };
  const partners = profiles.partners.map((pr) => {
    const override = byId.get(pr.id) || {};
    return {
      ...pr,
      terminals: ['1터미널', '2터미널'],
      // pages.json 은 문구만 덮어쓴다 (요금·보험·확인은 Firestore 값)
      ...(override.description ? { description: override.description } : {}),
      ...(override.answer ? { answer: override.answer } : {}),
      ...(override.imageAlt ? { imageAlt: override.imageAlt } : {}),
    };
  });
  return {
    partners,
    meta: { asOf: profiles.asOf, startYmd: profiles.startYmd, sampleTime: profiles.sampleTime || '10:00' },
  };
}

async function main() {
  const { partners, meta } = await loadPartners();
  if (!Array.isArray(partners) || partners.length === 0) {
    throw new Error('입점 업체가 없습니다 (profiles.generated.json · pages.json).');
  }

  const reviewsByCompany = await loadReviewsByCompany();

  await rm(outRoot, { recursive: true, force: true });
  await mkdir(outRoot, { recursive: true });

  for (const partner of partners) {
    const id = String(partner.id || '').trim();
    const dir = path.join(outRoot, id);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, 'index.html'), renderPartner(partner, reviewsByCompany, meta), 'utf8');
    const bundle = resolveReviewBundle(partner, reviewsByCompany);
    console.log(
      bundle
        ? `[partners] wrote /partners/${id}/ (★${bundle.averageRating} · ${bundle.reviewCount})`
        : `[partners] wrote /partners/${id}/`
    );
  }

  await writeFile(path.join(outRoot, 'index.html'), renderHub(partners, reviewsByCompany, meta), 'utf8');
  console.log(`[partners] wrote /partners/ hub (${partners.length} page(s))`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
