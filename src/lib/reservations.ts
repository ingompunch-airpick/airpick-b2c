import { signInAnonymously } from 'firebase/auth';
import { deviceClass } from '../utils/deviceClass';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { fetchCompanyById } from './companies';
import { capacityBlockNote } from './capacityCheck';
import { assertHourlyCapacityAvailable } from './hourlyCapacityFirestore';
import type { BookingSearch, Reservation, ReservationLookupMode } from '../types';
import {
  bookingPolicyMessage,
  checkCompanyForSearch,
} from '../utils/bookingPolicy';
import { bookingWindowMessage, checkBookingTimes, checkBookingWindow } from '../utils/bookingWindow';
import {
  getReservationCheckInPhotos,
  getReservationCheckOutPhotos,
  type ScratchPhotoSet,
} from '../utils/reservationPhotos';
import { parseInsuranceFromFirestore } from '../utils/insurance';
import { RESERVATION_CREATED_BY } from '../constants/reservationSource';
import { acquisitionFieldsForReservation } from '../utils/acquisition';
import { isInternalDevice } from '../utils/internalDevice';
import { createReceiptToken } from '../utils/receiptToken';
import { normalizeCarNumber, carNumberTail } from '../utils/carNumber';
import { generateBookingNo, normalizeBookingNoInput, BOOKING_NO_RE } from '../utils/bookingNo';

const LOOKUP_API_PATH = '/api/reservation-lookup';
const CANCEL_API_PATH = '/api/reservation-cancel';

export interface BookingForm {
  userName: string;
  phone: string;
  carModel: string;
  carNumber: string;
  departureAirline: string;
  departureFlight: string;
  arrivalAirline: string;
  arrivalFlight: string;
  destination: string;
  customerNotes: string;
  reservationPassword: string;
}

function normalizeReservation(id: string, data: Record<string, unknown>): Reservation {
  const scratchPhotos = data.scratchPhotos as ScratchPhotoSet | undefined;
  const images = Array.isArray(data.images) ? (data.images as string[]) : undefined;
  const rawCheckIn = Array.isArray(data.checkInPhotos) ? (data.checkInPhotos as string[]) : undefined;
  const rawCheckOut = Array.isArray(data.checkOutPhotos)
    ? (data.checkOutPhotos as string[])
    : undefined;

  const checkInPhotos = getReservationCheckInPhotos({
    checkInPhotos: rawCheckIn,
    images,
    scratchPhotos,
  });
  const checkOutPhotos = getReservationCheckOutPhotos({ checkOutPhotos: rawCheckOut });
  const insurance = parseInsuranceFromFirestore(data, String(data.companyId || ''));

  const bookingNoRaw = data.bookingNo ? String(data.bookingNo).trim() : '';
  return {
    id,
    bookingNo: bookingNoRaw && BOOKING_NO_RE.test(bookingNoRaw) ? bookingNoRaw : undefined,
    userId: data.userId ? String(data.userId) : undefined,
    memberProvider: data.memberProvider ? String(data.memberProvider) : undefined,
    companyId: String(data.companyId || ''),
    companyName: String(data.companyName || ''),
    userName: String(data.userName || ''),
    carNumber: String(data.carNumber || ''),
    phone: String(data.phone || ''),
    carModel: String(data.carModel || ''),
    departureDate: String(data.departureDate || ''),
    departureTime: String(data.departureTime || ''),
    arrivalDate: String(data.arrivalDate || ''),
    arrivalTime: String(data.arrivalTime || ''),
    departureTerminal: String(data.departureTerminal || 'T1'),
    arrivalTerminal: data.arrivalTerminal ? String(data.arrivalTerminal) : undefined,
    totalPrice: Number(data.totalPrice) || 0,
    listPrice:
      typeof data.listPrice === 'number' && data.listPrice > 0
        ? Math.round(data.listPrice)
        : undefined,
    signupCouponWon:
      typeof data.signupCouponWon === 'number' && data.signupCouponWon > 0
        ? Math.round(data.signupCouponWon)
        : undefined,
    pointSpentWon: Math.max(0, Math.floor(Number(data.pointSpentWon) || 0)) || undefined,
    pointSpendSettled: data.pointSpendSettled === true ? true : undefined,
    status: String(data.status || 'pending'),
    isIndoor: data.isIndoor !== false,
    createdAt: String(data.createdAt || ''),
    paymentMethod: data.paymentMethod ? String(data.paymentMethod) : undefined,
    parkingLocation: data.parkingLocation
      ? String(data.parkingLocation)
      : undefined,
    parkingLocationUrl: data.parkingLocationUrl ? String(data.parkingLocationUrl) : undefined,
    parkingSpace: data.parkingSpace ? String(data.parkingSpace) : undefined,
    parkingLotId: data.parkingLotId ? String(data.parkingLotId) : undefined,
    handoffType:
      data.handoffType === 'curb' || data.handoffType === 'drop' || data.handoffType === 'meet_greet'
        ? data.handoffType
        : undefined,
    parkingProductId: data.parkingProductId ? String(data.parkingProductId) : undefined,
    dropFee: typeof data.dropFee === 'number' ? data.dropFee : undefined,
    images,
    insurance,
    insuranceProvider: insurance?.provider ?? (data.insuranceProvider ? String(data.insuranceProvider) : undefined),
    insuranceLimit:
      insurance?.coverageLimitWon ??
      (data.insuranceLimit ? Number(data.insuranceLimit) : undefined),
    checkInPhotos: checkInPhotos.length ? checkInPhotos : undefined,
    checkOutPhotos: checkOutPhotos.length ? checkOutPhotos : undefined,
    scratchPhotos,
    departureAirline: data.departureAirline ? String(data.departureAirline) : undefined,
    departureFlight: data.departureFlight ? String(data.departureFlight) : undefined,
    arrivalAirline: data.arrivalAirline ? String(data.arrivalAirline) : undefined,
    arrivalFlight: data.arrivalFlight ? String(data.arrivalFlight) : undefined,
    destination: data.destination ? String(data.destination) : undefined,
    customerNotes: data.customerNotes ? String(data.customerNotes) : undefined,
    createdBy: data.createdBy ? String(data.createdBy) : undefined,
    faceToFace: data.faceToFace === true,
    valetFee: typeof data.valetFee === 'number' ? data.valetFee : undefined,
    affiliateCode: data.affiliateCode ? String(data.affiliateCode) : undefined,
    affiliateCustomerDiscountWon:
      typeof data.affiliateCustomerDiscountWon === 'number'
        ? data.affiliateCustomerDiscountWon
        : undefined,
    affiliateReferrerCreditWon:
      typeof data.affiliateReferrerCreditWon === 'number'
        ? data.affiliateReferrerCreditWon
        : undefined,
    hasReview: data.hasReview === true,
    reviewPointsWon:
      typeof data.reviewPointsWon === 'number' && data.reviewPointsWon > 0
        ? Math.floor(data.reviewPointsWon)
        : undefined,
    checkedInBy: data.checkedInBy ? String(data.checkedInBy) : undefined,
    checkedInAt: data.checkedInAt ? String(data.checkedInAt) : undefined,
    checkedOutBy: data.checkedOutBy ? String(data.checkedOutBy) : undefined,
    checkedOutAt: data.checkedOutAt ? String(data.checkedOutAt) : undefined,
    paymentStatus:
      typeof (data.payment as { status?: unknown } | undefined)?.status === 'string'
        ? String((data.payment as { status: string }).status)
        : undefined,
    paidWon:
      typeof (data.payment as { amount?: unknown } | undefined)?.amount === 'number'
        ? Number((data.payment as { amount: number }).amount)
        : undefined,
    refundWon:
      typeof (data.paymentRefund as { won?: unknown } | undefined)?.won === 'number'
        ? Number((data.paymentRefund as { won: number }).won)
        : undefined,
  };
}

/**
 * 예약 문서 ID — 시각 + 추측 불가 난수(16자).
 * 같은 밀리초 덮어쓰기와, 시각으로 남의 예약 ID를 맞히는 것을 막는다.
 */
export function createReservationId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const rand = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `res_${Date.now()}_${rand}`;
}

/** bookingNo 중복 시 재시도. 조회 권한이 없으면 생성만 하고 통과한다. */
async function allocateBookingNo(maxAttempts = 8): Promise<string> {
  for (let i = 0; i < maxAttempts; i++) {
    const candidate = generateBookingNo();
    try {
      const snap = await getDocs(
        query(collection(db, 'reservations'), where('bookingNo', '==', candidate), limit(1))
      );
      if (snap.empty) return candidate;
    } catch {
      return candidate;
    }
  }
  return generateBookingNo();
}

export async function ensureAnonymousAuth(): Promise<void> {
  if (auth.currentUser) return;
  await signInAnonymously(auth);
}

export async function assertBookingAllowed(companyId: string, search: BookingSearch): Promise<void> {
  const windowCheck = checkBookingWindow(search.departureDate, search.arrivalDate);
  if (!windowCheck.allowed) {
    throw new Error(bookingWindowMessage(windowCheck));
  }
  const company = await fetchCompanyById(companyId);
  if (!company) {
    throw new Error('업체 정보를 찾을 수 없습니다.');
  }
  // 실내·야외 따로 막은 날, 날짜 마감(터미널·시간대·출고) — 서버 bookingPolicy 와 같은 기준
  const check = checkCompanyForSearch(company, search);
  if (!check.allowed) {
    throw new Error(bookingPolicyMessage(check, search.departureDate, search.arrivalDate));
  }
  const capacity = await capacityBlockNote(company, search);
  if (capacity) {
    throw new Error(
      bookingPolicyMessage({ allowed: false, reason: 'capacity', note: capacity }, search.departureDate, search.arrivalDate)
    );
  }
}

/**
 * 접수 직후 서버 검사 결과 기다리기.
 * 통과하면 서버가 acceptedAt 을 붙이고, 마감·대수 한도에 걸리면 문서를 지운다.
 * true = 통과(또는 확인 못 함), false = 서버가 거절해 지움.
 */
export async function confirmReservationAccepted(id: string, timeoutMs = 15000): Promise<boolean> {
  const started = Date.now();
  let wait = 700;
  while (Date.now() - started < timeoutMs) {
    await new Promise((resolve) => setTimeout(resolve, wait));
    wait = Math.min(1500, wait + 200);
    try {
      const snap = await getDoc(doc(db, 'reservations', id));
      if (!snap.exists()) return false;
      if (typeof snap.data()?.acceptedAt === 'string') return true;
    } catch {
      // 읽기 권한·네트워크 문제는 판단하지 않는다 (서버가 마지막에 다시 본다)
      return true;
    }
  }
  return true;
}

/**
 * 예약 문서 직접 읽기 — 이 브라우저에서 예약했거나(같은 익명 계정) 카카오로 연결된 본인만 열린다.
 * 다른 기기·브라우저면 권한이 없으므로 null (차량번호·비밀번호 조회로 연다).
 */
export async function fetchReservationById(id: string): Promise<Reservation | null> {
  await ensureAnonymousAuth();
  try {
    const snap = await getDoc(doc(db, 'reservations', id));
    if (!snap.exists()) return null;
    return normalizeReservation(snap.id, snap.data() as Record<string, unknown>);
  } catch (err) {
    if ((err as { code?: string })?.code === 'permission-denied') return null;
    throw err;
  }
}

/**
 * 출고 알림톡 후기 링크용 — 가린 정보(이름·차량번호 일부)만 받아 후기 카드를 띄운다.
 * 후기 저장은 비회원은 비밀번호, 회원 예약은 로그인으로 서버에서 확인한다.
 */
export async function fetchReviewTarget(id: string): Promise<Reservation | null> {
  const res = await fetch(`/api/reservation-review?id=${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`review_target_${res.status}`);
  const body = (await res.json()) as { reservation?: Record<string, unknown> };
  if (!body.reservation) return null;
  return normalizeReservation(id, body.reservation);
}

/** 주차 완료 알림톡 링크 코드로 그 예약 카드 — 이름·차량번호는 가려서 온다 */
export async function fetchTripByLinkCode(code: string): Promise<Reservation | null> {
  const res = await fetch(`/api/receipt?t=${encodeURIComponent(code)}&view=trip`);
  if (res.status === 404 || res.status === 403) return null;
  if (!res.ok) throw new Error(`trip_link_${res.status}`);
  const body = (await res.json()) as { id?: string; reservation?: Record<string, unknown> };
  if (!body.id || !body.reservation) return null;
  return normalizeReservation(body.id, body.reservation);
}

/** B2B 상태·사진 변경을 MY 화면에 실시간 반영 */
export function subscribeReservation(
  id: string,
  onData: (reservation: Reservation | null) => void
): () => void {
  return onSnapshot(
    doc(db, 'reservations', id),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(normalizeReservation(snap.id, snap.data() as Record<string, unknown>));
    },
    (err) => {
      console.warn('subscribeReservation failed:', err);
    }
  );
}

/** 조회·취소 비밀번호 연속 실패(429) — 화면 공통 문구 */
export const PASSWORD_RATE_LIMIT_MESSAGE =
  '비밀번호를 여러 번 틀렸어요. 30분 뒤 다시 시도하거나, 카카오 알림톡의 접수증 보기로 확인해 주세요. 고객센터 0507-1328-5746 (09:00~18:00)';

export class PasswordRateLimitedError extends Error {
  readonly code = 'rate_limited' as const;
  constructor(message = PASSWORD_RATE_LIMIT_MESSAGE) {
    super(message);
    this.name = 'PasswordRateLimitedError';
  }
}

/**
 * 예약 조회 — 서버(Cloud Function)에서 비밀번호를 검증하고
 * 민감 필드를 제거한 데이터만 반환한다. 비번이 틀리면 빈 배열이 온다.
 * 연속 실패로 차단되면 PasswordRateLimitedError.
 */
export async function lookupReservations(
  mode: ReservationLookupMode,
  value: string,
  password: string
): Promise<Reservation[]> {
  const trimmed =
    mode === 'bookingNo' ? normalizeBookingNoInput(value) : value.trim();
  const pw = password.trim();
  if (!trimmed || !/^\d{4}$/.test(pw)) return [];
  if (mode === 'bookingNo' && !BOOKING_NO_RE.test(trimmed)) return [];

  const res = await fetch(LOOKUP_API_PATH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, value: trimmed, password: pw }),
  });
  if (res.status === 429) {
    throw new PasswordRateLimitedError();
  }
  if (!res.ok) return [];

  const json = (await res.json()) as {
    reservations?: Array<{ id: string; data: Record<string, unknown> }>;
  };
  return (json.reservations ?? [])
    .map((r) => normalizeReservation(r.id, r.data))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * 고객 셀프 취소 — 서버(Cloud Function)에서 본인 확인 뒤 status: cancelled 로 변경한다.
 * 회원 예약은 로그인(asMember), 비회원 예약은 비밀번호 4자리.
 * 결제한 예약이면 환불 금액(원)을 돌려준다.
 */
export async function cancelReservation(
  id: string,
  password: string,
  asMember = false
): Promise<{ refundWon: number; refundRatio?: number }> {
  const pw = password.trim();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (asMember) {
    const user = auth.currentUser;
    if (!user || user.isAnonymous) throw new Error('로그인한 뒤 다시 취소해 주세요.');
    headers.Authorization = `Bearer ${await user.getIdToken()}`;
  } else if (!/^\d{4}$/.test(pw)) {
    throw new Error('예약 비밀번호 4자리를 확인해 주세요.');
  }

  const res = await fetch(CANCEL_API_PATH, {
    method: 'POST',
    headers,
    body: JSON.stringify(asMember ? { id } : { id, password: pw }),
  });
  if (res.ok) {
    try {
      const out = (await res.json()) as { refundWon?: number; refundRatio?: number };
      return { refundWon: Math.max(0, Number(out.refundWon) || 0), refundRatio: out.refundRatio };
    } catch {
      return { refundWon: 0 };
    }
  }

  let error = '';
  try {
    error = ((await res.json()) as { error?: string }).error ?? '';
  } catch {
    error = '';
  }
  if (res.status === 429 || error === 'rate_limited') {
    throw new PasswordRateLimitedError();
  }
  switch (error) {
    case 'invalid_password':
      throw new Error('예약 비밀번호가 일치하지 않습니다.');
    case 'already_cancelled':
      throw new Error('이미 취소된 예약입니다.');
    case 'not_found':
      throw new Error('예약을 찾을 수 없습니다.');
    case 'cancel_deadline_passed':
      throw new Error('무료 취소 기간이 지났어요. 업체로 문의해 주세요');
    case 'not_cancellable_status':
      throw new Error('입고가 시작된 예약은 업체로 문의해 주세요');
    case 'too_late':
      throw new Error('입고 24시간 전까지만 앱에서 취소할 수 있습니다. 업체로 문의해 주세요.');
    default:
      throw new Error('예약 취소에 실패했습니다. 잠시 후 다시 시도해 주세요.');
  }
}

export async function submitReservation(
  companyId: string,
  companyName: string,
  search: BookingSearch,
  form: BookingForm,
  totalPrice: number,
  /** 손님이 대면을 고른 경우. 발렛비가 0이어도 픽업지 표시를 위해 전달한다. */
  faceToFace?: { valetFee: number },
  /** 제휴 링크 스냅샷 — B2B affiliates 기준 */
  affiliate?: {
    code: string;
    customerDiscountWon: number;
    referrerCreditWon: number;
  },
  /** 행사·혜택 안내 선택 동의 */
  marketingOptIn?: boolean,
  /** 손님이 고른 주차 상품. 비대면 추가요금이 있으면 같이 남긴다 */
  parkingProduct?: { id: string; dropFee: number },
  /** listPrice=표시 합계. signupCouponWon은 폐지된 첫 예약 할인(옛 예약만) */
  pricingMeta?: { listPrice: number; signupCouponWon?: number; payOnline?: boolean },
  /** 「에어픽을 어떻게 알게 되셨나요?」(선택) */
  heardFrom?: string
): Promise<SubmittedReservation> {
  await ensureAnonymousAuth();
  const timeCheck = checkBookingTimes(search);
  if (!timeCheck.ok) throw new Error(timeCheck.message);
  await assertBookingAllowed(companyId, search);
  await assertHourlyCapacityAvailable(
    companyId,
    search.departureDate,
    search.departureTime
  );

  // 회원 예약(회원 로그인)이 아니면 비밀번호가 꼭 있어야 한다 — 둘 다 없으면 아무도 조회·취소할 수 없다
  const signedInMember = Boolean(auth.currentUser && !auth.currentUser.isAnonymous);
  if (!signedInMember && !/^\d{4}$/.test(form.reservationPassword.trim())) {
    throw new Error('비회원 접수는 비밀번호 4자리가 필요합니다.');
  }

  const now = new Date().toISOString();

  const payload: Record<string, unknown> = {
    userId: auth.currentUser?.uid || 'guest',
    ...(auth.currentUser && !auth.currentUser.isAnonymous ? { memberProvider: 'kakao' } : {}),
    companyId,
    companyName,
    userName: form.userName.trim(),
    carModel: form.carModel.trim(),
    carNumber: normalizeCarNumber(form.carNumber),
    carNumberTail: carNumberTail(form.carNumber) ?? undefined,
    phone: form.phone.trim(),
    departureDate: search.departureDate,
    departureTime: search.departureTime,
    departureTerminal: search.terminal,
    arrivalDate: search.arrivalDate,
    arrivalTime: search.arrivalTime,
    arrivalTerminal: search.arrivalTerminal ?? search.terminal,
    totalPrice,
    listPrice: Math.max(
      Math.round(Number(pricingMeta?.listPrice) || 0),
      Math.round(Number(totalPrice) || 0)
    ),
    ...(pricingMeta?.signupCouponWon && pricingMeta.signupCouponWon > 0
      ? { signupCouponWon: Math.round(pricingMeta.signupCouponWon) }
      : {}),
    status: 'pending',
    createdAt: now,
    createdBy: RESERVATION_CREATED_BY.AIRPICK_B2C,
    receiptToken: createReceiptToken(),
    paymentMethod: 'unpaid',
    // 온라인 결제로 접수 — 서버가 결제 대기(PAYMENT_HOLD_MINUTES)로 잡고 결제 확인 뒤 확정한다
    ...(pricingMeta?.payOnline ? { paymentRequested: true } : {}),
    isIndoor: search.isIndoor,
    scratchPhotos: { synced: false },
    departureFlight: form.departureFlight.trim(),
    arrivalFlight: form.arrivalFlight.trim(),
  };

  const departureAirline = form.departureAirline.trim();
  const arrivalAirline = form.arrivalAirline.trim();
  const destination = form.destination.trim();
  const customerNotes = form.customerNotes.trim();

  if (departureAirline) payload.departureAirline = departureAirline;
  if (arrivalAirline) payload.arrivalAirline = arrivalAirline;
  if (destination) payload.destination = destination;
  if (customerNotes) payload.customerNotes = customerNotes;
  // 비회원만 비밀번호가 있다. 회원 예약은 칸 자체를 넣지 않는다(빈칸이면 새벽 정리 작업이 헛돈다)
  const reservationPassword = form.reservationPassword.trim();
  if (reservationPassword) payload.reservationPassword = reservationPassword;

  /** 대면 입고 요청 — B2B 기사 앱에서 대면 인계 여부·발렛비 표시 */
  if (faceToFace) {
    payload.faceToFace = true;
    if (faceToFace.valetFee > 0) payload.valetFee = faceToFace.valetFee;
  }
  // 인계 방식 확정값 — 알림톡·가는 길·업체 앱이 이 값을 먼저 쓴다
  if (faceToFace) payload.handoffType = 'curb';
  else if (parkingProduct) payload.handoffType = 'drop';
  if (parkingProduct) {
    payload.parkingProductId = parkingProduct.id;
    if (parkingProduct.dropFee > 0) payload.dropFee = parkingProduct.dropFee;
  }

  if (affiliate?.code) {
    payload.affiliateCode = affiliate.code;
    payload.affiliateCustomerDiscountWon = Math.max(
      0,
      Math.round(affiliate.customerDiscountWon || 0)
    );
    payload.affiliateReferrerCreditWon = Math.max(
      0,
      Math.round(affiliate.referrerCreditWon || 0)
    );
  }

  if (marketingOptIn) payload.marketingOptIn = true;

  const heard = (heardFrom || '').trim().slice(0, 80);
  if (heard) payload.heardFrom = heard;
  // 예약한 기기 — 본사 유입 화면 PC·모바일 나눠 보기
  payload.acquisitionDevice = deviceClass();

  const acquisition = acquisitionFieldsForReservation();
  Object.assign(payload, acquisition);
  // 대표·직원 기기에서 넣은 예약 — 본사 통계·정산에서 뺀다
  if (isInternalDevice()) payload.internalTest = true;

  // 예약 만들기 창구(서버)가 요금·마감·자리·예약번호·저장을 한 번에 한다.
  // 창구가 꺼져 있거나(window_off) 아직 없으면 아래 옛 길(직접 저장)로 간다.
  if (USE_BOOKING_WINDOW) {
    const viaWindow = await submitThroughWindow(payload, acquisition, {
      faceToFace: Boolean(faceToFace),
      parkingProductId: parkingProduct?.id ?? '',
      affiliateCode: affiliate?.code ?? '',
      payOnline: pricingMeta?.payOnline === true,
      expectedTotal: Math.round(Number(totalPrice) || 0),
    });
    if (viaWindow) return viaWindow;
  }

  const id = createReservationId();
  const bookingNo = await allocateBookingNo();
  await setDoc(doc(db, 'reservations', id), { ...payload, bookingNo });

  return { id, bookingNo, viaWindow: false };
}

/** 되돌리기 스위치(화면 쪽). 서버 쪽은 ops/bookingWindow.enabled */
const USE_BOOKING_WINDOW = true;
const CREATE_API_PATH = '/api/reservation-create';

export type SubmittedReservation = {
  id: string;
  bookingNo: string;
  /** true면 서버가 이미 마감·자리를 보고 저장했다 — 접수 확인을 기다릴 필요 없음 */
  viaWindow: boolean;
};

/** 창구가 마감·자리 때문에 받지 않음 — 화면은 「마감」 안내를 띄운다 */
export class BookingSoldOutError extends Error {
  readonly code = 'sold_out' as const;
  constructor(message: string) {
    super(message);
    this.name = 'BookingSoldOutError';
  }
}

/** 화면에서 본 금액과 서버 금액이 다름 — 저장하지 않았다 */
export class BookingPriceChangedError extends Error {
  readonly code = 'price_changed' as const;
  readonly totalPrice: number;
  constructor(totalPrice: number) {
    super(
      `업체 요금이 방금 바뀌었어요(새 금액 ${totalPrice.toLocaleString()}원). 예약은 아직 안 됐어요. 화면을 새로고침한 뒤 다시 예약해 주세요.`
    );
    this.name = 'BookingPriceChangedError';
    this.totalPrice = totalPrice;
  }
}

const SOLD_OUT_MESSAGES: Record<string, string> = {
  closed: '이 날짜는 업체가 예약을 받지 않아요.',
  suspended: '이 업체는 지금 예약을 받지 않아요.',
  parking_full: '방금 주차 자리가 다 찼어요.',
  hour_full: '방금 그 시간대 접수가 다 찼어요.',
  day_full: '방금 그날 접수가 다 찼어요.',
};

const WINDOW_FIELDS = [
  'companyId',
  'userName',
  'carModel',
  'carNumber',
  'carNumberTail',
  'phone',
  'departureDate',
  'departureTime',
  'departureTerminal',
  'arrivalDate',
  'arrivalTime',
  'arrivalTerminal',
  'isIndoor',
  'departureFlight',
  'arrivalFlight',
  'departureAirline',
  'arrivalAirline',
  'destination',
  'customerNotes',
  'reservationPassword',
  'marketingOptIn',
  'heardFrom',
  'acquisitionDevice',
  'internalTest',
] as const;

let lastWindowRequest: { key: string; id: string; at: number } | null = null;

function newRequestId(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * 창구로 예약 보내기. 옛 길로 가야 하면(창구 꺼짐·아직 배포 전) null.
 * 인터넷이 끊겨 답을 못 받으면 같은 요청 번호로 한 번 더 보낸다 — 서버가 예약을 하나만 만든다.
 */
async function submitThroughWindow(
  payload: Record<string, unknown>,
  acquisition: Record<string, string>,
  extra: {
    faceToFace: boolean;
    parkingProductId: string;
    affiliateCode: string;
    payOnline: boolean;
    expectedTotal: number;
  }
): Promise<SubmittedReservation | null> {
  const reservation: Record<string, unknown> = {
    acquisition,
    faceToFace: extra.faceToFace,
    parkingProductId: extra.parkingProductId,
    affiliateCode: extra.affiliateCode,
    payOnline: extra.payOnline,
  };
  for (const key of WINDOW_FIELDS) {
    if (payload[key] !== undefined) reservation[key] = payload[key];
  }
  // 같은 내용을 10분 안에 다시 누르면 같은 요청 번호 — 앞 요청이 저장됐는데 답만 못 받았어도 예약이 두 건 되지 않는다
  const sameKey = JSON.stringify({ reservation, expectedTotal: extra.expectedTotal });
  const now = Date.now();
  if (!lastWindowRequest || lastWindowRequest.key !== sameKey || now - lastWindowRequest.at > 10 * 60 * 1000) {
    lastWindowRequest = { key: sameKey, id: newRequestId(), at: now };
  }
  const body = JSON.stringify({
    channel: RESERVATION_CREATED_BY.AIRPICK_B2C,
    requestId: lastWindowRequest.id,
    expectedTotal: extra.expectedTotal,
    reservation,
  });

  let res: Response | null = null;
  for (let attempt = 0; attempt < 2 && !res; attempt++) {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('접속이 잠깐 끊겼어요. 다시 눌러 주세요.');
    try {
      res = await fetch(CREATE_API_PATH, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body,
      });
    } catch {
      if (attempt === 1) {
        throw new Error(
          '인터넷 연결이 불안정해요. 예약이 이미 됐을 수 있으니 「예약 조회」에서 먼저 확인하고, 없으면 다시 눌러 주세요.'
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
  }
  if (!res) return null;

  let json: Record<string, unknown> = {};
  try {
    json = (await res.json()) as Record<string, unknown>;
  } catch {
    json = {};
  }
  if (res.ok && typeof json.id === 'string' && typeof json.bookingNo === 'string') {
    return { id: json.id, bookingNo: json.bookingNo, viaWindow: true };
  }
  const error = String(json.error ?? '');
  // 창구가 꺼져 있거나 아직 배포 전(주소 없음)이면 옛 길로
  if (error === 'window_off' || (res.status === 404 && !error)) return null;
  if (error in SOLD_OUT_MESSAGES) throw new BookingSoldOutError(SOLD_OUT_MESSAGES[error]);
  if (error === 'price_changed') throw new BookingPriceChangedError(Number(json.totalPrice) || 0);
  if (error === 'missing_password') throw new Error('비회원 접수는 비밀번호 4자리가 필요합니다.');
  if (error === 'bad_order') throw new Error('찾는 시각이 맡기는 시각보다 뒤여야 해요.');
  if (error === 'bad_phone') throw new Error('연락처를 다시 확인해 주세요.');
  if (error === 'login_required') throw new Error('접속이 잠깐 끊겼어요. 다시 눌러 주세요.');
  // 예약 상한 (서버 bookingRateLimit.ts)
  if (error === 'too_many') throw new Error('짧은 시간에 예약이 여러 번 들어와 잠시 막았어요. 1시간 뒤 다시 시도하거나 고객센터(0507-1328-5746)로 연락해 주세요.');
  throw new Error('예약 저장에 실패했습니다. 잠시 후 다시 시도해 주세요.');
}

/**
 * 예약 완료 후 heardFrom만 채움. Firestore rules: 생성자 + 기존 값 비어 있을 때만.
 */
export async function updateReservationHeardFrom(
  reservationId: string,
  heardFrom: string
): Promise<void> {
  const value = heardFrom.trim().slice(0, 80);
  if (!reservationId || !value) {
    throw new Error('유입 경로를 선택해 주세요.');
  }
  await ensureAnonymousAuth();
  await updateDoc(doc(db, 'reservations', reservationId), { heardFrom: value });
}

export { normalizeBookingNoInput, BOOKING_NO_RE };
