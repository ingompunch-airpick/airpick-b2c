import type { CompanyVerificationView } from './utils/verification';

export interface CompanyInsurance {
  enrolled: boolean;
  provider?: string;
  /** B2B에 적은 상품명 그대로 */
  productName?: string;
  /** 대인·대물·자차 한 줄. 있으면 상세·예약·내 예약 보험 칸에만 표시 */
  coverageLimitText?: string;
  coverageLimitWon?: number;
  /** 보험증권 이미지·PDF URL (손님 상세에서 확인) */
  certificateUrl?: string;
  /** 보험기간 YYYY-MM-DD (B2B 입력) */
  periodStart?: string;
  periodEnd?: string;
  updatedAt?: string;
}

/** B2B 입점 심사 서류 — 사업자등록증·주차장 계약서 */
export interface CompanyVerificationDocuments {
  businessRegistrationUrl?: string;
  parkingContractUrl?: string;
}

/** B2B 업체 주차장 (실내·야외 다수) */
export interface CompanyParkingLot {
  id: string;
  type: 'indoor' | 'outdoor';
  /** 표시 이름 — 예: 실내1, 야외2 */
  name: string;
  parkingAddress: string;
  lat?: number;
  lng?: number;
  mapUrl?: string;
  photos?: string[];
}

export type ParkingProductType = 'valet' | 'walk' | 'shuttle' | 'official';

/** 손님 비교 단위. 값이 없는 항목은 모름 → 화면에 안 나간다 */
export interface ParkingProduct {
  id: string;
  type: ParkingProductType;
  lot: 'indoor' | 'outdoor';
  terminal: 'T1' | 'T2' | 'both';
  meet: boolean;
  drop: boolean;
  hidden?: true;
  transferNote?: string;
  transferMinutes?: number;
  keyHandover?: 'leave' | 'keep';
  evCharging?: 'yes' | 'no';
  hours?: { allDay: true } | { open: string; close: string };
  /** 대면 인계를 받는 시간. meet 상품에만 의미 있음 */
  meetHours?: { allDay: true } | { open: string; close: string };
}

export interface Company {
  id: string;
  name: string;
  is_indoor: boolean;
  supports_indoor: boolean;
  supports_outdoor: boolean;
  base_price: number;
  extra_day_price: number;
  base_days: number;
  rating: number;
  reviews_count: number;
  features: string[];
  image_url: string;
  /** B2B 주차장 갤러리 (첫 장 ≈ image_url) */
  image_urls?: string[];
  terminals: string[];
  phone?: string;
  representative?: string;
  /** 통신판매 신원정보 — 예약 전 「업체 정보 보기」에 표시 (B2B 본사가 입력·서류함이 채움) */
  businessRegistration?: {
    name?: string;
    number?: string;
    representative?: string;
    address?: string;
    email?: string;
    mailOrderNumber?: string;
  };
  isOpen?: boolean;
  blockedDates?: string[];
  outdoorBasePrice?: number;
  outdoorBaseDays?: number;
  outdoorExtraPrice?: number;
  indoorBasePrice?: number;
  indoorBaseDays?: number;
  indoorExtraPrice?: number;
  surchargeStartTime?: string;
  surchargeEndTime?: string;
  surchargePrice?: number;
  t2Surcharge?: number;
  /** 발렛(직접 인계) 추가요금 — 터미널별. 있으면 가격에 포함 */
  valetFeeT1?: number;
  valetFeeT2?: number;
  /** 없음·true = 손님 앱 노출. false = 본사가 숨김 */
  listingApproved?: boolean;
  /** 비대면 입고 추가요금 — 터미널별. 없으면 0원 */
  dropFeeT1?: number;
  dropFeeT2?: number;
  /** B2B 「주차 상품」. 없으면 요금·시설 필드로 valet 상품을 만든다 */
  parkingProducts?: ParkingProduct[];
  peakStartTime?: string;
  peakEndTime?: string;
  peakSurcharge?: number;
  status?: string;
  /** B2B에 남은 값. 손님 앱 직접 취소는 입고 24시간 전으로 고정한다. */
  cancelCutoffHours?: number;
  /** true면 입고일이 오늘인 예약 차단 (B2B 설정) */
  sameDayBookingBlocked?: boolean;
  /** 입고 N시간 전 예약 마감 (0~24, 0이면 마감 없음). B2B 「당일 예약」 설정 · 서버도 같은 기준 */
  bookingLeadHours?: number;
  /** true일 때만 시간당 입고 한도 적용 (B2B 설정, 기본 OFF) */
  hourlyCapEnabled?: boolean;
  /** 시간당 최대 대수 1–999. hourlyCapEnabled일 때만 */
  maxCarsPerHour?: number;
  /** 실내·야외 따로 막은 입고일 (B2B 날짜 마감). 있으면 blockedDates 대신 이것을 본다 */
  blockedDatesIndoor?: string[];
  blockedDatesOutdoor?: string[];
  /** 파트너스 접수 표 「에어픽」 칸 — 켜져 있으면 날짜와 상관없이 그 종류는 이 사이트에서 새 예약 불가 */
  airpickClosedIndoor?: boolean;
  airpickClosedOutdoor?: boolean;
  /** 날짜·터미널·시간대·입고/출고별 마감 (B2B 날짜 마감) */
  scheduleBlocks?: ScheduleBlockRule[];
  /** 하루 입고 대수 제한 */
  dailyIntakeCapEnabled?: boolean;
  maxCarsPerDay?: number;
  /** 동시 주차 대수 제한 — 실내·야외 값이 있으면 따로 센다 */
  parkingCapEnabled?: boolean;
  maxParkedCars?: number;
  maxParkedCarsIndoor?: number;
  maxParkedCarsOutdoor?: number;
  sharesParkingLocation?: boolean;
  sharesPhotos?: boolean;
  sharesInsurance?: boolean;
  /** B2B 마스터 — 업체 보험 안내 (표시용) */
  insurance?: CompanyInsurance;
  /** B2B 업로드 — 사업자등록증·주차장 계약서 */
  verificationDocuments?: CompanyVerificationDocuments;
  /** 본사 「에어픽 확인」 — 지금 내용과 맞는 확인만 (lib/companies 에서 계산) */
  verificationView?: CompanyVerificationView;
  /** @deprecated insurance.enrolled 사용 */
  hasInsurance?: boolean;
  /** @deprecated insurance.provider 사용 */
  insuranceProvider?: string;
  /** @deprecated insurance.coverageLimitWon 사용 */
  insuranceLimit?: number;
  /** 손님 MY · 실내 주차장 도로명 주소 */
  indoorParkingAddress?: string;
  /** 손님 MY · 야외 주차장 도로명 주소 */
  outdoorParkingAddress?: string;
  indoorParkingMapUrl?: string;
  outdoorParkingMapUrl?: string;
  /** B2B 핀 · 실내 주차장 좌표 */
  indoorParkingLat?: number;
  indoorParkingLng?: number;
  /** B2B 핀 · 야외 주차장 좌표 */
  outdoorParkingLat?: number;
  outdoorParkingLng?: number;
  /** 손님 MY · 주차장 시설 사진 (B2B 등록) */
  indoorParkingPhotos?: string[];
  outdoorParkingPhotos?: string[];
  /** B2B parkingLots[] — 실내·야외 여러 곳 */
  parkingLots?: CompanyParkingLot[];
  /** true(기본): 에어픽 앱에서 바로 예약 · false: 홈페이지 링크만 */
  isAirpickPartner?: boolean;
  /** 레거시: 외부 예약 URL (미사용) */
  externalBookingUrl?: string;
  /** B2B 픽업지 안내 (고객 만남 장소) */
  pickupLocation?: string;
  /** 업체 서비스 기준표 (입점 계약 링크에서 업체가 쓴 내용, 업체 제공 정보) */
  serviceStandard?: import('./utils/serviceStandard').ServiceStandardView;
  /**
   * 파트너 홈 이용방법 steps
   * companies/{id}.partnerHomepage.config.steps
   */
  usageSteps?: { title: string; body: string; mediaSrc?: string }[];
  /** 업체별 요금 산식 (단일) */
  pricingProfile?: string;
  /** 실내·야외 요금이 다른 업체 — 검색 조건에 따라 선택 */
  indoorPricingProfile?: string;
  outdoorPricingProfile?: string;
  /** B2B 입력 · 터미널별 현재 주차장 거리 (계약 변경 시 업데이트) — 레거시 폴백 */
  parkingDistances?: CompanyParkingDistances;
  /** 실내 대표 주차장 T1/T2 거리 */
  parkingDistancesIndoor?: CompanyParkingDistances;
  /** 야외 대표 주차장 T1/T2 거리 */
  parkingDistancesOutdoor?: CompanyParkingDistances;
}

export interface Reservation {
  id: string;
  /** 손님용 예약번호 AP-MMDD-XXXX. 없으면 문서 id 표시 */
  bookingNo?: string;
  /** 예약한 로그인 계정. 비회원은 guest */
  userId?: string;
  companyId: string;
  companyName: string;
  userName: string;
  carNumber: string;
  phone: string;
  carModel: string;
  departureDate: string;
  departureTime: string;
  arrivalDate: string;
  arrivalTime: string;
  departureTerminal: string;
  arrivalTerminal?: string;
  totalPrice: number;
  /** 가입 할인·포인트 전 정가. 없으면 totalPrice */
  listPrice?: number;
  /** @deprecated 첫 예약 5천원 할인 폐지. 옛 예약 문서에만 남을 수 있음 */
  signupCouponWon?: number;
  /** 접수 때 사용한 포인트. totalPrice 는 포인트 차감 후 결제 예정 금액 */
  pointSpentWon?: number;
  /** 서버가 포인트 사용을 확인했는지 */
  pointSpendSettled?: boolean;
  status: string;
  isIndoor: boolean;
  createdAt: string;
  paymentMethod?: string;
  parkingLocation?: string;
  parkingLocationUrl?: string;
  parkingSpace?: string;
  /** 업체가 입고 때 고른 주차장 (companies.parkingLots[].id) */
  parkingLotId?: string;
  /** 인계 방식 확정값 — 업체가 바꾸거나 접수 때 저장. 있으면 faceToFace 보다 먼저 */
  handoffType?: 'curb' | 'drop' | 'meet_greet';
  /** 비대면일 때 고른 주차 상품 id */
  parkingProductId?: string;
  /** 비대면 추가요금 */
  dropFee?: number;
  images?: string[];
  insurance?: CompanyInsurance;
  /** @deprecated insurance 사용 */
  insuranceProvider?: string;
  /** @deprecated insurance 사용 */
  insuranceLimit?: number;
  checkInPhotos?: string[];
  checkOutPhotos?: string[];
  scratchPhotos?: {
    synced?: boolean;
    urls?: string[];
    front?: string;
    rear?: string;
    left?: string;
    right?: string;
  };
  departureAirline?: string;
  departureFlight?: string;
  arrivalAirline?: string;
  arrivalFlight?: string;
  destination?: string;
  customerNotes?: string;
  /** airpick-b2c | homepage | b2b — 신뢰 정보(위치·사진) 노출 구분 */
  createdBy?: string;
  /** 손님이 대면(출국장 앞 직접 인계) 입고를 요청함 (입점 예약) */
  faceToFace?: boolean;
  /** 대면 입고 발렛비 (totalPrice에 이미 포함) */
  valetFee?: number;
  /** 에어픽 B2C 제휴·추천 코드 */
  affiliateCode?: string;
  /** 예약 시점 스냅샷 — 손님 할인(원) */
  affiliateCustomerDiscountWon?: number;
  /** 예약 시점 스냅샷 — 제휴 페이백(원) */
  affiliateReferrerCreditWon?: number;
  /** 출고 완료 예약에 대한 업체 후기 작성 여부 (lookup API) */
  hasReview?: boolean;
  /** 후기 적립 포인트(원) — 카카오 회원 예약, 서버가 기록 */
  reviewPointsWon?: number;
  /** B2B 입고 완료 담당 (직원 이름 또는 「업체 담당」) */
  checkedInBy?: string;
  checkedInAt?: string;
  /** B2B 출고 완료 담당 */
  checkedOutBy?: string;
  checkedOutAt?: string;
  /** 온라인 결제 — awaiting(결제 대기) · paid · refunded · partial_refunded · expired */
  paymentStatus?: string;
  /** 실제 결제한 금액(원) */
  paidWon?: number;
  /** 환불한 금액(원) */
  refundWon?: number;
}

export type ReservationLookupMode = 'carNumber' | 'phone' | 'bookingNo';

export type Terminal = 'T1' | 'T2';

/** Firestore `companies/{id}.parkingDistances.T1|T2` */
export interface ParkingDistanceEntry {
  distanceKm: number;
  driveMinutes?: number;
  parkingLotName?: string;
  parkingLotAddress?: string;
  /** 이 주차장 사용 시작일 (YYYY-MM-DD) */
  effectiveFrom?: string;
  updatedAt?: string;
}

export type CompanyParkingDistances = Partial<Record<Terminal, ParkingDistanceEntry>>;

export type CompareSortMode = 'price' | 'rating';

/** B2B 「날짜 마감」 한 줄 — 서버 functions/scheduleBlock.ts 와 같은 모양 */
export interface ScheduleBlockRule {
  leg: 'intake' | 'exit';
  /** all · T1 · T2 */
  terminal: string;
  date: string;
  startTime?: string;
  endTime?: string;
}

export interface BookingSearch {
  departureDate: string;
  arrivalDate: string;
  departureTime: string;
  arrivalTime: string;
  /** 입국(출국) 터미널 */
  terminal: Terminal;
  /** 귀국 터미널 — 없으면 terminal과 동일 */
  arrivalTerminal?: Terminal;
  isIndoor: boolean;
  /** @deprecated 카드 할증 폐지. 호출 호환용 */
  isCardPayment?: boolean;
  /** 입점 업체 대면(출국장 앞 직접 인계) 입고 희망 — 대면 가능 업체 우선·발렛비 합산 */
  faceToFace?: boolean;
  /** 터미널 픽업 핀. 출국장이면 faceToFace */
  pickupPointId?: 'short' | 'depart';
}

export type AppTab = 'home' | 'compare' | 'esim' | 'my';

export interface CompanyReview {
  id: string;
  companyId: string;
  rating: number;
  body?: string;
  /** 후기 사진 URL (선택) */
  photoUrls?: string[];
  authorMask: string;
  /** 끝 2자리 마스킹 차량번호 — 없으면 미표시 */
  carMask?: string;
  createdAt: string;
}

