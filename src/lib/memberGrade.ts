import { getApp } from 'firebase/app';
import { getFunctions, httpsCallable } from 'firebase/functions';

/** 에어픽 등급 (B2B Functions getMyGrade). 계산은 서버 한 곳에서만 한다. */
export type MemberGrade = {
  days: number;
  gradeId: 'gold' | 'silver' | 'basic';
  gradeName: string;
  discountRate: number;
  nextGradeName: string | null;
  daysToNext: number;
};

export async function fetchMyGrade(): Promise<MemberGrade> {
  const call = httpsCallable<Record<string, never>, MemberGrade>(
    getFunctions(getApp(), 'asia-northeast3'),
    'getMyGrade'
  );
  const res = await call({});
  return res.data;
}

/** 등급 할인이 실제 예약에 적용되는 날 (약관 개정 안내와 같은 날) */
export const GRADE_DISCOUNT_START = '2027-01-01';

/** 등급 카드 아래 한 줄 */
export function gradeSubline(grade: MemberGrade, today: string): string {
  const before = today < GRADE_DISCOUNT_START;
  if (grade.discountRate > 0) {
    const pct = Math.round(grade.discountRate * 100);
    return before ? `1월부터 예약 금액 ${pct}% 할인` : `예약 금액 ${pct}% 할인 중`;
  }
  if (grade.nextGradeName) return `${grade.nextGradeName}까지 ${grade.daysToNext}일 남았어요`;
  return `최근 1년 ${grade.days}일 이용`;
}
