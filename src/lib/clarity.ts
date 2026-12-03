/**
 * Microsoft Clarity 연결 (public/clarity.js 가 켤 때만 window.clarity 가 생긴다).
 * 이름·전화·차량번호 같은 값은 절대 넘기지 않는다 — 경로 이름·단계 이름만.
 */
type ClarityFn = (...args: unknown[]) => void;

declare global {
  interface Window {
    clarity?: ClarityFn;
  }
}

const KEY_RE = /^[a-z0-9_-]{1,40}$/;

/** 녹화를 걸러 볼 태그 (예: source=google) */
export function claritySet(key: string, value: string | undefined | null): void {
  if (typeof window === 'undefined' || typeof window.clarity !== 'function') return;
  if (!value || !KEY_RE.test(key)) return;
  try {
    window.clarity('set', key, String(value).slice(0, 40));
  } catch {
    /* 분석 도구 오류는 화면에 영향 없음 */
  }
}

/** 행동 표시 (예: booking_open). Clarity 에서 이 행동이 있었던 녹화만 골라 볼 수 있다 */
export function clarityEvent(name: string): void {
  if (typeof window === 'undefined' || typeof window.clarity !== 'function') return;
  if (!KEY_RE.test(name)) return;
  try {
    window.clarity('event', name);
  } catch {
    /* 분석 도구 오류는 화면에 영향 없음 */
  }
}
