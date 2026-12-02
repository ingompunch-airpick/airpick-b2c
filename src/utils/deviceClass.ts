/**
 * 방문·예약 기기 — 본사 유입 화면에서 PC·모바일을 나눠 광고 입찰을 정하는 데 쓴다.
 * 태블릿(아이패드 포함)은 모바일로 센다.
 */
export function deviceClass(): 'mobile' | 'pc' {
  if (typeof navigator === 'undefined') return 'pc';
  const ua = navigator.userAgent || '';
  if (/Mobi|Android|iPhone|iPad|iPod|Windows Phone/i.test(ua)) return 'mobile';
  // iPadOS 13+ 는 맥처럼 보이지만 터치가 된다
  if (/Macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1) return 'mobile';
  return 'pc';
}
