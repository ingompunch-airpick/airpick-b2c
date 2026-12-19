/**
 * 가이드 랜딩 HTML 생성
 * 소스: data/guides/pages.json
 * 출력: public/guides/{slug}/index.html
 * draft: AIRPICK_GUIDES_INCLUDE_DRAFT=1 일 때만 출력
 * 수정 후: npm run guides
 */
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEGAL_SITE_FOOTER_HTML } from './legal-site-footer.mjs';
import { aiLinkNoteHtml, exampleOptionsFromHref } from './ai-link-note.mjs';
import { quoteBoxHtml, quoteBoxPosition, relatedGuides } from './guide-quote-box.mjs';

/**
 * 「AI 비서에게 예약을 맡길 때」 안내를 넣는 가이드 — 주차대행 예약으로 이어지는 주제만.
 * (이심·이동 방법·이용 준비·보험 가이드에는 넣지 않는다. 페이지마다 aiLinkNote: true/false 로 바꿀 수 있다.)
 */
const AI_LINK_NOTE_CATEGORIES = new Set(['주차대행', '업체 선택', '터미널', '요금', '요금·일정', '이용 상황', '예약']);

function wantsAiLinkNote(page) {
  if (typeof page.aiLinkNote === 'boolean') return page.aiLinkNote;
  if (page.ctaHref === '/esim') return false;
  return AI_LINK_NOTE_CATEGORIES.has(page.category || '');
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const dataPath = path.join(root, 'data/guides/pages.json');
const outRoot = path.join(root, 'public/guides');
const llmsPath = path.join(root, 'public/llms.txt');
/** generate-pricing 이 매 빌드 때 Firestore 요금으로 쓰는 파일 (git 미추적 — 없으면 요금 상자 생략) */
const profilesPath = path.join(root, 'data/partners/profiles.generated.json');
const LLMS_START = '<!-- guides:auto:start -->';
const LLMS_END = '<!-- guides:auto:end -->';

const includeDraft =
  String(process.env.AIRPICK_GUIDES_INCLUDE_DRAFT || '').trim() === '1';

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function faqJsonLd(faqs) {
  return (faqs || []).map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a },
  }));
}

function formatUpdated(iso) {
  if (!iso) return '';
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return esc(iso);
  return `${m[1]}.${m[2]}.${m[3]}`;
}

function pageStatus(page) {
  return page.status === 'draft' ? 'draft' : 'published';
}

function isPublished(page) {
  return pageStatus(page) === 'published';
}

/** CTA에 ?src=guide_{slug} (기존 유입 추적) */
function withGuideSrc(href, slug) {
  const raw = String(href || '/').trim() || '/';
  const src = `guide_${slug}`.slice(0, 40);
  try {
    const base = 'https://www.에어픽.kr';
    const u = new URL(raw, base);
    u.searchParams.set('src', src);
    return `${u.pathname}${u.search}${u.hash}` || `/?src=${encodeURIComponent(src)}`;
  } catch {
    const join = raw.includes('?') ? '&' : '?';
    return `${raw}${join}src=${encodeURIComponent(src)}`;
  }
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
  return `<script src="/seo-back.js?v=20261218a" defer></script>`;
}

/** 가이드 「내 일정으로 요금 보기」 상자 동작 (없어도 상자는 견적 페이지로 넘어간다) */
function guideQuoteScript() {
  return `<script src="/guide-quote.js?v=20261218b" defer></script>`;
}

function howToJsonLd(howTo, pageUrl) {
  if (!howTo?.name || !Array.isArray(howTo.steps) || howTo.steps.length === 0) return null;
  return {
    '@type': 'HowTo',
    '@id': `${pageUrl}#howto`,
    name: howTo.name,
    description: howTo.description || undefined,
    step: howTo.steps.map((s, i) => ({
      '@type': 'HowToStep',
      position: i + 1,
      name: s.name,
      text: s.text,
    })),
  };
}

function dateMetaLine(updatedLabel, verifiedLabel) {
  if (!updatedLabel && !verifiedLabel) return '';
  const parts = [];
  if (updatedLabel) parts.push(`최종 수정일: ${updatedLabel}`);
  if (verifiedLabel) parts.push(`정보 확인일: ${verifiedLabel}`);
  return `<p class="muted" style="font-size:0.8125rem;color:var(--muted)">${parts.join(' / ')}</p>`;
}

function sourcesHtml(page, verifiedLabel = '') {
  const sources = Array.isArray(page.sources) ? page.sources.filter((s) => s?.name) : [];
  if (sources.length === 0) return '';
  const items = sources
    .map((s) => {
      const name = esc(s.name);
      const url = String(s.url || '').trim();
      if (url) {
        return `          <li><a href="${esc(url)}" rel="noopener noreferrer">${name}</a></li>`;
      }
      return `          <li>${name}</li>`;
    })
    .join('\n');
  return `      <section class="section">
        <h2>출처</h2>
        <ul>
${items}
        </ul>
        ${verifiedLabel ? `<p class="muted" style="font-size:0.8125rem">정보 확인일: ${verifiedLabel} · 공식 안내와 업체가 에어픽에 등록한 내용 기준</p>` : ''}
      </section>`;
}

/** 문단 아래 작은 제목 묶음 (12-19, 「이럴 땐 이렇게」 같은 문제 해결 칸) — subs: [{ h3, paragraphs?, list? }] */
function subsHtml(subs) {
  if (!Array.isArray(subs) || subs.length === 0) return '';
  return subs
    .filter((sub) => sub && sub.h3)
    .map((sub) => {
      const paras = (sub.paragraphs || []).map((p) => `<p>${p}</p>`).join('\n        ');
      const list = Array.isArray(sub.list) && sub.list.length
        ? `<ul>\n${sub.list.map((li) => `          <li>${li}</li>`).join('\n')}\n        </ul>`
        : '';
      return `<h3>${sub.h3}</h3>\n        ${paras}${list ? `\n        ${list}` : ''}`;
    })
    .join('\n        ');
}

/* ── 오늘 요금 상자 ──────────────────────────────────────────
   pages.json 의 priceBox: { terminal?: 'T1'|'T2', parking?: '실내'|'야외', days?: 2|3|5|7 } 또는 false.
   없으면 기본(3일 = 2박 3일, 터미널·실내/야외 전부). 숫자는 앱 목록과 같은 계산(generate-pricing). */
const PRICE_BOX_OFF_DEFAULT = new Set(['esim-beginner', 'change-cancel', 'smartpass', 'car-damage-found', 'dawn-flight', 'month-long-parking']);

function won(n) {
  return `${Math.round(n).toLocaleString('ko-KR')}원`;
}

function ymdLabel(ymd) {
  const m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const w = '일월화수목금토'[d.getDay()];
  return `${Number(m[2])}월 ${Number(m[3])}일(${w})`;
}

function priceBoxSpec(page) {
  if (page.priceBox === false) return null;
  if (page.priceBox && typeof page.priceBox === 'object') return { days: 3, ...page.priceBox };
  if (PRICE_BOX_OFF_DEFAULT.has(page.slug)) return null;
  return { days: 3 };
}

function priceBoxHref(spec, slug) {
  const q = new URLSearchParams();
  if (spec.terminal) q.set('terminal', spec.terminal);
  if (spec.parking) q.set('parking', spec.parking === '실내' ? 'indoor' : 'outdoor');
  const qs = q.toString();
  return withGuideSrc(qs ? `/?${qs}` : '/', slug);
}

function priceBoxHtml(page, priceData, { withCta = true } = {}) {
  const spec = priceBoxSpec(page);
  if (!spec || !priceData?.partners?.length) return '';
  const days = Number(spec.days) || 3;
  const terminals = spec.terminal ? [spec.terminal] : ['T1', 'T2'];
  const parkings = spec.parking ? [spec.parking] : ['실내', '야외'];
  const cell = (terminal, parking) => {
    const totals = [];
    for (const p of priceData.partners) {
      const ex = (p.examples || []).find(
        (e) => e.terminal === terminal && e.parking === parking && Number(e.days) === days
      );
      if (ex && Number(ex.total) > 0) totals.push(Number(ex.total));
    }
    if (!totals.length) return null;
    return { min: Math.min(...totals), count: totals.length };
  };
  const rows = [];
  for (const t of terminals) {
    const cols = parkings.map((pk) => cell(t, pk));
    if (cols.every((c) => !c)) continue;
    rows.push(
      `            <tr><th scope="row">${t === 'T1' ? '1터미널' : '2터미널'}</th>${cols
        .map((c) => (c ? `<td><strong>${won(c.min)}부터</strong><br /><span class="muted">업체 ${c.count}곳</span></td>` : '<td>-</td>'))
        .join('')}</tr>`
    );
  }
  if (!rows.length) return '';
  const start = ymdLabel(priceData.startYmd);
  const asOf = formatUpdated(priceData.asOf);
  const stay = `${days - 1}박 ${days}일`;
  const href = priceBoxHref(spec, page.slug);
  return `      <section class="section price-box" aria-label="오늘 요금">
        <h2>오늘 요금 · ${stay}</h2>
        <p class="muted">${start ? `${esc(start)} 오전 10시에 맡기고 ${stay} 뒤 같은 시각에 찾는 경우,` : `${stay} 기준,`} 입점 업체 요금 중 가장 낮은 금액입니다. 날짜·시간·인계 방식에 따라 달라집니다.</p>
        <table>
          <thead><tr><th scope="col">터미널</th>${parkings.map((pk) => `<th scope="col">${pk}</th>`).join('')}</tr></thead>
          <tbody>
${rows.join('\n')}
          </tbody>
        </table>
        <p class="muted" style="font-size:0.8125rem">${asOf ? `${asOf} 기준 · ` : ''}앱 비교 화면과 같은 계산 · <a href="/pricing/">업체별 요금표</a></p>
        ${withCta ? `<a class="cta" href="${esc(href)}">내 일정으로 요금 보기</a>` : ''}
      </section>`;
}

/* ── 업체 데이터 자동 문장·표 ─────────────────────────────────
   pages.json 문자열의 {{토큰|없을 때 문장}} 을 매 빌드 B2B 값으로 바꾼다.
   dataBlock: 'night' | 'ev' | 'sameday' | 'handoff' | 'insurance' | 'indoor' | 'compare' | 'official' | 'terminal' — 업체별 표(매시간 갱신). */
function joinNames(list) {
  return list.map((p) => p.name).join('·');
}

function manWon(n, unit = true) {
  const v = Math.round(Number(n) || 0);
  const man = Math.floor(v / 10000);
  const cheon = Math.round((v % 10000) / 1000);
  let out;
  if (man > 0 && v % 1000 === 0) out = cheon ? `${man}만 ${cheon}천` : `${man}만`;
  else if (man === 0 && v % 1000 === 0 && v > 0) out = `${cheon}천`;
  else return won(v);
  return unit ? `${out} 원` : out;
}

function lotsOfProducts(p) {
  const lots = new Set((p.products || []).map((x) => x.lot));
  if (!lots.size) {
    if (p.supportsIndoor) lots.add('indoor');
    if (p.supportsOutdoor) lots.add('outdoor');
  }
  return lots;
}

function lotText(lots) {
  const out = [];
  if (lots.has('indoor')) out.push('실내');
  if (lots.has('outdoor')) out.push('야외');
  return out.join('·') || '—';
}

function handoffKinds(p) {
  const prods = p.products || [];
  return { curb: prods.some((x) => x.curb), drop: prods.some((x) => x.drop) };
}

function insuranceName(p) {
  return p.insurance?.productName || '';
}

/** 인천공항 공식 요금 토큰 — 업체 값이 없어도 늘 쓴다 (AIRPORT_OFFICIAL 한 곳만 고치면 모든 가이드가 바뀐다) */
function officialTokens() {
  return {
    airportLongDaily: manWon(AIRPORT_OFFICIAL.longDaily),
    airportShortDaily: manWon(AIRPORT_OFFICIAL.shortDaily),
    airportLong7: manWon(AIRPORT_OFFICIAL.longDaily * 7),
    officialValetFee: manWon(AIRPORT_OFFICIAL.valetFee),
    officialValet7: manWon(officialValet(7, '야외')),
    officialValetIndoor7: manWon(officialValet(7, '실내')),
  };
}

function buildTokens(priceData) {
  const t = officialTokens();
  if (!priceData?.partners?.length) return t;
  const ps = priceData.partners;
  const asOf = formatUpdated(priceData.asOf);
  if (asOf) t.asOf = asOf;
  t.partnerCount = `${ps.length}곳`;
  const ev = ps.filter((p) => (p.products || []).some((x) => x.ev));
  t.evClause = ev.length ? `${joinNames(ev)} ${ev.length}곳입니다` : '아직 없습니다';
  const nights = ps.map((p) => p.night?.price).filter((n) => Number(n) > 0);
  if (nights.length) {
    const lo = Math.min(...nights);
    const hi = Math.max(...nights);
    t.nightClause = lo === hi ? `회당 ${manWon(lo)}입니다` : `회당 ${manWon(lo, false)}~${manWon(hi)}입니다`;
    const starts = new Set(ps.map((p) => p.night && `${p.night.start}~${p.night.end}`).filter(Boolean));
    if (starts.size === 1 && ps.every((p) => p.night)) {
      t.nightHours = [...starts][0];
      t.nightHoursClause = `지금 입점 업체는 모두 ${[...starts][0]}입니다`;
    }
  }
  const sameDay = ps.filter((p) => !p.sameDayBlocked);
  t.sameDayClause =
    sameDay.length === ps.length
      ? `입점 업체 ${ps.length}곳 모두 당일 예약을 받습니다`
      : `입점 업체 ${ps.length}곳 중 ${sameDay.length}곳이 당일 예약을 받습니다`;
  const curb = ps.filter((p) => handoffKinds(p).curb);
  const drop = ps.filter((p) => handoffKinds(p).drop);
  if (curb.length) {
    const fees = curb.flatMap((p) => [p.handoff?.curbT1, p.handoff?.curbT2]).filter((n) => typeof n === 'number');
    t.curbFeeClause = fees.length && Math.max(...fees) === 0 ? '없습니다' : '있는 곳이 있습니다. 업체별 금액은 표를 보세요';
  }
  if (curb.length || drop.length) {
    const parts = [];
    if (curb.length) parts.push(`출국장에서 기사에게 넘기는 곳은 ${joinNames(curb)} ${curb.length}곳`);
    if (drop.length) parts.push(`단기주차장에 직접 세우는 곳은 ${joinNames(drop)} ${drop.length}곳`);
    t.handoffClause = `${parts.join(', ')}입니다`;
  }
  const byIns = new Map();
  for (const p of ps) {
    const n = insuranceName(p);
    if (!n) continue;
    byIns.set(n, (byIns.get(n) || 0) + 1);
  }
  if (byIns.size) t.insuranceClause = `${[...byIns].map(([n, c]) => `${n} ${c}곳`).join(', ')}입니다`;
  const indoor = ps.filter((p) => lotsOfProducts(p).has('indoor'));
  t.indoorClause = indoor.length
    ? `${joinNames(indoor)} ${indoor.length}곳입니다`
    : '지금은 없습니다';
  // 입점 업체 최저 요금 (1터미널, 맡긴 시각에 찾는 기준) — {{minOutdoor5|…}} 처럼 쓴다
  for (const days of [2, 3, 5, 7]) {
    for (const [lot, key] of [['야외', 'Outdoor'], ['실내', 'Indoor']]) {
      const v = lowestExample(ps, lot, days);
      if (v) t[`min${key}${days}`] = manWon(v);
      // 2터미널 — {{minOutdoor3T2|…}}
      const v2 = lowestExample(ps, lot, days, 'T2');
      if (v2) t[`min${key}${days}T2`] = manWon(v2);
    }
  }
  const t2 = ps.map((p) => Number(p.t2Surcharge) || 0);
  t.t2SurchargeClause = Math.max(...t2) > 0 ? `같거나 최대 ${manWon(Math.max(...t2))} 비쌉니다` : '1터미널과 같습니다';
  return t;
}

/** 입점 업체 중 가장 낮은 예시 요금 (1터미널) */
function lowestExample(ps, parking, days, terminal = 'T1') {
  const vals = ps.map((p) => exampleTotal(p, terminal, parking, days)).filter(Boolean);
  return vals.length ? Math.min(...vals) : null;
}

/* 인천공항 공식 요금 (인천공항 주차요금·주차대행 안내, 주차장 이용 약관 별표1) — 바뀌면 asOf와 같이 고친다 */
const AIRPORT_OFFICIAL = {
  asOf: '2026-12-18',
  valetFee: 20000,
  longDaily: 9000,
  shortDaily: 24000,
};

/** 공식 주차대행: 대행료 + 하루 최대 × 날짜 수 (공항 요금은 날짜가 바뀌면 다음 날 요금이 새로 붙는다 — 2일이면 이틀치) */
function officialValet(days, lot) {
  const d = Math.max(1, days);
  return AIRPORT_OFFICIAL.valetFee + d * (lot === '실내' ? AIRPORT_OFFICIAL.shortDaily : AIRPORT_OFFICIAL.longDaily);
}

const TOKEN_RE = /\{\{(\w+)(?:\|([^}]*))?\}\}/g;

function resolveTokens(value, tokens) {
  if (typeof value === 'string') return value.replace(TOKEN_RE, (_, k, fb) => tokens[k] ?? fb ?? '');
  if (Array.isArray(value)) return value.map((v) => resolveTokens(v, tokens));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = resolveTokens(v, tokens);
    return out;
  }
  return value;
}

const DATA_BLOCK_TITLES = {
  night: '업체별 야간·새벽 할증',
  ev: '업체별 전기차 충전',
  sameday: '업체별 당일 예약',
  handoff: '업체별 차 맡기는 방식',
  insurance: '업체별 보험 (업체 등록 내용)',
  indoor: '실내 보관 업체와 요금',
  compare: '에어픽 입점 업체 한눈에',
  official: '공항 공식 주차대행 vs 에어픽 입점 업체',
  terminal: '업체별 2터미널 추가요금',
};

/** 업체 예시 요금(examples)에서 터미널·보관·일수 금액 */
function exampleTotal(p, terminal, parking, days) {
  const e = (p.examples || []).find((x) => x.terminal === terminal && x.parking === parking && x.days === days);
  return e && Number(e.total) > 0 ? Number(e.total) : null;
}

/** 주차장 주소에서 「영종구 ○○로」 정도만 */
function lotArea(p, type) {
  const lot = (p.lots || []).find((l) => l.type === type);
  if (!lot?.address) return '업체 페이지 참고';
  const parts = String(lot.address).split(/\s+/);
  const gu = parts.findIndex((w) => /구$|군$/.test(w));
  return esc(gu >= 0 ? parts.slice(gu, gu + 2).join(' ') : parts.slice(0, 2).join(' '));
}

function partnerLink(p) {
  return `<a href="/partners/${esc(p.id)}/">${esc(p.name)}</a>`;
}

function dataBlockHtml(page, priceData) {
  const kind = page.dataBlock;
  if (!kind || !DATA_BLOCK_TITLES[kind]) return '';
  const title = DATA_BLOCK_TITLES[kind];
  if (!priceData?.partners?.length) {
    return `      <section class="section">
        <h2>${title}</h2>
        <p>업체별 최신 내용은 <a href="/partners/">업체 비교표</a>와 각 업체 페이지에서 볼 수 있습니다.</p>
      </section>`;
  }
  const ps = priceData.partners;
  let headers = [];
  let rows = [];
  let note = '';
  if (kind === 'night') {
    headers = ['업체', '보관', '할증 시간', '회당 할증', '2터미널 추가'];
    rows = [...ps]
      .sort((a, b) => (a.night?.price ?? 1e9) - (b.night?.price ?? 1e9) || a.name.localeCompare(b.name, 'ko'))
      .map((p) => [
        partnerLink(p),
        lotText(lotsOfProducts(p)),
        p.night ? `${esc(p.night.start)}~${esc(p.night.end)}` : '없음',
        p.night ? `+${won(p.night.price)}` : '없음',
        Number(p.t2Surcharge) > 0 ? `+${won(p.t2Surcharge)}` : '없음',
      ]);
    note = '할증 시간에 맡기거나 찾으면 각각 한 번씩 붙습니다. 에어픽 비교 화면의 금액에는 이미 들어가 있습니다.';
  } else if (kind === 'ev') {
    headers = ['업체', '보관', '전기차 충전'];
    rows = [...ps]
      .sort((a, b) => Number((b.products || []).some((x) => x.ev)) - Number((a.products || []).some((x) => x.ev)))
      .map((p) => {
        const evLots = new Set((p.products || []).filter((x) => x.ev).map((x) => x.lot));
        return [partnerLink(p), lotText(lotsOfProducts(p)), evLots.size ? `<strong>가능</strong> (${lotText(evLots)})` : '안 됨'];
      });
    note = '업체가 「충전 가능」으로 등록한 상품만 가능으로 표시합니다. 충전 요금·충전량은 업체에 확인하세요.';
  } else if (kind === 'sameday') {
    headers = ['업체', '보관', '당일 예약', '운영'];
    rows = ps.map((p) => {
      const op = [...new Set((p.products || []).map((x) => x.operating).filter(Boolean))].join(', ');
      const lead = Number(p.bookingLeadHours) || 0;
      const same = p.sameDayBlocked ? '안 됨' : lead > 0 ? `가능 (입고 ${lead}시간 전 마감)` : '가능';
      return [partnerLink(p), lotText(lotsOfProducts(p)), same, esc(op || '업체 문의')];
    });
    note = '당일 예약이 가능해도 그 시간대 자리가 차면 비교 화면에 안 나옵니다. 지난 시간은 고를 수 없습니다.';
  } else if (kind === 'handoff') {
    headers = ['업체', '보관', '맡기는 방식', '출국장 인계 추가요금'];
    rows = ps.map((p) => {
      const k = handoffKinds(p);
      const way = [k.curb ? '출국장에서 기사에게' : '', k.drop ? '단기주차장에 직접 주차' : ''].filter(Boolean).join(' / ');
      const fees = [p.handoff?.curbT1, p.handoff?.curbT2].filter((n) => typeof n === 'number');
      const curbFee = !k.curb ? '—' : fees.length && Math.max(...fees) > 0 ? `+${won(Math.max(...fees))}까지` : '없음';
      return [partnerLink(p), lotText(lotsOfProducts(p)), esc(way || '업체 문의'), curbFee];
    });
    note = '정확한 만나는 곳(층·출입문)은 예약 뒤 내 예약과 접수증에 나옵니다.';
  } else if (kind === 'insurance') {
    headers = ['업체', '보험 종류 · 보험사', '보상 한도 (등록 내용)', '보험 기간 끝'];
    rows = ps.map((p) => {
      const i = p.insurance;
      if (p.insuranceExpired) return [partnerLink(p), '갱신 확인 중', '—', '—'];
      if (!i) return [partnerLink(p), '서류 확인 중', '—', '—'];
      return [
        partnerLink(p),
        `${esc(i.productName || '보험')}${i.provider ? `<br /><span class="muted">${esc(i.provider)}</span>` : ''}`,
        esc(i.coverageLimitText || '—'),
        esc(i.periodEnd ? dotDateLabel(i.periodEnd) : '—'),
      ];
    });
    note = '보험 종류마다 보상하는 사고와 범위가 다릅니다. 증권은 업체 페이지에서 볼 수 있고, 보상 여부는 업체·보험사에 확인하세요.';
  }
  else if (kind === 'indoor') {
    headers = ['업체', '실내 주차장 위치', '1터미널 실내 3일', '1터미널 실내 5일', '2터미널 추가'];
    rows = ps
      .filter((p) => lotsOfProducts(p).has('indoor'))
      .map((p) => {
        const d3 = exampleTotal(p, 'T1', '실내', 3);
        const d5 = exampleTotal(p, 'T1', '실내', 5);
        return [
          partnerLink(p),
          lotArea(p, 'indoor'),
          d3 ? won(d3) : '업체 페이지 참고',
          d5 ? won(d5) : '업체 페이지 참고',
          Number(p.t2Surcharge) > 0 ? `+${won(p.t2Surcharge)}` : '없음',
        ];
      });
    note = '야간·새벽 할증은 따로 붙습니다. 주차장 사진과 정확한 주소는 업체 페이지에 있습니다.';
  } else if (kind === 'compare') {
    headers = ['업체', '보관', '1터미널 3일부터', '야간 할증', '보험'];
    rows = ps.map((p) => {
      const lots = lotsOfProducts(p);
      const cands = [...lots].map((l) => exampleTotal(p, 'T1', l === 'indoor' ? '실내' : '야외', 3)).filter(Boolean);
      const i = p.insurance;
      return [
        partnerLink(p),
        lotText(lots),
        cands.length ? won(Math.min(...cands)) : '업체 페이지 참고',
        p.night ? `+${won(p.night.price)} (${esc(p.night.start)}~${esc(p.night.end)})` : '없음',
        p.insuranceExpired ? '갱신 확인 중' : i?.productName ? esc(i.productName) : '서류 확인 중',
      ];
    });
    note = '순위가 아니라 업체가 등록한 내용을 나란히 놓은 표입니다. 내 날짜·터미널 금액은 비교 화면에서 보세요.';
  }
  else if (kind === 'official') {
    headers = ['일정', '공식 · 실외', '입점 업체 · 야외', '공식 · 실내(프리미엄)', '입점 업체 · 실내'];
    const cell = (partner, official) => {
      if (!partner) return '—';
      const diff = official - partner;
      return diff > 0 ? `<strong>${won(partner)}</strong><br /><span class="muted">${won(diff)} 저렴</span>` : won(partner);
    };
    // 2일은 공식이 더 싼 칸이 있어 뺀다(대표 결정 12-01, 업체 홈과 같은 기준)
    rows = [3, 5, 7].map((days) => {
      const offOut = officialValet(days, '야외');
      const offIn = officialValet(days, '실내');
      return [
        `${days}일`,
        won(offOut),
        cell(lowestExample(ps, '야외', days), offOut),
        won(offIn),
        cell(lowestExample(ps, '실내', days), offIn),
      ];
    });
    note =
      `공식은 주차대행 서비스요금 ${won(AIRPORT_OFFICIAL.valetFee)}(일반차량)에 실외는 장기주차장, 실내(공식 업체의 프리미엄 — 공항 단기주차장 보관)는 단기주차장 하루 최대 요금(${won(AIRPORT_OFFICIAL.longDaily)} · ${won(AIRPORT_OFFICIAL.shortDaily)})을 날짜 수만큼 더했습니다(3일이면 3일치). ` +
      `입점 업체 금액은 1터미널에서 가장 낮은 곳 기준이고, 야간 할증은 빠져 있습니다. 공항 요금은 ${dotDateLabel(AIRPORT_OFFICIAL.asOf)} 확인.`;
  }
  else if (kind === 'terminal') {
    headers = ['업체', '보관', '2터미널 추가요금'];
    rows = [...ps]
      .sort((a, b) => (Number(a.t2Surcharge) || 0) - (Number(b.t2Surcharge) || 0) || a.name.localeCompare(b.name, 'ko'))
      .map((p) => [partnerLink(p), lotText(lotsOfProducts(p)), Number(p.t2Surcharge) > 0 ? `+${won(p.t2Surcharge)}` : '없음']);
    note = '에어픽 비교 화면의 금액에는 업체 기준에 맞춰 2터미널 추가요금이 이미 들어가 있습니다. 출국과 귀국 중 한쪽만 2터미널일 때 추가요금을 받는지는 업체마다 달라서, 예약 화면 금액과 업체 안내를 함께 확인하세요.';
  }
  const asOf = formatUpdated(priceData.asOf);
  return `      <section class="section data-block" aria-label="${esc(title)}">
        <h2>${esc(title)}</h2>
        <div class="card table-scroll">
          <table${kind === 'insurance' || kind === 'official' ? ' style="min-width:680px"' : ''}>
            <caption>${asOf ? `${asOf} 기준 · ` : ''}업체가 에어픽에 등록한 내용 · 매시간 갱신</caption>
            <thead><tr>${headers.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>
            <tbody>
${rows.map((r) => `              <tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${c}</th>` : `<td>${c}</td>`)).join('')}</tr>`).join('\n')}
            </tbody>
          </table>
        </div>
        ${note ? `<p class="muted" style="font-size:0.875rem">${note}</p>` : ''}
      </section>`;
}

function dotDateLabel(ymd) {
  const m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}.${m[2]}.${m[3]}` : String(ymd || '');
}

function renderPage(page, publishedPages, priceData) {
  const url = `https://www.에어픽.kr/guides/${page.slug}/`;
  const ctaHref = withGuideSrc(page.ctaHref || '/', page.slug);
  const secondaryHref = withGuideSrc('/', page.slug);
  // 「더 알아보기」 — 같은 주제 6개만 (전체는 /guides/ 목록, 대표 결정 12-18)
  const otherGuides = relatedGuides(page, publishedPages, 6)
    .map((p) => `<li><a href="/guides/${esc(p.slug)}/">${esc(p.h1)}</a></li>`)
    .join('\n            ');
  // 「내 일정으로 요금 보기」 상자 — 49개는 첫 화면, 주차와 관계없는 6개는 본문 아래
  const quoteBox = quoteBoxHtml(page, priceData);
  const quoteBoxTop = quoteBoxPosition(page) === 'top';

  const sectionsHtml = (page.sections || [])
    .map((sec) => {
      const body = (sec.paragraphs || []).map((p) => `<p>${p}</p>`).join('\n        ');
      const bodyAfter = (sec.paragraphsAfter || []).map((p) => `<p>${p}</p>`).join('\n        ');
      const list = sec.list
        ? `<ul>\n${sec.list.map((li) => `          <li>${li}</li>`).join('\n')}\n        </ul>`
        : '';
      const table = sec.table
        ? `<table>
          <thead><tr>${sec.table.headers.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead>
          <tbody>
${sec.table.rows
  .map(
    (row) =>
      `            <tr>${row.map((c, i) => (i === 0 ? `<th scope="row">${c}</th>` : `<td>${c}</td>`)).join('')}</tr>`
  )
  .join('\n')}
          </tbody>
        </table>`
        : '';
      return `      <section class="section">
        <h2>${sec.h2}</h2>
        ${body}
        ${list}
        ${table}
        ${subsHtml(sec.subs)}
        ${bodyAfter}
      </section>`;
    })
    .join('\n\n');

  const faqHtml = (page.faqs || [])
    .map(
      (f, i) => `        <details${i === 0 ? ' open' : ''}>
          <summary>${esc(f.q)}</summary>
          <p>${esc(f.a)}</p>
        </details>`
    )
    .join('\n');

  const updated = page.updated || page.dateModified || '';
  const published = page.published || page.datePublished || updated;
  const verified = String(page.verified || '').trim();
  const updatedLabel = formatUpdated(updated);
  const verifiedLabel = formatUpdated(verified);
  const howTo = howToJsonLd(page.howTo, url);
  const isDraft = pageStatus(page) === 'draft';

  const howToHtml =
    page.howTo?.steps?.length > 0
      ? `      <section class="section">
        <h2>${esc(page.howTo.name || '따라하기')}</h2>
        ${page.howTo.description ? `<p>${esc(page.howTo.description)}</p>` : ''}
        <ol>
${page.howTo.steps.map((s) => `          <li><strong>${esc(s.name)}</strong> — ${esc(s.text)}</li>`).join('\n')}
        </ol>
      </section>`
      : '';

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '에어픽', item: 'https://www.에어픽.kr/' },
          { '@type': 'ListItem', position: 2, name: '가이드', item: 'https://www.에어픽.kr/guides/' },
          { '@type': 'ListItem', position: 3, name: page.h1, item: url },
        ],
      },
      {
        '@type': 'Article',
        '@id': `${url}#article`,
        url,
        headline: page.h1,
        name: page.title,
        description: page.description,
        ...(published ? { datePublished: published } : {}),
        ...(updated ? { dateModified: updated } : {}),
        author: { '@type': 'Organization', name: '에어픽', url: 'https://www.에어픽.kr/' },
        publisher: { '@type': 'Organization', name: '에어픽', url: 'https://www.에어픽.kr/' },
        mainEntityOfPage: { '@type': 'WebPage', '@id': url },
        isPartOf: { '@id': 'https://www.에어픽.kr/#website' },
        breadcrumb: { '@id': `${url}#breadcrumb` },
        inLanguage: 'ko-KR',
      },
      {
        '@type': 'FAQPage',
        '@id': `${url}#faq`,
        url,
        mainEntity: faqJsonLd(page.faqs),
      },
      ...(howTo ? [howTo] : []),
    ],
  };

  const aiLinkNote = wantsAiLinkNote(page)
    ? aiLinkNoteHtml({ asOf: priceData?.asOf, ...exampleOptionsFromHref(page.ctaHref) })
    : '';

  const secondaryCta =
    page.ctaHref === '/esim'
      ? `<a class="cta secondary" href="${esc(secondaryHref)}">주차대행도 비교하기</a>`
      : `<a class="cta secondary" href="${esc(secondaryHref)}">주차대행 비교하기</a>`;

  return `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <script src="/canonical-host.js"></script>
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#0f1a2e" />
    ${isDraft ? '<meta name="robots" content="noindex,nofollow" />\n    ' : ''}<title>${esc(page.title)}</title>
    <meta name="description" content="${esc(page.description)}" />
    <link rel="canonical" href="${esc(url)}" />
    <link rel="alternate" type="application/rss+xml" title="에어픽 가이드" href="/guides/feed.xml" />
    <meta property="og:type" content="article" />
    <meta property="og:title" content="${esc(page.h1)}" />
    <meta property="og:description" content="${esc(page.description)}" />
    <meta property="og:url" content="${esc(url)}" />
    <meta property="og:image" content="https://www.에어픽.kr/brand/og-default.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:locale" content="ko_KR" />
    <meta property="og:site_name" content="에어픽" />
    ${updated ? `<meta property="article:modified_time" content="${esc(updated)}" />` : ''}
    <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48.png" />
    <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css" />
    <link rel="stylesheet" href="/seo.css?v=20261218a" />
    <script type="application/ld+json">
${JSON.stringify(graph, null, 2)}
    </script>
  </head>
  <body>
    <div class="wrap">
      ${pageChrome(page.h1)}

      <header class="hero">
        <p class="eyebrow">${esc(page.eyebrow)}</p>
        <h1>${esc(page.h1)}</h1>
        ${page.answer ? `<p class="answer"><strong>${esc(page.answer)}</strong></p>` : ''}
        ${page.lead ? `<p>${page.lead}</p>` : ''}
        ${dateMetaLine(updatedLabel, verifiedLabel)}
        ${quoteBoxTop ? '' : `<a class="cta" href="${esc(ctaHref)}">${esc(page.ctaLabel)}</a>
        ${secondaryCta}`}
      </header>

${quoteBoxTop ? quoteBox : ''}

${priceBoxHtml(page, priceData, { withCta: !quoteBoxTop })}

${dataBlockHtml(page, priceData)}

${howToHtml}

${sectionsHtml}

${quoteBoxTop ? '' : quoteBox}

      <section class="section">
        <h2>자주 묻는 질문</h2>
${faqHtml}
      </section>

${sourcesHtml(page, verifiedLabel)}

${aiLinkNote}

      <section class="section">
        <h2>더 알아보기</h2>
        <ul>
            ${otherGuides}
            <li><a href="/guides/">가이드 전체 보기</a></li>
            <li><a href="/">인천공항 주차대행 비교</a></li>
            <li><a href="/partners/">입점 업체</a></li>
            <li><a href="/esim">이심(eSIM) 제휴 할인</a></li>
            <li><a href="/faq/">자주 묻는 질문</a></li>
        </ul>
        <p style="margin-top:1.25rem">
          <a class="cta" href="${esc(ctaHref)}">${esc(page.ctaLabel)}</a>
          ${secondaryCta}
        </p>
      </section>

      <p class="footer-note">가이드는 참고용입니다. 최종 요금·규정은 비교·예약 화면과 업체·제휴사 안내를 확인해 주세요.</p>
${LEGAL_SITE_FOOTER_HTML}
    </div>
    ${seoBackScript()}
    ${guideQuoteScript()}
  </body>
</html>
`;
}

function guideListItem(p) {
  const updated = formatUpdated(p.updated || p.dateModified);
  return `        <li>
          <a href="/guides/${esc(p.slug)}/"><strong>${esc(p.h1)}</strong></a>
          <p class="guide-desc">${esc(p.description)}</p>
          ${updated ? `<p class="guide-date">업데이트 ${updated}</p>` : ''}
        </li>`;
}

function renderIndex(pages) {
  const url = 'https://www.에어픽.kr/guides/';
  const byCategory = new Map();
  for (const p of pages) {
    const cat = String(p.category || '').trim() || '기타';
    if (!byCategory.has(cat)) byCategory.set(cat, []);
    byCategory.get(cat).push(p);
  }
  const categoryBlocks = [...byCategory.entries()]
    .map(([cat, list]) => {
      const items = list.map(guideListItem).join('\n');
      return `      <section class="section">
        <h2>${esc(cat)}</h2>
        <ul class="guide-list">
${items}
        </ul>
      </section>`;
    })
    .join('\n');

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '에어픽', item: 'https://www.에어픽.kr/' },
          { '@type': 'ListItem', position: 2, name: '가이드', item: url },
        ],
      },
      {
        '@type': 'CollectionPage',
        '@id': `${url}#webpage`,
        name: '출국 전에 궁금한 것부터 · 에어픽',
        url,
        description:
          '공항주차 방식, 주차대행 비교, 터미널, 보험, 이심 준비까지 — 출국 전 자주 묻는 가이드',
        isPartOf: { '@id': 'https://www.에어픽.kr/#website' },
        breadcrumb: { '@id': `${url}#breadcrumb` },
        mainEntity: { '@id': `${url}#itemlist` },
        inLanguage: 'ko-KR',
      },
      {
        '@type': 'ItemList',
        '@id': `${url}#itemlist`,
        name: '에어픽 가이드 목록',
        numberOfItems: pages.length,
        itemListElement: pages.map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: p.h1,
          url: `https://www.에어픽.kr/guides/${p.slug}/`,
        })),
      },
    ],
  };

  return `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <script src="/canonical-host.js"></script>
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#0f1a2e" />
    <title>출국 전에 궁금한 것부터 · 에어픽</title>
    <meta
      name="description"
      content="공항주차 방식(주차대행·사설주차장·셔틀), 주차대행 비교, 터미널, 보험, 이심 준비까지 — 출국 전 자주 묻는 가이드를 모았습니다."
    />
    <link rel="canonical" href="${esc(url)}" />
    <link rel="alternate" type="application/rss+xml" title="에어픽 가이드" href="/guides/feed.xml" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="출국 전에 궁금한 것부터 · 에어픽" />
    <meta property="og:description" content="공항주차 방식·주차대행·터미널·보험·이심, 출국 전 궁금한 것부터." />
    <meta property="og:url" content="${esc(url)}" />
    <meta property="og:locale" content="ko_KR" />
    <meta property="og:site_name" content="에어픽" />
    <meta property="og:image" content="https://www.에어픽.kr/brand/og-default.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48.png" />
    <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css" />
    <link rel="stylesheet" href="/seo.css?v=20261218a" />
    <script type="application/ld+json">
${JSON.stringify(graph, null, 2)}
    </script>
  </head>
  <body>
    <div class="wrap">
      ${pageChrome('가이드')}
      <header class="hero">
        <p class="eyebrow">에어픽 가이드</p>
        <h1>출국 전에 궁금한 것부터</h1>
        <p>
          공항주차 방식 고르기, 주차대행 비교, 터미널, 보험, 이심 준비까지 — 자주 물어보시는 내용을 짧게 모았습니다.
          읽은 뒤 <a href="/">비교·예약</a>이나 <a href="/esim">이심 할인</a>으로 이어 가시면 됩니다.
        </p>
        <a class="cta" href="/">주차대행 비교·예약</a>
        <a class="cta secondary" href="/esim">이심 제휴 할인</a>
      </header>
${categoryBlocks}
      <section class="section">
        <h2>바로 비교하기</h2>
        <a class="cta" href="/">주차대행 비교하기</a>
      </section>
${LEGAL_SITE_FOOTER_HTML}
    </div>
    ${seoBackScript()}
  </body>
</html>
`;
}

function shortDesc(description, max = 80) {
  const t = String(description || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}

function buildLlmsGuideBlock(publishedPages) {
  const lines = publishedPages.map(
    (p) =>
      `- ${p.h1}: https://www.에어픽.kr/guides/${p.slug}/ — ${shortDesc(p.description)}`
  );
  return [
    LLMS_START,
    '## 가이드',
    ...lines,
    `- 가이드 목록: https://www.에어픽.kr/guides/`,
    LLMS_END,
  ].join('\n');
}

async function patchLlmsGuides(publishedPages) {
  let raw = await readFile(llmsPath, 'utf8');
  const block = buildLlmsGuideBlock(publishedPages);
  const start = raw.indexOf(LLMS_START);
  const end = raw.indexOf(LLMS_END);
  if (start >= 0 && end > start) {
    raw = `${raw.slice(0, start)}${block}${raw.slice(end + LLMS_END.length)}`;
  } else {
    // 마커 없으면 「## 핵심 페이지」 앞에 삽입
    const anchor = raw.indexOf('## 핵심 페이지');
    if (anchor >= 0) {
      raw = `${raw.slice(0, anchor)}${block}\n\n${raw.slice(anchor)}`;
    } else {
      raw = `${raw.trimEnd()}\n\n${block}\n`;
    }
  }
  // auto 블록 밖의 /guides/ 줄 제거 (허브·개별 URL 중복 방지)
  const s = raw.indexOf(LLMS_START);
  const e = raw.indexOf(LLMS_END);
  if (s >= 0 && e > s) {
    const before = raw.slice(0, s);
    const mid = raw.slice(s, e + LLMS_END.length);
    const after = raw.slice(e + LLMS_END.length);
    const stripGuideBullets = (chunk) =>
      chunk
        .split('\n')
        .filter((line) => !/https:\/\/www\.에어픽\.kr\/guides\//.test(line))
        .join('\n');
    raw = `${stripGuideBullets(before)}${mid}${stripGuideBullets(after)}`;
  }

  await writeFile(llmsPath, raw.replace(/\n{3,}/g, '\n\n'), 'utf8');
  console.log('[guides] patched public/llms.txt guides section');
}

/** XML 본문용 — 가이드 설명에 <strong> 같은 태그가 섞여 있어 글자만 남긴다 */
function xmlText(s) {
  return String(s ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** YYYY-MM-DD → RSS 날짜 (한국 시간 오전 9시) */
function rssDate(ymd) {
  const d = new Date(`${String(ymd).slice(0, 10)}T09:00:00+09:00`);
  return Number.isNaN(d.getTime()) ? '' : d.toUTCString();
}

/**
 * 가이드 RSS — 네이버 서치어드바이저·검색엔진이 새 글·고친 글을 빨리 가져가게.
 * 고친 날(updated)이 최근인 글이 위로 온다.
 */
function renderRss(pages) {
  const sorted = [...pages].sort((a, b) =>
    String(b.updated || b.published || '').localeCompare(String(a.updated || a.published || ''))
  );
  const latest = sorted[0] ? sorted[0].updated || sorted[0].published : '';
  const items = sorted
    .map((p) => {
      // 피드 안 주소는 ASCII(퓨니코드)로 — 한글 주소를 못 읽는 수집기가 있다
      const link = `https://www.xn--oh5b1bw17d.kr/guides/${p.slug}/`;
      const pub = rssDate(p.updated || p.published);
      return [
        '    <item>',
        `      <title>${xmlText(p.h1 || p.title)}</title>`,
        `      <link>${link}</link>`,
        `      <guid isPermaLink="true">${link}</guid>`,
        `      <description>${xmlText(p.description)}</description>`,
        p.category ? `      <category>${xmlText(p.category)}</category>` : '',
        pub ? `      <pubDate>${pub}</pubDate>` : '',
        '    </item>',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>에어픽 가이드 — 인천공항 주차대행</title>
    <link>https://www.xn--oh5b1bw17d.kr/guides/</link>
    <atom:link href="https://www.xn--oh5b1bw17d.kr/guides/feed.xml" rel="self" type="application/rss+xml" />
    <description>인천공항 주차대행 이용 방법, 요금, 업체 고르는 기준, 주의할 점을 정리한 에어픽 가이드</description>
    <language>ko</language>
${latest ? `    <lastBuildDate>${rssDate(latest)}</lastBuildDate>\n` : ''}${items}
  </channel>
</rss>
`;
}

async function cleanGuideDirs(keepSlugs) {
  const keep = new Set(keepSlugs);
  let entries = [];
  try {
    entries = await readdir(outRoot, { withFileTypes: true });
  } catch {
    return;
  }
  for (const ent of entries) {
    if (!ent.isDirectory()) continue;
    if (keep.has(ent.name)) continue;
    await rm(path.join(outRoot, ent.name), { recursive: true, force: true });
    console.log(`[guides] removed stale /guides/${ent.name}/`);
  }
}

async function main() {
  const raw = await readFile(dataPath, 'utf8');
  const { pages: rawPages } = JSON.parse(raw);
  if (!Array.isArray(rawPages) || rawPages.length === 0) {
    throw new Error('data/guides/pages.json: pages[] 가 비어 있습니다.');
  }

  // 오늘 요금 상자 — 3일 넘게 지난 요금이면 쓰지 않는다
  let priceData = null;
  try {
    const pd = JSON.parse(await readFile(profilesPath, 'utf8'));
    const ageDays = (Date.now() - Date.parse(pd.generatedAt || 0)) / 86400000;
    if (Array.isArray(pd.partners) && pd.partners.length && ageDays <= 3) priceData = pd;
    else console.log(`[guides] price box off (profiles ${Number.isFinite(ageDays) ? ageDays.toFixed(1) + 'd old' : 'invalid'})`);
  } catch {
    console.log('[guides] price box off (no profiles — run npm run pricing first)');
  }

  // {{토큰}} → B2B 값 (없으면 | 뒤 문장)
  const pages = resolveTokens(rawPages, buildTokens(priceData));

  const publishedPages = pages.filter(isPublished);
  const draftPages = pages.filter((p) => pageStatus(p) === 'draft');
  const outputPages = includeDraft ? [...publishedPages, ...draftPages] : publishedPages;

  if (!includeDraft && draftPages.length > 0) {
    console.log(`[guides] skip ${draftPages.length} draft (set AIRPICK_GUIDES_INCLUDE_DRAFT=1 for preview)`);
  }

  await mkdir(outRoot, { recursive: true });
  await cleanGuideDirs(outputPages.map((p) => p.slug));
  await writeFile(path.join(outRoot, 'index.html'), renderIndex(publishedPages), 'utf8');

  for (const page of outputPages) {
    const dir = path.join(outRoot, page.slug);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, 'index.html'), renderPage(page, publishedPages, priceData), 'utf8');
    console.log(`[guides] wrote /guides/${page.slug}/${pageStatus(page) === 'draft' ? ' (draft)' : ''}`);
  }
  console.log(`[guides] wrote /guides/ index (${publishedPages.length} published)`);
  await writeFile(path.join(outRoot, 'feed.xml'), renderRss(publishedPages), 'utf8');
  console.log('[guides] wrote /guides/feed.xml');

  await patchLlmsGuides(publishedPages);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
