/**
 * AEO·카카오·음성·FAQ 공통 짧은 답 (40~60자 전후).
 * public/faq · Support FAQ · docs/aeo · /facts 와 동기. 알림톡 문구도 여기 기준으로 맞춘다.
 */
import { AIRPICK_AVAILABILITY_NOTE, AIRPICK_DEFINITION } from './companyLegal';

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

/** PG 심사·공개 카피 공통 — 부정형(없음/안 받음) 금지 */
export const PAYMENT_STATUS_COPY =
  '온라인 결제(카드·간편결제)를 준비 중이며, 오픈 전까지는 현장에서 결제합니다.';
