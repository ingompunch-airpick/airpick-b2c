import { formatDateDisplay, todayYmd } from './dates';

/**
 * 입고일~출고일 사이 모든 날짜 (YYYY-MM-DD, 로컬 기준).
 * 만차(parkingCap) 등 구간 계산용 — blockedDates 검사에는 쓰지 않음.
 */
export function datesInRange(startYmd: string, endYmd: string): string[] {
  const parse = (ymd: string) => {
    const [y, m, d] = ymd.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  };

  const start = parse(startYmd);
  const end = parse(endYmd);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return [startYmd];

  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);

  const dates: string[] = [];
  const cur = new Date(start);
  while (cur <= end) {
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, '0');
    const d = String(cur.getDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${d}`);
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

export type BookingPolicyCheck =
  | { allowed: true }
  | { allowed: false; reason: 'closed' }
  | { allowed: false; reason: 'same_day' }
  | { allowed: false; reason: 'lead'; leadHours: number }
  | { allowed: false; reason: 'blocked'; blockedDates: string[] };

/** B2B `bookingLeadHours` — 0~24 정수, 그 밖은 0(마감 없음). 서버(functions/bookingPolicy)와 같게 */
export function normalizeBookingLeadHours(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(24, Math.floor(n)));
}

/**
 * 입고 N시간 전 마감이 지났는지 — 입고 일시는 한국 시간.
 * 서버 `intakeLeadClosed`와 같은 계산: 지금 ≥ 입고 시각 − N시간이면 마감. 시각이 없으면 판단 안 함.
 */
export function intakeLeadClosed(
  departureDate: string,
  departureTime: string,
  leadHours: number,
  nowMs: number = Date.now()
): boolean {
  const lead = normalizeBookingLeadHours(leadHours);
  const dateM = String(departureDate || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  const timeM = String(departureTime || '').trim().slice(0, 5).match(/^(\d{2}):(\d{2})$/);
  if (!dateM || !timeM || lead <= 0) return false;
  const intakeMs = Date.UTC(
    Number(dateM[1]),
    Number(dateM[2]) - 1,
    Number(dateM[3]),
    Number(timeM[1]) - 9,
    Number(timeM[2]),
    0,
    0
  );
  return nowMs >= intakeMs - lead * 60 * 60 * 1000;
}

/**
 * 예약 마감 정책 — B2B·Cloud Functions·홈과 동일.
 * blockedDates는 **입고일(departureDate)만** 검사. 출고일·중간일은 허용.
 */
export function checkBookingPolicy(
  departureDate: string,
  _arrivalDate: string,
  isOpen: boolean,
  blockedDates: string[],
  sameDayBookingBlocked = false,
  /** 입고 N시간 전 마감 (B2B bookingLeadHours) */
  bookingLeadHours = 0,
  /** 입고 시각 HH:mm (한국 시간). 없으면 시간 마감은 판단 안 함 */
  departureTime = ''
): BookingPolicyCheck {
  if (!isOpen) return { allowed: false, reason: 'closed' };

  if (sameDayBookingBlocked && departureDate === todayYmd()) {
    return { allowed: false, reason: 'same_day' };
  }

  const leadHours = normalizeBookingLeadHours(bookingLeadHours);
  if (intakeLeadClosed(departureDate, departureTime, leadHours)) {
    return { allowed: false, reason: 'lead', leadHours };
  }

  const dep = String(departureDate || '').trim().slice(0, 10);
  if (dep && blockedDates.includes(dep)) {
    return { allowed: false, reason: 'blocked', blockedDates: [dep] };
  }

  return { allowed: true };
}

export function bookingPolicyMessage(
  check: Exclude<BookingPolicyCheck, { allowed: true }>,
  departureDate: string,
  _arrivalDate: string
): string {
  if (check.reason === 'closed') {
    return '현재 이 업체는 전체 예약이 마감된 상태입니다.';
  }

  if (check.reason === 'same_day') {
    return '이 업체는 당일 예약을 받지 않습니다. 다른 날짜를 선택하거나 업체로 문의해 주세요.';
  }

  if (check.reason === 'lead') {
    return `이 업체는 입고 ${check.leadHours}시간 전에 예약을 마감합니다. 다른 업체를 선택하거나 업체로 문의해 주세요.`;
  }

  const dep = formatDateDisplay(departureDate);
  return `선택하신 입고일(${dep})은 예약이 마감된 날짜입니다.`;
}

type PolicyCompany = {
  isOpen?: boolean;
  blockedDates?: string[];
  sameDayBookingBlocked?: boolean;
  bookingLeadHours?: number;
};
type PolicySearch = { departureDate: string; arrivalDate: string; departureTime?: string };

/** 검색 일정 기준 업체 접수 규칙 검사 */
export function checkCompanyForSearch(company: PolicyCompany, search: PolicySearch): BookingPolicyCheck {
  return checkBookingPolicy(
    search.departureDate,
    search.arrivalDate,
    company.isOpen !== false,
    company.blockedDates ?? [],
    company.sameDayBookingBlocked === true,
    company.bookingLeadHours ?? 0,
    search.departureTime ?? ''
  );
}

/** 비교 목록 · 검색 일정 기준 예약 불가(만차·마감) */
export function isCompanySoldOutForSearch(company: PolicyCompany, search: PolicySearch): boolean {
  return !checkCompanyForSearch(company, search).allowed;
}
