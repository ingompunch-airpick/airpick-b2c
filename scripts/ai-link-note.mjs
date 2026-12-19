/**
 * 일정이 채워진 예약 링크 안내 — 가이드·요금·업체 페이지 아래에 같은 글을 넣는다.
 *
 * - 사람과 AI에게 같은 내용으로 보인다(숨긴 글 없음).
 * - 예시 날짜는 빌드할 때마다 오늘 이후로 맞춘다(지난 날짜 예시를 AI가 그대로 베끼지 않게).
 * - 개인정보는 주소에 넣지 않는다는 안내를 같이 적는다.
 */

const SITE = 'https://www.에어픽.kr';
/** 예시는 기준일 2주 뒤에 맡기는 일정 */
const EXAMPLE_OFFSET_DAYS = 14;
const EXAMPLE_NIGHTS = 3;
/** 한 번에 예약할 수 있는 최대 일수(앱 규칙)를 넘는 예시는 만들지 않는다 */
const MAX_EXAMPLE_NIGHTS = 89;

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function kstTodayYmd(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** 날짜만 더하기 — 시간대와 상관없이 달력 날짜로 계산 */
export function addDaysYmd(ymd, days) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function diffDaysYmd(fromYmd, toYmd) {
  const [y1, m1, d1] = fromYmd.split('-').map(Number);
  const [y2, m2, d2] = toYmd.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

/** 예시 일정 — 기준일 2주 뒤에 맡기고 nights 일 뒤에 찾는다 */
export function exampleStay(asOfYmd, nights = EXAMPLE_NIGHTS) {
  const asOf = YMD_RE.test(asOfYmd || '') ? asOfYmd : kstTodayYmd();
  const inYmd = addDaysYmd(asOf, EXAMPLE_OFFSET_DAYS);
  return { inYmd, outYmd: addDaysYmd(inYmd, nights) };
}

/**
 * 글 안의 예시 주소 날짜(in=…&out=…)를 오늘 이후로 다시 맞춘다.
 * 맡기는 기간(며칠)과 시각은 그대로 두고 날짜만 옮긴다. 같은 기준일로 여러 번 돌려도 결과가 같다.
 * llms.txt 와 /ai-booking/ 처럼 손으로 쓴 글에 쓴다(`&`, `&amp;` 둘 다).
 */
export function refreshExampleDates(text, asOfYmd) {
  const asOf = YMD_RE.test(asOfYmd || '') ? asOfYmd : kstTodayYmd();
  return String(text).replace(
    /in=(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(&(?:amp;)?)out=(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/g,
    (_all, inYmd, inTime, amp, outYmd, outTime) => {
      const stay = diffDaysYmd(inYmd, outYmd);
      const nights = Number.isFinite(stay) && stay >= 1 ? Math.min(stay, MAX_EXAMPLE_NIGHTS) : EXAMPLE_NIGHTS;
      const next = exampleStay(asOf, nights);
      return `in=${next.inYmd}T${inTime}${amp}out=${next.outYmd}T${outTime}`;
    }
  );
}

/** 예시 주소 한 줄 */
export function exampleBookingUrl({ asOf, terminal = 'T1', parking = 'indoor', partnerId = '' } = {}) {
  const { inYmd, outYmd } = exampleStay(asOf);
  const t = terminal === 'T2' ? 'T2' : 'T1';
  const lot = parking === 'outdoor' ? 'outdoor' : 'indoor';
  const partner = partnerId ? `&partner=${encodeURIComponent(partnerId)}` : '';
  return `${SITE}/?terminal=${t}&parking=${lot}&in=${inYmd}T10:00&out=${outYmd}T10:00${partner}&src=ai_agent`;
}

/** 페이지 버튼 주소(/?terminal=T2 등)에 적힌 터미널·실내/야외를 예시에도 그대로 쓴다 */
export function exampleOptionsFromHref(href) {
  const q = String(href || '').split('?')[1] || '';
  const params = new URLSearchParams(q);
  const out = {};
  if (params.get('terminal') === 'T2') out.terminal = 'T2';
  if (params.get('parking') === 'outdoor') out.parking = 'outdoor';
  return out;
}

/**
 * 페이지 아래에 넣는 안내 한 단락.
 * partnerId 를 주면 그 업체 상세가 바로 열리는 주소로 보여 준다.
 */
export function aiLinkNoteHtml({ asOf, terminal = 'T1', parking = 'indoor', partnerId = '', partnerName = '' } = {}) {
  const url = exampleBookingUrl({ asOf, terminal, parking, partnerId });
  const what = partnerId
    ? `${partnerName ? `${partnerName} ` : '이 업체 '}요금과 예약 화면이`
    : '업체별 요금이';
  const partnerHint = partnerId
    ? ''
    : ' 업체를 이미 골랐으면 끝에 <code>&amp;partner=업체ID</code>를 붙입니다.';
  const quoteUrl = exampleQuoteUrl({ asOf, terminal, parking, partnerId });
  return `      <section class="section" id="ai-link">
        <h2>AI 비서에게 예약을 맡길 때</h2>
        <p>아래 형식의 주소를 열면 터미널과 일정이 채워진 채로 ${esc(what)} 바로 보입니다. 사람이 눌러도 똑같이 열립니다.</p>
        <p style="overflow-wrap:anywhere"><code>${esc(url)}</code></p>
        <p>요금만 글자로 먼저 확인하려면 같은 칸을 <code>/quote</code>에 붙입니다. 화면을 조작하지 못하는 AI도 그 일정의 업체별 총액을 읽을 수 있습니다.</p>
        <p style="overflow-wrap:anywhere"><code>${esc(quoteUrl)}</code></p>
        <p class="muted">terminal은 T1·T2, parking은 indoor(실내)·outdoor(야외), in·out은 차를 맡기는 시각·찾는 시각(한국 시간)입니다. 날짜는 예시라 오늘 이후로 바꿔 넣습니다.${partnerHint} 이름·연락처·차량번호는 주소에 넣지 않고 예약 화면에서 입력합니다. <a href="/ai-booking/">AI 예약 안내 전체 보기</a></p>
      </section>`;
}

/** 같은 일정의 요금을 글자로 보여 주는 견적 주소 예시 */
export function exampleQuoteUrl({ asOf, terminal = 'T1', parking = 'indoor', partnerId = '' } = {}) {
  const { inYmd, outYmd } = exampleStay(asOf);
  const t = terminal === 'T2' ? 'T2' : 'T1';
  const lot = parking === 'outdoor' ? 'outdoor' : 'indoor';
  const partner = partnerId ? `&partner=${encodeURIComponent(partnerId)}` : '';
  return `${SITE}/quote?terminal=${t}&parking=${lot}&in=${inYmd}T10:00&out=${outYmd}T10:00${partner}`;
}
