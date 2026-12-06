/**
 * 예약 창 단계별 기록 — 어디서 멈추는지 보기 위함 (사람·AI 에이전트).
 * 이름·전화·차량번호 같은 값은 보내지 않는다. 단계 이름, 틀린 칸 이름, 유입 경로만.
 * 받는 곳: /api/visit (kind=funnel) → Functions recordVisit → b2cShortPathStats/airpick/funnel/{날짜}
 * 유입 경로는 source 가 아니라 from 으로 보낸다 — 예전 recordVisit 은 source 가 없으면 버리므로
 * 함수가 배포되기 전에 이 기록이 방문 수에 섞이지 않는다.
 */
import { peekAcquisition, peekLastAcquisition } from '../utils/acquisition';
import type { BookingFieldKey } from '../utils/bookingFormCheck';
import { isInternalDevice } from '../utils/internalDevice';
import { clarityEvent } from './clarity';

export type BookingFunnelStep = 'open' | 'invalid' | 'confirm' | 'done' | 'fail';

export function trackBookingStep(
  step: BookingFunnelStep,
  opts: { companyId?: string; fields?: BookingFieldKey[] } = {}
): void {
  if (typeof window === 'undefined' || import.meta.env.DEV) return;
  if (isInternalDevice()) return;
  // Clarity: 이 단계까지 간 녹화만 골라 보기 (예: booking_confirm 후 나간 사람)
  // 완료는 확인 화면에서만 나온다. Clarity 는 30분 넘게 멈추면 녹화(세션)를 새로 끊는데,
  // 확인 화면에 오래 머문 뒤 접수하면 새 녹화엔 완료만 남아 「완료 > 확인」이 된다 → 완료 때 확인도 같이 남긴다.
  if (step === 'done') clarityEvent('booking_confirm');
  clarityEvent(`booking_${step}`);
  const fields = (opts.fields ?? []).slice(0, 8);
  // 같은 탭에서 같은 단계를 여러 번 세지 않는다 (틀린 칸 조합이 바뀌면 따로 센다)
  const onceKey = `b2c.funnel.${step}.${opts.companyId ?? ''}.${fields.join(',')}`;
  try {
    if (sessionStorage.getItem(onceKey)) return;
    sessionStorage.setItem(onceKey, '1');
  } catch {
    /* private mode — 그냥 보낸다 */
  }
  const hit = peekLastAcquisition() ?? peekAcquisition();
  const body = JSON.stringify({
    kind: 'funnel',
    step,
    from: hit?.source || 'direct',
    fields,
    auto: typeof navigator !== 'undefined' && navigator.webdriver === true,
  });
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/visit', new Blob([body], { type: 'text/plain' }));
    } else {
      void fetch('/api/visit', { method: 'POST', body, keepalive: true });
    }
  } catch {
    /* 기록 실패는 예약에 영향 없음 */
  }
}
