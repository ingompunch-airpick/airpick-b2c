/** 이심 — 탭·Hero·통계 등 사용자-facing (검색 메인 키워드: 이심) */
export const ESIM_TAB_LABEL = '이심';
export const ESIM_GUIDE_TITLE = '이심(eSIM), 처음이면 뭐부터?';

/** 아직 공개하지 않는 앱 탭 */
export const APP_TAB_SOON = {
  esim: false,
} as const;

/** 예약 탭 */
export const MY_TAB_LABEL = '내 예약';

/** 홈 탭 — 왜 에어픽(후킹). 일정은 주차·이심 탭 */
export const HOME_TAB_LABEL = '홈';

export const PARKING_COMPARE_DOCUMENT_TITLE = '인천공항 주차대행 비교 · 에어픽';

export const ESIM_COMPARE_DOCUMENT_TITLE = '이심(eSIM) 제휴 할인 | 에어픽';

/** 이심 탭 · 제휴 할인 허브 */
export const ESIM_HUB = {
  title: '이심',
  cobrand: 'AIRPICK × ROKEBI',
  cobrandKo: '에어픽 × 로밍도깨비',
  promoLabel: '5% 할인',
  heroSub: '에어픽 제휴 할인으로 로밍도깨비에서 바로 구매하세요',
  /** 「왜 eSIM은 …일까요?」 — 강조 구간은 UI에서 accent */
  whyTitleBefore: '왜 ',
  whyTitleAccentEsim: 'eSIM',
  whyTitleMid: '은 ',
  whyTitleAccentBrand: '에어픽 × 로밍도깨비',
  whyTitleAfter: '일까요?',
  whyItems: [
    {
      id: 'support',
      eyebrow: '문제상황 완벽대응',
      title: '24시간 안심 고객센터',
    },
    {
      id: 'refund',
      eyebrow: '이용 중 문제 발생 시',
      title: '신속한 상담 및 환불 안내',
    },
    {
      id: 'stability',
      eyebrow: '끊김없는 데이터',
      title: '뛰어난 데이터 안정성',
    },
    {
      id: 'gift',
      eyebrow: '센스있는 여행 선물',
      title: '간편한 선물하기 기능',
    },
  ],
  whyFootnote: '이심은 로밍도깨비가 운영·판매하는 서비스입니다. 에어픽은 제휴 할인 링크를 안내합니다.',
  stepsTitle: '이용 방법',
  steps: [
    { id: '1', title: '할인 링크 열기', body: '버튼을 눌러 로밍도깨비로 이동합니다.' },
    { id: '2', title: '요금제 고르기', body: '나라·일수·용량을 로밍도깨비에서 선택하고 결제합니다.' },
    { id: '3', title: '개통·설치', body: 'eSIM 설치·문의는 로밍도깨비 안내를 따르면 됩니다.' },
  ],
  footerNote:
    '요금·결제·개통·환불은 제휴사 정책을 따릅니다. 표시 할인은 제휴 기간·조건에 따라 달라질 수 있습니다.',
} as const;

export const PARKING_PARTNER_SECTION = {
  title: '에어픽이 직접 확인한 업체',
  titleRating: '에어픽이 직접 확인한 업체',
  subtitleNote: '에어픽이 직접 확인한 업체 · 실후기·보험·주차환경',
} as const;

/** 비교 섹션 타이틀 · 에어픽이 직접 확인한 업체 수 */
export const parkingPartnerSectionTitle = (count: number) => `에어픽이 확인한 업체 ${count}곳`;

/** 업체 홈페이지 예약 — 에어픽 전용 추적 안내 */
export const AIRPICK_TRACKING_UPSELL = {
  title: '입고 위치·사진은 에어픽 예약 전용',
  body: '에어픽에서 직접 예약하시면 입고 후 주차 위치·사진·보험을 이곳에서 확인할 수 있어요.',
  cta: '에어픽에서 예약하기',
} as const;

/** 브랜드 인트로 — 영상 위 히어로. 테스트: /?intro=1 */
export const BRAND_INTRO = {
  storageKey: 'airpick_intro_seen',
  /** 업체와 요금 비교하기를 누른 브라우저는 다시 안 띄움. 직링크는 스킵. 테스트: /?intro=1 */
  brand: 'AIRPICK',
  wordmark: '에어픽',
  /** 상단 통계 문구는 APP_CONFIG.introStatText */
  titleLead: '확인된 업체에만',
  titleRest: '내 차를 맡기세요',
  subtitleEn: 'VERIFIED VALET PARKING',
  checks: ['사업자', '주차장', '보험', 'CCTV'],
  /** 체크 아래 설명 — 4가지 모두 확인된 업체만 입점(대표 확인 11-24) */
  promiseLine: '에어픽은 4가지를 직접 확인한 업체만 소개해요',
  enterCta: '업체·요금 비교하기',
  myCta: '예약 확인',
  guideCta: '이용 가이드',
  guideHref: '/guides/',
  verifiedCta: '확인 기준 보기',
  verifiedHref: '/verified/',
  /** 홈 배너 CTA → 아래 검색 카드로 스크롤 */
  homeCta: '업체·요금 비교하기',
  homeVerifiedLink: '확인 기준 보기',
  tagline: '여행의 시작부터, 주차는 믿을 수 있게.',
  /** public/brand — PC 16:9 / 모바일 9:16 */
  videoDesktop: '/brand/intro-desktop.mp4',
  videoMobile: '/brand/intro-mobile.mp4',
  posterDesktop: '/brand/intro-desktop-poster.webp',
  posterMobile: '/brand/intro-mobile-poster.webp',
} as const;

/**
 * 가격 포함 안내 (공항가자 「추가요금 없음」 참고, 11-24).
 * calculatePrice = 야간·T2·피크 할증 포함, 발렛비는 예약 화면 합계에 포함.
 * 「추가요금 없음」 단정 금지 — 연장·대형차 등은 업체 고지 기준(약관 제2조③).
 */
export const PRICE_INCLUSION = {
  cardSuffix: '야간·터미널 할증 포함',
  bookingLine: '야간·터미널 할증 포함 금액',
  detailTitle: '할증 포함 금액',
  detailBody:
    '야간·터미널 할증은 표시 금액에 미리 넣어 보여 드려요. 일정 연장·대형 차량 등 업체가 미리 알린 경우에만 현장에서 추가요금이 생길 수 있어요.',
} as const;

/**
 * 에어픽 안심케어 (11-24 대표 결정). 비용 0 운영 약속만.
 * 「보장·책임진다」 금지 — 에어픽은 중개자, 「같이 해결을 돕는다」.
 * 11-24 대표 결정: 3가지만(확인된 업체만 · 맡긴 뒤에도 기록 · 게시한 그대로).
 * 「업체 취소 시 재연결」「문제 생기면 같이 해결」은 제외(운영 부담·기능 없음).
 * 「게시한 그대로」 환불은 업체 계약 조항 전제(업체 부담).
 * 다음 단계(결제 오픈): 「차 받은 뒤 업체 지급」 항목 추가.
 */
export const AIRPICK_CARE = {
  name: '에어픽 안심케어',
  badge: '안심케어',
  lead: '확인된 업체에 맡기고, 맡긴 뒤에도 확인할 수 있어요.',
  /** 홈 안심케어 제목 아래 한 줄 — 입점 기준을 손님에게 보여 주는 문구 */
  gate: '투명한 발렛을 만들겠습니다',
  gateDetail: '기준에 못 미치면 입점할 수 없어요',
  href: '/care/',
  hours: '09:00~18:00',
  /** 내 예약(입고 뒤) 한 줄 안내 — 게시와 다를 때 환불 요청 창구 */
  claimCta: '예약 내용과 다르면 에어픽에 알려 주세요',
  items: [
    {
      id: 'verified',
      title: '확인된 업체만',
      short: '사업자·보험·주차장·CCTV 확인',
      body: '사업자·주차장·보험·CCTV를 서류와 현장 방문으로 확인한 업체만 소개해요. 입점 뒤에도 6개월마다 다시 확인해요.',
    },
    {
      id: 'record',
      title: '맡긴 뒤에도 기록',
      short: '입고 사진·주차 위치를 내 예약에서',
      body: '입고 사진과 주차 위치가 내 예약에 남아요. 여행 중에도 내 차가 어디에 있는지 확인할 수 있어요.',
    },
    {
      id: 'mismatch',
      title: '게시한 그대로',
      short: '게시한 것과 다르면 전액 환불',
      body: '실내로 예약했는데 야외에 보관되는 등, 업체 화면에 게시된 것과 다르게 보관된 게 확인되면 전액 환불돼요.',
    },
  ],
} as const;

/** 홈 · 업체 목록 아래 「에어픽은 이렇게 달라요」 + 「이용 방법」 (실제 제공 기능만) */
export const HOME_HOW = {
  whyTitle: '에어픽은 이렇게 달라요',
  why: [
    {
      id: 'verified',
      title: '맡기기 전에, 업체부터 확인',
      body: '사업자·주차장·보험·CCTV를 서류와 현장 방문으로 확인한 업체만 소개해요. 입점 뒤에도 6개월마다 다시 가 봐요.',
    },
    {
      id: 'after',
      title: '맡긴 뒤에도, 내 차 확인',
      body: '입고 사진과 주차 위치를 내 예약에서 바로 볼 수 있어요. 실내로 예약했는데 야외로 옮겨지는지 숨기지 않아요.',
    },
    {
      id: 'price',
      title: '할증까지 넣은 총액으로 비교',
      body: '야간·터미널 할증을 넣은 금액으로 업체를 나란히 비교해요. 입고 24시간 전까지는 무료로 취소할 수 있어요.',
    },
  ],
  stepsTitle: '이용 방법',
  steps: [
    { id: 'book', title: '비교하고 예약', body: '날짜·터미널을 고르고 업체를 비교해 예약해요. 예약 내용은 카카오 알림톡으로 와요.' },
    { id: 'pay', title: '업체 확인·현장 결제', body: '업체가 예약을 확인해요. 요금은 현장에서 결제해요.' },
    { id: 'handoff', title: '공항 30분 전 전화·맡기기', body: '공항 도착 30분 전 업체에 전화하고 차와 키를 맡겨요. 맡긴 뒤엔 입고 사진과 주차 위치를 내 예약에서 볼 수 있어요.' },
    { id: 'return', title: '착륙하면 전화·차 받기', body: '착륙 후 짐 찾으러 가기 전에 업체에 전화하면 차 받을 곳과 시간을 안내해요.' },
  ],
} as const;

/**
 * 홈·비교 상단 공지 — title/body 비우거나 hideAfterIso 지나면 미표시
 * hideAfterIso: 이 시각(로컬)부터 숨김
 */
export const SITE_NOTICE = {
  title: '9.23~9.26(토) 전 업체 예약 마감',
  body: '성원에 감사드리며, 주차장을 빠르게 확보하겠습니다. 9.27부터 예약이 가능합니다.',
  /** 9.27 00:00 KST ≈ 9.26 15:00 UTC */
  hideAfterIso: '2026-09-26T15:00:00.000Z',
  storageKey: 'airpick_notice_soldout_0923_0926_v1',
} as const;

export const RESERVATION_STEPS = ['확정', '입고', '주차중', '출고'] as const;
