/** 서울 날짜 도우미 — 마이페이지·여정 카드용. (공항 출발편 조회 API 호출부는 옛 지도 홈과 함께 정리됨 2026-12-14) */
export function todaySeoulYmd(): string {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = Object.fromEntries(fmt.formatToParts(new Date()).map((p) => [p.type, p.value]));
  return `${parts.year}${parts.month}${parts.day}`;
}

export function ymdToInputValue(ymd: string): string {
  if (ymd.length !== 8) return '';
  return `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`;
}

export function inputValueToYmd(value: string): string {
  return value.replace(/\D/g, '').slice(0, 8);
}
