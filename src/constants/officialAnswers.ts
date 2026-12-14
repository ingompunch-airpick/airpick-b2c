/**
 * AEO·카카오·음성·FAQ 공통 짧은 답 (40~60자 전후).
 * public/faq · Support FAQ · docs/aeo · /facts 와 동기. 알림톡 문구도 여기 기준으로 맞춘다.
 */
import { AIRPICK_AVAILABILITY_NOTE, AIRPICK_DEFINITION, COMPANY_LEGAL } from './companyLegal';
import { formatPhoneDisplay } from '../utils/contact';

export const SHORT_ANSWERS = {
  whatIs: AIRPICK_DEFINITION,
  privateLot: `아직은 아닙니다. ${AIRPICK_AVAILABILITY_NOTE}`,
  lookup: '카카오 회원 예약은 예약 탭에서 로그인하면 바로 보입니다. 비회원 예약은 차량번호(또는 연락처)와 비밀번호 4자리로 조회합니다.',
  lookupFail: '차량번호·연락처와 비밀번호 4자리가 같은지 확인한 뒤 다시 시도해 주세요. 카카오 회원으로 예약했다면 로그인해 주세요.',
  bookHow: '홈에서 터미널, 실내·야외, 날짜를 고른 뒤 업체를 비교하고 접수합니다.',
  pickup: '픽업지는 업체와 터미널마다 다릅니다. 접수 후 내 예약과 접수증에서 확인합니다.',
  cancel: '입고 24시간 전이면 예약 탭에서 무료 취소할 수 있습니다. 그 이후·입고 후는 업체에 문의하세요.',
  payCard:
    '온라인 결제(카드·간편결제)를 준비 중이며, 오픈 전까지는 현장에서 결제합니다.',
  photos: '입고·출고 처리 후 기사가 찍은 사진이 예약 탭에 올라옵니다.',
  locationInsurance: '입점 예약이면 예약 카드의 주차 위치·보험 블록에서 확인합니다.',
  contact:
    '현장·차량은 업체 문의, 앱·조회는 FAQ·고객센터(0507-1328-5746, 09:00~18:00)입니다.',
  esimBuy: '아니요. 제휴 할인 링크로 이동해, 제휴사에서 구매·개통합니다.',
  esimType: '최신폰 eSIM 지원이면 이심(eSIM), 아니면 실물 유심을 고르세요.',
  esimPrice: '할인은 제휴사 사이트 기준입니다. 결제 전 최종 금액을 확인하세요.',
  leaveBy:
    '에어픽 홈에는 집에서 나설 시각 계산기가 없습니다. 항공권과 공항 권장 도착 시각을 기준으로 직접 잡으세요.',
  leaveByBuffer:
    '주차대행을 쓰면 차 맡기는 시각이 공항 도착 목표가 됩니다. 집에서의 이동 시간은 지도 앱으로 확인하세요.',
  longLotVsValet:
    '장기주차는 셔틀 등 공항 이동을 따로 보고, 주차대행은 업체별 픽업 방식을 예약 전에 확인하세요.',
} as const;

/** 카카오 자동응답·상담 첫 멘트 */
export const KAKAO_BRAND_REPLY = [
  AIRPICK_DEFINITION,
  AIRPICK_AVAILABILITY_NOTE,
  `고객센터 ${formatPhoneDisplay(COMPANY_LEGAL.phone)} · ${COMPANY_LEGAL.supportHours}`,
  '예약 조회는 앱 하단 「예약」 탭 · FAQ https://www.에어픽.kr/faq/',
  '현장·차량 문의는 예약 카드 「업체 문의」로 주차장에 연락해 주세요.',
].join('\n');

/** 음성·짧은 브랜드 답변 (한 호흡) */
export const VOICE_BRAND_BLURB =
  '에어픽은 인천공항 주차대행과 사설주차장을 비교하고 예약하는 공항주차 서비스입니다. 지금은 주차대행부터 예약할 수 있습니다. 이심은 제휴 할인으로 안내합니다. 고객센터는 공일공 이오오육 오칠사육, 아홉시부터 열여덟시까지입니다.';

/** 음성·고객센터만 */
export const VOICE_SUPPORT_BLURB = `에어픽 고객센터 번호는 ${formatPhoneDisplay(COMPANY_LEGAL.phone)}이고, 운영 시간은 ${COMPANY_LEGAL.supportHours}입니다. 카카오톡 상담도 됩니다.`;

/** PG 심사·공개 카피 공통 — 부정형(없음/안 받음) 금지 */
export const PAYMENT_STATUS_COPY =
  '온라인 결제(카드·간편결제)를 준비 중이며, 오픈 전까지는 현장에서 결제합니다.';

/**
 * 알림톡·앱 카피 동기화 메모 (B2B 알림톡은 별도 repo — 문구만 맞춤).
 */
export const COPY_SYNC_NOTES = [
  `입점 예약 결제: ${PAYMENT_STATUS_COPY}`,
  '예약 조회: 회원은 예약 탭에서 카카오 로그인, 비회원은 차량번호/연락처 + 비밀번호 4자리',
  '현장·차량: 업체 문의 / 앱·조회: FAQ·에어픽 고객센터',
  '확정 알림톡(reserve): 「본인이 한 예약이 아니면 취소해 주세요」 안내 포함 — B2B·NCP 템플릿 동기화',
] as const;
