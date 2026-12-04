import { RESERVATION_CREATED_BY } from '../constants/reservationSource';
import type { Reservation } from '../types';
import { kstCheckInDate } from './refundPolicy';

/** 손님 직접 취소 마감 — 입고 24시간 전. 업체 문서의 시간은 쓰지 않는다. */
export const DEFAULT_CANCEL_CUTOFF_HOURS = 24;

/** 셀프 취소 가능한 상태 (입고 전) */
const CANCELLABLE_STATUSES = new Set(['pending', 'scheduled', 'pending_in']);

export function getCancelCutoffHours(): number {
  return DEFAULT_CANCEL_CUTOFF_HOURS;
}

/**
 * 입고 예정 시각 (Date) — 파싱 실패 시 null.
 * 환불 계산(refundPolicy)과 같은 한국 시간 기준 — 휴대폰 시간대가 달라도 마감이 어긋나지 않게.
 */
export function parseCheckInDate(reservation: Reservation): Date | null {
  return kstCheckInDate(reservation.departureDate, reservation.departureTime);
}

/** 한국 시간 기준 'M월 D일 HH:mm' */
function formatKstMonthDayTime(d: Date): string {
  const parts = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('month')}월 ${get('day')}일 ${get('hour').padStart(2, '0')}:${get('minute').padStart(2, '0')}`;
}

export interface CancelEligibility {
  cancellable: boolean;
  /** 사용자 안내 문구 */
  reason?: string;
}

/** 에어픽 직접 예약 · 입고 마감 전만 셀프 취소 허용 */
export function getCancelEligibility(
  reservation: Reservation,
  now: Date = new Date()
): CancelEligibility {
  if (reservation.status === 'cancelled') {
    return { cancellable: false, reason: '이미 취소된 예약입니다.' };
  }
  if (reservation.createdBy !== RESERVATION_CREATED_BY.AIRPICK_B2C) {
    return {
      cancellable: false,
      reason: '이 예약은 예약하신 경로에서 취소해 주세요.',
    };
  }
  if (!CANCELLABLE_STATUSES.has(reservation.status)) {
    return {
      cancellable: false,
      reason: '입고 이후에는 앱에서 취소할 수 없습니다. 업체로 문의해 주세요.',
    };
  }

  const checkIn = parseCheckInDate(reservation);
  if (!checkIn) return { cancellable: true };

  // 결제한 예약 — 맡기는 시각 전까지 취소 가능(24시간 전 100%, 그 뒤 50% 환불)
  if (reservation.paymentStatus === 'paid' || reservation.paymentStatus === 'awaiting') {
    if (now >= checkIn) {
      return {
        cancellable: false,
        reason: '맡기는 시각이 지나 앱에서 취소할 수 없어요. 카카오 채널로 문의해 주세요',
      };
    }
    return { cancellable: true };
  }

  const cutoffHours = getCancelCutoffHours();
  const deadline = new Date(checkIn.getTime() - cutoffHours * 60 * 60 * 1000);
  if (now > deadline) {
    return {
      cancellable: false,
      reason: '무료 취소 기간이 지났어요. 업체로 문의해 주세요',
    };
  }

  return { cancellable: true };
}

/** 무료 취소 마감 시각 (입고 − 24시간). 파싱 실패 시 null */
export function getCancelDeadline(reservation: Reservation): Date | null {
  const checkIn = parseCheckInDate(reservation);
  if (!checkIn) return null;
  return new Date(checkIn.getTime() - getCancelCutoffHours() * 60 * 60 * 1000);
}

/** 예: 3월 24일 10:00까지 무료 취소 */
export function formatFreeCancelUntilLine(
  reservation: Reservation,
  now: Date = new Date()
): string | null {
  // 결제한 예약은 취소 창에서 환불 금액을 보여 준다
  if (reservation.paymentStatus === 'paid' || reservation.paymentStatus === 'awaiting') return null;
  const deadline = getCancelDeadline(reservation);
  if (!deadline) return null;
  if (now > deadline) {
    return '무료 취소 기간이 지났어요. 업체로 문의해 주세요';
  }
  return `${formatKstMonthDayTime(deadline)}까지 무료 취소`;
}
