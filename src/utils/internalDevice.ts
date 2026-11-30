/**
 * 내부(대표·직원) 기기 표시 — 우리끼리 둘러보거나 테스트 예약한 것이 유입·예약 통계에 섞이지 않게.
 * 한 번 `?internal=1` 로 들어오면 이 브라우저는 계속 내부로 본다. `?internal=0` 이면 해제.
 * 내부 기기에서는 방문·예약 단계 기록을 보내지 않고, 예약에 internalTest: true 를 붙인다.
 * (seo-back.js 도 같은 localStorage 키를 본다)
 */
export const INTERNAL_DEVICE_KEY = 'airpick.internal';

export function syncInternalFlagFromSearch(search: string): void {
  try {
    const v = new URLSearchParams(search).get('internal');
    if (v === '1') localStorage.setItem(INTERNAL_DEVICE_KEY, '1');
    else if (v === '0') localStorage.removeItem(INTERNAL_DEVICE_KEY);
  } catch {
    /* 저장이 막힌 브라우저 — 표시 안 함 */
  }
}

export function isInternalDevice(): boolean {
  try {
    return localStorage.getItem(INTERNAL_DEVICE_KEY) === '1';
  } catch {
    return false;
  }
}
