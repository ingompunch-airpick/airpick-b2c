/**
 * 홈 「예약 성장」 블록 숫자 — 대표가 직접 준 값 (자동 집계 아님).
 * 숫자를 바꿀 땐 이 파일만 고치면 된다. 누적 합계·막대 높이는 아래 값으로 자동 계산.
 *
 * - months: 마감된 달의 실제 예약 건수
 * - current: 진행 중인 달. actual = 기준일까지 실제 예약, projected = 월말 예상(대표 추정)
 *   예상치는 화면에서 점선·연한 색 + 「예상」 표기로 실제와 구분한다. 월이 끝나면 months로 옮기고 실제 숫자로 바꿀 것.
 */
export const BOOKING_GROWTH = {
  /** 기준일 — 화면에 「12월 6일 기준」으로 표시 */
  asOfLabel: '12월 6일 기준',
  months: [
    { label: '6월', count: 79 },
    { label: '7월', count: 178 },
    { label: '8월', count: 327 },
    { label: '9월', count: 341 },
    { label: '10월', count: 370 },
    { label: '11월', count: 485 },
  ],
  current: { label: '12월', actual: 504, projected: 2000 },
  /** 제목·감사 문구 — 예약 건수를 「차를 맡긴 건수」처럼 쓰지 않는다(12월 예약 다수는 아직 이용 전) */
  title: '믿고 맡겨 주셔서 감사합니다',
  thanks: '6개월 동안 2,200건 넘게 예약해 주셨어요.',
  promise: '앞으로도 꼼꼼하게 확인한 업체만 소개할게요.',
  /** 큰 숫자 — 실제 누적(예상치 제외)을 내림한 값. 실제 합계보다 크게 쓰지 말 것 */
  totalDisplay: '2,200',
} as const;

/** 실제 누적 예약(예상치 제외) */
export const BOOKING_GROWTH_ACTUAL_TOTAL =
  BOOKING_GROWTH.months.reduce((sum, m) => sum + m.count, 0) + BOOKING_GROWTH.current.actual;
