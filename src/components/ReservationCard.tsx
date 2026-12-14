import { useBackToClose } from '../lib/backStack';
import { Camera, ChevronDown, Headphones, MapPin, Phone, ShieldCheck, Star, XCircle } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { RESERVATION_STEPS, AIRPICK_TRACKING_UPSELL, AIRPICK_CARE } from '../constants/marketing';
import ParkingMapPinPreview from './ParkingMapPinPreview';
import ReviewWriteModal from './ReviewWriteModal';
import InsuranceCoverageCard from './InsuranceCoverageCard';
import type { Company, Reservation } from '../types';
import { displayCompanyName } from '../utils/display';
import { buildTelHref, formatPhoneDisplay } from '../utils/contact';
import { cn } from '../utils/cn';
import { resolveParkingLocationDisplay } from '../utils/parkingLocation';
import { companyPhotoUrl } from '../utils/imageUrl';
import { parkingTypeLabel } from '../utils/parkingType';
import { resolveInsuranceDisplay } from '../utils/insurance';
import { displayReservationCode } from '../utils/bookingNo';
import { COMPANY_LEGAL } from '../constants/companyLegal';
import { getStatusLabel, getStatusStep, formatCheckInStaffLine, formatCheckOutStaffLine } from '../utils/trust';
import { hasAirpickTrackingAccess } from '../utils/reservationSource';
import {
  formatFreeCancelUntilLine,
  getCancelEligibility,
  parseCheckInDate,
} from '../utils/reservationCancel';
import { calcRefund, formatRefundLine } from '../utils/refundPolicy';
import { isReservationReviewable } from '../lib/reviews';
import { handoffPlaceLine, pickupNaverMapUrl } from '../data/pickupPins';
import { handoffSpecificPlace, itchaHandoffPlace } from '../data/itchaPickup';
import { visibleParkingProducts } from '../utils/parkingProducts';

function formatSchedule(reservation: Reservation): string {
  const dep = reservation.departureDate.replace(/-/g, '.').slice(5);
  const arr = reservation.arrivalDate.replace(/-/g, '.').slice(5);
  const indoor = parkingTypeLabel(reservation.isIndoor);
  return `${dep} ${reservation.departureTime} → ${arr} ${reservation.arrivalTime} · ${reservation.departureTerminal} ${indoor}`;
}

/** 지난 예약과 같은 업체·터미널·실내/야외로 홈 검색을 채운다. 날짜는 손님이 고른다. */
function rebookHref(reservation: Reservation): string {
  const params = new URLSearchParams();
  params.set('terminal', reservation.departureTerminal === 'T2' ? 'T2' : 'T1');
  params.set('parking', reservation.isIndoor ? 'indoor' : 'outdoor');
  if (reservation.companyId) params.set('partner', reservation.companyId);
  params.set('src', 'rebook');
  return `/?${params.toString()}`;
}

/**
 * 출국장 인계인지 — 알림톡·가는 길과 같은 순서.
 * 확정값(업체가 바꾼 값) → 손님 선택 → 고른 상품 → 기록 없는 옛 예약은 업체 상품(둘 다면 단기주차장).
 */
function reservationIsCurbside(reservation: Reservation, company?: Company | null): boolean {
  if (reservation.handoffType) return reservation.handoffType === 'curb';
  if (reservation.faceToFace === true || Number(reservation.valetFee) > 0) return true;
  if (reservation.parkingProductId || Number(reservation.dropFee) > 0) return false;
  if (!company || itchaHandoffPlace(company.id, company.name, 'T1')) return false;
  const products = visibleParkingProducts(company);
  return products.some((p) => p.meet) && !products.some((p) => p.drop);
}

function PickupPlaceLink({
  faceToFace,
  terminal,
  place,
}: {
  faceToFace: boolean;
  terminal?: string;
  place?: string;
}) {
  const line = handoffPlaceLine(faceToFace, place);
  const href = pickupNaverMapUrl({ faceToFace, terminal, place });
  return (
    <p className="mt-1 text-sm font-semibold leading-snug text-ink">
      인계{' '}
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-[#0f1a2e]/30 underline-offset-2"
        >
          {line}
        </a>
      ) : (
        line
      )}
    </p>
  );
}

function StatusTimeline({ status }: { status: string }) {
  const step = getStatusStep(status);
  if (step < 0) {
    return (
      <p className="text-[13px] font-semibold text-rose-500">{getStatusLabel(status)}</p>
    );
  }

  return (
    <div className="mt-3">
      <div className="flex items-center">
        {RESERVATION_STEPS.map((label, i) => (
          <div key={label} className="flex flex-1 items-center">
            <div className="flex flex-col items-center gap-1">
              <div
                className={cn(
                  'h-2.5 w-2.5 rounded-full',
                  i < step
                    ? 'bg-[#0f1a2e]'
                    : i === step
                      ? 'bg-white ring-2 ring-[#0f1a2e]'
                      : 'bg-[#0f1a2e]/[0.06] ring-2 ring-[#0f1a2e]/10'
                )}
              />
              <span
                className={cn(
                  'text-[12px] font-semibold',
                  i < step ? 'text-[#0f1a2e]' : i === step ? 'font-bold text-[#0f1a2e]' : 'text-muted-light'
                )}
              >
                {label}
              </span>
            </div>
            {i < RESERVATION_STEPS.length - 1 && (
              <div
                className={cn(
                  'mx-0.5 mb-4 h-0.5 flex-1',
                  i < step ? 'bg-[#0f1a2e]' : 'bg-[#0f1a2e]/[0.06]'
                )}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * 접힌 한 줄 — 「지금 여행」 카드와 겹치는 주차장·입고 사진·보험은 기본 접어 두고,
 * 문제가 생겼을 때 한 번 눌러 펼친다 (대표 결정 2026-12-02).
 */
function FoldRow({
  icon: Icon,
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  icon: typeof MapPin;
  title: string;
  summary: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-white ring-1 ring-[#0f1a2e]/10">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex min-h-[52px] w-full items-center gap-3 px-4 py-3 text-left"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0f1a2e]/[0.06]">
          <Icon size={16} className="text-[#0f1a2e]" strokeWidth={2.25} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-bold text-[#0f1a2e]/55">{title}</span>
          <span className="block truncate text-[14px] font-semibold text-[#0f1a2e]">{summary}</span>
        </span>
        <ChevronDown
          size={18}
          strokeWidth={2}
          aria-hidden="true"
          className={cn('shrink-0 text-[#0f1a2e]/40 transition-transform', open && 'rotate-180')}
        />
      </button>
      {open ? <div className="border-t border-[#0f1a2e]/[0.06] px-4 pb-4 pt-3">{children}</div> : null}
    </div>
  );
}

function TrustBlock({
  icon: Icon,
  title,
  children,
  highlight = false,
}: {
  icon: typeof MapPin;
  title: string;
  children: ReactNode;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl p-4',
        highlight ? 'bg-[#0f1a2e]/[0.04] ring-1 ring-[#0f1a2e]/15' : 'bg-white ring-1 ring-[#0f1a2e]/10'
      )}
    >
      <div className="flex items-center gap-2">
        <div
          className={cn(
            'flex h-8 w-8 items-center justify-center rounded-xl',
            highlight ? 'bg-[#0f1a2e]/[0.1]' : 'bg-[#0f1a2e]/[0.06]'
          )}
        >
          <Icon size={16} className="text-[#0f1a2e]" strokeWidth={2.25} />
        </div>
        <p className="text-sm font-bold text-ink">{title}</p>
      </div>
      <div className="mt-3">{children}</div>
    </div>
  );
}

function PhotoStrip({
  photos,
  emptyLabel,
  size = 'sm',
}: {
  photos?: string[];
  emptyLabel: string;
  size?: 'sm' | 'md';
}) {
  if (!photos?.length) {
    return (
      <p className="text-[13px] font-medium leading-relaxed text-muted">{emptyLabel}</p>
    );
  }

  const imgClass =
    size === 'md'
      ? 'h-28 w-[9.5rem] sm:h-32 sm:w-40'
      : 'h-16 w-16';

  return (
    <div className="-mx-0.5 flex gap-2 overflow-x-auto px-0.5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {photos.map((url, index) => (
        <a
          key={`${url}_${index}`}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="block shrink-0 overflow-hidden rounded-xl ring-1 ring-[#0f1a2e]/10 shadow-sm"
        >
          <img
            src={companyPhotoUrl(url, size === 'md' ? 320 : 128)}
            alt={`주차장 사진 ${index + 1}`}
            width={size === 'md' ? 160 : 64}
            height={size === 'md' ? 128 : 64}
            className={`${imgClass} object-cover`}
            loading="lazy"
            decoding="async"
          />
        </a>
      ))}
      {/* 다음 장이 살짝 보이도록 오른쪽 여백 */}
      {photos.length > 1 && <div className="w-6 shrink-0" aria-hidden />}
    </div>
  );
}

/** 업체가 현장에서 받은 결제 — 손님에게는 우리말로 (예전엔 card·cash 가 그대로 보였음) */
function onSitePaymentLabel(method?: string | null): string {
  switch (method) {
    case 'card':
      return '현장 카드 결제 완료';
    case 'account':
      return '계좌이체 완료';
    case 'cash':
      return '현장 현금 결제 완료';
    case 'points':
      return '포인트 결제 완료';
    case 'paid':
    case 'prepaid':
    case 'online':
      return '결제 완료';
    default:
      return '현장 결제';
  }
}

export default function ReservationCard({
  reservation,
  company,
  onBookAirpick,
  onCancel,
  onSubmitReview,
  lookupPassword = '',
  autoOpenReview = false,
  onAutoOpenReviewHandled,
  showVehicle = true,
  memberOwned = false,
}: {
  reservation: Reservation;
  company?: Company;
  onBookAirpick?: () => void;
  onCancel?: (password: string) => Promise<void>;
  onSubmitReview?: (
    password: string,
    rating: number,
    body: string,
    photoDataUrls: string[]
  ) => Promise<void>;
  lookupPassword?: string;
  /** 출고 알림톡 딥링크 — 후기 모달 자동 오픈 */
  autoOpenReview?: boolean;
  onAutoOpenReviewHandled?: () => void;
  /** 로그인 화면은 차량을 회원 정보에만 둔다 */
  showVehicle?: boolean;
  /** 회원으로 접수한 예약을 그 회원이 로그인해서 보고 있을 때 — 취소·후기에 비밀번호를 묻지 않는다 */
  memberOwned?: boolean;
}) {
  const statusLabel = getStatusLabel(reservation.status);
  const checkInStaffLine = formatCheckInStaffLine(reservation.checkedInBy);
  const checkOutStaffLine = formatCheckOutStaffLine(reservation.checkedOutBy);
  const insuranceDisplay = resolveInsuranceDisplay(reservation, company);
  const trackingAccess = hasAirpickTrackingAccess(reservation);

  const checkInPhotos = reservation.checkInPhotos;
  const parkingDisplay = resolveParkingLocationDisplay(reservation, company);

  const cancelEligibility = getCancelEligibility(reservation);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [foldOpen, setFoldOpen] = useState<'lot' | 'photos' | 'insurance' | null>(null);
  const toggleFold = (key: 'lot' | 'photos' | 'insurance') =>
    setFoldOpen((prev) => (prev === key ? null : key));
  const [cancelPw, setCancelPw] = useState('');
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [reviewOpen, setReviewOpen] = useState(false);
  useBackToClose(reviewOpen, () => setReviewOpen(false));
  const autoReviewOpenedRef = useRef(false);

  const canWriteReview =
    Boolean(onSubmitReview) &&
    isReservationReviewable(reservation.status) &&
    reservation.hasReview !== true;

  useEffect(() => {
    if (!autoOpenReview || autoReviewOpenedRef.current) return;
    autoReviewOpenedRef.current = true;
    if (canWriteReview) {
      setReviewOpen(true);
    }
    onAutoOpenReviewHandled?.();
  }, [autoOpenReview, canWriteReview, onAutoOpenReviewHandled]);

  const handleCancel = async () => {
    if (!onCancel || (!memberOwned && !/^\d{4}$/.test(cancelPw))) return;
    setCancelLoading(true);
    setCancelError('');
    try {
      await onCancel(memberOwned ? '' : cancelPw);
      setCancelOpen(false);
      setCancelPw('');
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : '취소에 실패했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setCancelLoading(false);
    }
  };

  const statusStep = getStatusStep(reservation.status);
  /** 손님이 출국장 대면을 골랐는지 — 발렛비가 있어도 대면 */
  const reservationFaceToFace = reservationIsCurbside(reservation, company);
  const showParkedDetail = statusStep >= 2;
  const locationPending = !parkingDisplay && statusStep < 1;
  const paymentLabel =
    reservation.paymentStatus === 'paid'
      ? '결제 완료'
      : reservation.paymentStatus === 'awaiting'
        ? '결제 대기'
        : onSitePaymentLabel(reservation.paymentMethod);
  const freeCancelLine = formatFreeCancelUntilLine(reservation);
  // 결제한 예약: 지금 취소하면 얼마 환불되는지 (환불 규정 계산)
  const paidRefund = (() => {
    if (reservation.paymentStatus !== 'paid' || !reservation.paidWon) return null;
    const checkIn = parseCheckInDate(reservation);
    if (!checkIn) return null;
    return calcRefund({ checkIn, paidWon: reservation.paidWon, cancelAt: new Date() });
  })();
  const paidRefundLine = paidRefund ? formatRefundLine(paidRefund) : null;
  // 결제 없이(현장 결제) 잡은 예약은 돈이 오가지 않는다고 먼저 알려 준다
  const unpaidCancelLine =
    reservation.paymentStatus === 'paid' || reservation.paymentStatus === 'awaiting'
      ? null
      : '결제 전 예약이라 오가는 돈 없이 취소돼요.';

  if (reservation.status === 'cancelled') {
    const dep = reservation.departureDate.slice(5).replace('-', '.');
    const arr = reservation.arrivalDate.slice(5).replace('-', '.');
    return (
      <article className="rounded-2xl bg-[#f4f5f7] px-4 py-3">
        <p className="text-[14px] font-semibold leading-snug text-[#0f1a2e]/70">
          취소됨 · {displayCompanyName(reservation.companyName)} · {dep}–{arr} ·{' '}
          {reservation.totalPrice.toLocaleString()}원
        </p>
        {typeof reservation.refundWon === 'number' && reservation.paidWon ? (
          <p className="mt-1 text-[13px] font-semibold text-[#0f1a2e]/60">
            {reservation.refundWon > 0
              ? `${reservation.refundWon.toLocaleString()}원 환불 (카드사에 따라 반영까지 며칠 걸릴 수 있어요)`
              : '환불 없음'}
          </p>
        ) : null}
      </article>
    );
  }

  const completedTrip =
    reservation.status === 'completed_out' || reservation.status === 'checked_out';

  if (completedTrip) {
    return (
      <article className="rounded-3xl bg-neutral-50 p-5 shadow-[0_2px_8px_rgba(15,26,46,0.05)] ring-1 ring-[#0f1a2e]/8">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-flex rounded-full bg-[#0f1a2e]/[0.06] px-2.5 py-0.5 text-[12px] font-bold text-[#0f1a2e]">
              {statusLabel}
            </span>
            <h3 className="mt-2 text-base font-bold text-ink">
              {displayCompanyName(reservation.companyName)}
            </h3>
            {showVehicle ? (
              <p className="mt-0.5 text-[13px] font-medium text-muted" data-clarity-mask="True">
                {reservation.carNumber} · {reservation.carModel}
              </p>
            ) : null}
          </div>
        </div>
        <p className="mt-2 text-[13px] font-medium text-muted">{formatSchedule(reservation)}</p>
        <p className="mt-1 text-lg font-bold text-[#0f1a2e] tabular-nums">
          {reservation.totalPrice.toLocaleString()}원
          <span className="ml-2 text-[14px] font-semibold text-[#0f1a2e]/55">{paymentLabel}</span>
        </p>

        {trackingAccess ? (
          <div className="mt-4 space-y-2.5">
            <TrustBlock icon={MapPin} title="주차 위치" highlight>
              {parkingDisplay ? (
                <div className="space-y-3">
                  <div>
                    <p className="text-sm font-semibold leading-relaxed text-ink">{parkingDisplay.title}</p>
                    {parkingDisplay.detail ? (
                      <p className="mt-0.5 text-[13px] font-medium text-muted">{parkingDisplay.detail}</p>
                    ) : null}
                  </div>
                  <ParkingMapPinPreview
                    address={parkingDisplay.title}
                    mapUrl={parkingDisplay.mapUrl}
                    lat={parkingDisplay.lat}
                    lng={parkingDisplay.lng}
                    distanceLabel={undefined}
                  />
                  <div>
                    <p className="mb-1.5 text-[13px] font-bold text-muted">위치 · 주차장 사진</p>
                    <PhotoStrip
                      photos={parkingDisplay.lotPhotos}
                      size="md"
                      emptyLabel="등록된 주차장 사진이 없습니다."
                    />
                  </div>
                </div>
              ) : (
                <p className="text-[13px] font-medium leading-relaxed text-muted">
                  주차 위치 정보가 없습니다.
                </p>
              )}
            </TrustBlock>
            <TrustBlock icon={Camera} title="입고 사진">
              <PhotoStrip photos={checkInPhotos} emptyLabel="등록된 입고 사진이 없습니다." />
            </TrustBlock>
          </div>
        ) : null}

        {reservation.hasReview === true && isReservationReviewable(reservation.status) ? (
          <p className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-amber-50 py-2.5 text-[13px] font-bold text-amber-700 ring-1 ring-amber-100">
            <Star size={14} className="fill-amber-400 text-amber-400" strokeWidth={2} />
            후기 작성 완료
            {reservation.reviewPointsWon ? ` · ${reservation.reviewPointsWon.toLocaleString()}P 적립` : ''}
          </p>
        ) : null}

        {canWriteReview ? (
          <div className="mt-3">
            <button
              type="button"
              onClick={() => setReviewOpen(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0f1a2e] py-2.5 text-[13px] font-bold text-white"
            >
              <Star size={14} strokeWidth={2.25} />
              후기 작성
            </button>
          </div>
        ) : null}

        {company ? (
          <a
            href={rebookHref(reservation)}
            className="mt-2 flex h-11 w-full items-center justify-center rounded-xl border-[1.5px] border-[#c9a244] text-[14px] font-bold text-[#7a5c14]"
          >
            같은 조건으로 다시 예약
          </a>
        ) : null}

        {reviewOpen && onSubmitReview ? (
          <ReviewWriteModal
            companyName={displayCompanyName(reservation.companyName)}
            initialPassword={lookupPassword}
            requirePassword={!memberOwned}
            onClose={() => setReviewOpen(false)}
            onSubmit={async (password, rating, body, photoDataUrls) => {
              await onSubmitReview(password, rating, body, photoDataUrls);
              setReviewOpen(false);
            }}
          />
        ) : null}
      </article>
    );
  }

  return (
    <article className="rounded-3xl bg-neutral-50 p-5 shadow-[0_2px_8px_rgba(15,26,46,0.05)] ring-1 ring-[#0f1a2e]/8">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="inline-flex rounded-full bg-[#0f1a2e]/[0.06] px-2.5 py-0.5 text-[12px] font-bold text-[#0f1a2e]">
            {statusLabel}
          </span>
          <h3 className="mt-2 text-base font-bold text-ink">
            {displayCompanyName(reservation.companyName)}
          </h3>
          {showVehicle ? (
            <p className="mt-0.5 text-[13px] font-medium text-muted" data-clarity-mask="True">
              {reservation.carNumber} · {reservation.carModel}
            </p>
          ) : null}
        </div>
        <p className="max-w-[9.5rem] shrink-0 break-all text-right font-mono text-[13px] font-bold tracking-wide text-ink">
          {displayReservationCode(reservation)}
        </p>
      </div>

      <p className="mt-2 text-[13px] font-medium text-muted">{formatSchedule(reservation)}</p>
      <PickupPlaceLink
        faceToFace={reservationFaceToFace}
        terminal={reservation.departureTerminal}
        place={handoffSpecificPlace({
          faceToFace: reservationFaceToFace,
          companyId: reservation.companyId,
          companyName: company?.name || reservation.companyName,
          terminal: reservation.departureTerminal,
          fallback: company?.pickupLocation,
        })}
      />
      <p className="mt-1.5 text-[14px] font-semibold leading-snug text-[#0f1a2e]/70">
        귀국 후 착륙하면 업체로 전화 주세요. 출고 장소를 안내해 드려요
      </p>
      <p className="mt-1 text-lg font-bold text-[#0f1a2e] tabular-nums">
        {reservation.totalPrice.toLocaleString()}원
        <span className="ml-2 text-[14px] font-semibold text-[#0f1a2e]/55">{paymentLabel}</span>
      </p>
      {(reservation.pointSpentWon ?? 0) > 0 ? (
        <p className="mt-0.5 text-right text-[13px] font-semibold text-gold">
          포인트 {reservation.pointSpentWon?.toLocaleString()}원 사용
        </p>
      ) : null}

      <StatusTimeline status={reservation.status} />

      {showParkedDetail && trackingAccess ? (
        <p className="mt-3 rounded-xl bg-[#c9a962]/12 px-3 py-2 text-[13px] font-bold leading-snug text-[#0f1a2e]">
          입고가 끝났어요.{' '}
          {(checkInPhotos?.length ?? 0) > 0
            ? `입고 사진 ${checkInPhotos?.length}장과 주차 위치를 아래에서 확인하세요.`
            : '주차 위치를 아래에서 확인하세요. 입고 사진은 업체가 올리면 바로 보여요.'}
        </p>
      ) : null}

      {(checkInStaffLine || checkOutStaffLine) && (
        <div className="mt-2 space-y-0.5">
          {checkInStaffLine ? (
            <p className="text-[13px] font-semibold text-ink">{checkInStaffLine}</p>
          ) : null}
          {checkOutStaffLine ? (
            <p className="text-[13px] font-semibold text-ink">{checkOutStaffLine}</p>
          ) : null}
        </div>
      )}

      <div className="mt-4 space-y-2">
        {trackingAccess ? (
          showParkedDetail ? (
          <>
            <FoldRow
              icon={MapPin}
              title="주차장"
              summary={
                parkingDisplay
                  ? [parkingDisplay.title, parkingDisplay.detail].filter(Boolean).join(' · ')
                  : locationPending
                    ? '입고 후 등록되면 보여요'
                    : '주차 위치 준비 중'
              }
              open={foldOpen === 'lot'}
              onToggle={() => toggleFold('lot')}
            >
              {parkingDisplay ? (
                <div className="space-y-3">
                  <div>
                    <p className="text-sm font-semibold leading-relaxed text-ink">{parkingDisplay.title}</p>
                    {parkingDisplay.detail && (
                      <p className="mt-0.5 text-[13px] font-medium text-muted">{parkingDisplay.detail}</p>
                    )}
                  </div>

                  <ParkingMapPinPreview
                    address={parkingDisplay.title}
                    mapUrl={parkingDisplay.mapUrl}
                    lat={parkingDisplay.lat}
                    lng={parkingDisplay.lng}
                    distanceLabel={undefined}
                  />

                  <div>
                    <p className="mb-1.5 text-[13px] font-bold text-muted">위치 · 주차장 사진</p>
                    <PhotoStrip
                      photos={parkingDisplay.lotPhotos}
                      size="md"
                      emptyLabel="입구·주차장 사진이 등록되면 이곳에서 확인할 수 있습니다."
                    />
                  </div>
                </div>
              ) : (
                <p className="text-[13px] font-medium leading-relaxed text-muted">
                  {locationPending
                    ? '입고 후 주차장 위치가 등록되면 이곳에서 확인할 수 있습니다.'
                    : '주차 위치 정보를 준비 중입니다.'}
                </p>
              )}
            </FoldRow>

            <FoldRow
              icon={Camera}
              title="입고 사진"
              summary={
                (checkInPhotos?.length ?? 0) > 0
                  ? `${checkInPhotos?.length}장 · 눌러서 전체 보기`
                  : '업체가 올리면 바로 보여요'
              }
              open={foldOpen === 'photos'}
              onToggle={() => toggleFold('photos')}
            >
              <PhotoStrip
                photos={checkInPhotos}
                emptyLabel="입고 후 기사가 촬영한 사진이 등록됩니다."
              />
            </FoldRow>
          </>
          ) : (
            <p className="rounded-2xl bg-white px-4 py-3 text-[14px] font-medium leading-relaxed text-[#0f1a2e]/70 ring-1 ring-[#0f1a2e]/10">
              입고 후 주차장 위치와 사진이 여기에 올라옵니다.
            </p>
          )
        ) : null}

        {trackingAccess ? (
          <FoldRow
            icon={ShieldCheck}
            title="보험 · 문제가 생겼을 때"
            summary={
              insuranceDisplay.status === 'unknown' || !insuranceDisplay.summary
                ? '보험 정보가 등록되면 보여요'
                : [insuranceDisplay.summary, insuranceDisplay.coverageLimitText].filter(Boolean).join(' · ')
            }
            open={foldOpen === 'insurance'}
            onToggle={() => toggleFold('insurance')}
          >
            {insuranceDisplay.status === 'enrolled' && insuranceDisplay.summary ? (
              <InsuranceCoverageCard
                summary={insuranceDisplay.summary}
                detail={insuranceDisplay.detail}
                coverageLimitText={insuranceDisplay.coverageLimitText}
                certificateUrl={insuranceDisplay.certificateUrl}
                verifiedOn={
                  company?.verificationView?.insuranceExpired
                    ? undefined
                    : company?.verificationView?.insurance?.verifiedOn
                }
              />
            ) : insuranceDisplay.status === 'unknown' ? (
              <p className="text-[13px] font-medium leading-relaxed text-muted">
                업체 보험 가입 정보가 등록되면 이곳에서 확인할 수 있습니다.
              </p>
            ) : (
              <p className="text-sm font-semibold text-muted">{insuranceDisplay.summary}</p>
            )}
          </FoldRow>
        ) : (
          <div className="rounded-2xl bg-white p-4 ring-1 ring-[#0f1a2e]/10">
            <p className="text-sm font-bold text-ink">{AIRPICK_TRACKING_UPSELL.title}</p>
            <p className="mt-1.5 text-[13px] font-medium leading-relaxed text-muted">
              {AIRPICK_TRACKING_UPSELL.body}
            </p>
            {onBookAirpick && (
              <button
                type="button"
                onClick={onBookAirpick}
                className="mt-3 w-full rounded-xl bg-[#0f1a2e] py-2.5 text-[13px] font-bold text-white"
              >
                {AIRPICK_TRACKING_UPSELL.cta}
              </button>
            )}
          </div>
        )}

        <TrustBlock icon={Headphones} title="업체 문의">
          {buildTelHref(company?.phone) ? (
            <a
              href={buildTelHref(company?.phone)}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#0f1a2e]/[0.06] py-3 text-[13px] font-bold text-[#0f1a2e] ring-1 ring-[#0f1a2e]/12 transition-colors hover:bg-neutral-50"
            >
              <Phone size={14} strokeWidth={2.25} />
              {displayCompanyName(reservation.companyName)} ·{' '}
              {formatPhoneDisplay(company!.phone!)}
            </a>
          ) : (
            <p className="text-[13px] font-medium leading-relaxed text-muted">
              업체 연락처가 등록되면 이곳에서 전화 문의할 수 있습니다.
            </p>
          )}
          <p className="mt-2 text-[13px] font-medium leading-relaxed text-muted-light">
            입·출고 시간, 차량 상태, 입고 후 변경·취소는 주차장(업체)으로 연락해 주세요.
          </p>
        </TrustBlock>
      </div>

      {reservation.hasReview === true && isReservationReviewable(reservation.status) && (
        <p className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-amber-50 py-2.5 text-[13px] font-bold text-amber-700 ring-1 ring-amber-100">
          <Star size={14} className="fill-amber-400 text-amber-400" strokeWidth={2} />
          후기 작성 완료
          {reservation.reviewPointsWon ? ` · ${reservation.reviewPointsWon.toLocaleString()}P 적립` : ''}
        </p>
      )}

      {canWriteReview && (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setReviewOpen(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0f1a2e] py-2.5 text-[13px] font-bold text-white"
          >
            <Star size={14} strokeWidth={2.25} />
            후기 작성
          </button>
        </div>
      )}

      {onCancel &&
      (reservation.status === 'pending' ||
        reservation.status === 'scheduled' ||
        reservation.status === 'pending_in') && (
        <div className="mt-3">
          {freeCancelLine ? (
            <p
              className={cn(
                'mb-2 text-center text-[13px] font-semibold leading-relaxed',
                cancelEligibility.cancellable ? 'text-[#0f1a2e]/70' : 'text-muted'
              )}
            >
              {freeCancelLine}
            </p>
          ) : !cancelEligibility.cancellable && cancelEligibility.reason ? (
            <p className="mb-2 text-center text-[13px] font-semibold leading-relaxed text-muted">
              {cancelEligibility.reason}
            </p>
          ) : null}
          {cancelEligibility.cancellable ? (
            !cancelOpen ? (
              <button
                type="button"
                onClick={() => setCancelOpen(true)}
                className="w-full rounded-xl bg-white py-2.5 text-[13px] font-bold text-muted ring-1 ring-[#0f1a2e]/10 transition-colors hover:text-rose-500"
              >
                예약 취소
              </button>
            ) : (
              <div className="rounded-2xl bg-rose-50 p-4 ring-1 ring-rose-100">
                <div className="flex items-center gap-2">
                  <XCircle size={16} className="text-rose-500" strokeWidth={2.25} />
                  <p className="text-sm font-bold text-ink">예약을 취소할까요?</p>
                </div>
                {paidRefundLine ? (
                  <p className="mt-1.5 text-[13px] font-bold leading-relaxed text-ink">{paidRefundLine}</p>
                ) : unpaidCancelLine ? (
                  <p className="mt-1.5 text-[13px] font-bold leading-relaxed text-ink">{unpaidCancelLine}</p>
                ) : null}
                {paidRefund && paidRefund.ratio < 1 ? (
                  <p className="mt-1 text-[13px] font-medium leading-relaxed text-ink">
                    출국편이 결항됐다면 여기서 취소하지 말고{' '}
                    <a
                      href={COMPANY_LEGAL.kakaoChatUrl}
                      target="_blank"
                      rel="noopener"
                      className="font-bold underline underline-offset-2"
                    >
                      카카오 채널
                    </a>
                    로 결항 문자를 보내 주세요. 전액 환불해 드려요.
                  </p>
                ) : null}
                <p className="mt-1.5 text-[13px] font-medium leading-relaxed text-ink">
                  업체가 취소하고 다른 곳에서 다시 결제하라고 했나요? 취소하기 전에{' '}
                  <a
                    href={COMPANY_LEGAL.kakaoChatUrl}
                    target="_blank"
                    rel="noopener"
                    className="font-bold underline underline-offset-2"
                  >
                    카카오 채널
                  </a>
                  로 먼저 알려 주세요.
                </p>
                <p className="mt-1.5 text-[13px] font-medium leading-relaxed text-muted">
                  {memberOwned
                    ? '취소 후에는 되돌릴 수 없습니다.'
                    : '취소 후에는 되돌릴 수 없습니다. 예약 비밀번호 4자리를 입력해 주세요.'}
                </p>
                {!memberOwned ? (
                  <label className="mt-3 block">
                    <span className="mb-1.5 block text-[13px] font-bold text-ink">예약 비밀번호</span>
                    <input
                      type="password"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={4}
                      value={cancelPw}
                      onChange={(e) => setCancelPw(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="비밀번호 4자리"
                      className="w-full rounded-xl border border-rose-200 bg-white px-3 py-2.5 text-sm font-semibold tracking-widest text-ink outline-none focus:border-rose-400"
                    />
                  </label>
                ) : null}
                {cancelError && (
                  <p className="mt-2 text-[13px] font-semibold text-rose-600">{cancelError}</p>
                )}
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCancelOpen(false);
                      setCancelPw('');
                      setCancelError('');
                    }}
                    className="flex-1 rounded-xl bg-white py-2.5 text-[13px] font-bold text-muted ring-1 ring-[#0f1a2e]/12"
                  >
                    닫기
                  </button>
                  <button
                    type="button"
                    disabled={cancelLoading || (!memberOwned && !/^\d{4}$/.test(cancelPw))}
                    onClick={handleCancel}
                    className="flex-1 rounded-xl bg-rose-500 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-rose-600 disabled:opacity-60"
                  >
                    {cancelLoading ? '취소 중…' : '예약 취소 확정'}
                  </button>
                </div>
              </div>
            )
          ) : null}
        </div>
      )}

      {/* 안심케어 — 입고 뒤에만, 작은 한 줄로 (업체를 의심하게 만드는 큰 배너는 쓰지 않는다) */}
      {showParkedDetail ? (
        <a
          href={COMPANY_LEGAL.kakaoChatUrl}
          target="_blank"
          rel="noopener"
          className="mt-4 flex items-center justify-center gap-1.5 text-[13px] font-medium text-[#0f1a2e]/55 hover:text-[#0f1a2e]"
        >
          <ShieldCheck size={14} strokeWidth={2.25} className="shrink-0 text-[#c9a962]" aria-hidden />
          <span>
            {AIRPICK_CARE.name} 적용 · {AIRPICK_CARE.claimCta}
          </span>
        </a>
      ) : null}

      {reviewOpen && onSubmitReview && (
        <ReviewWriteModal
          companyName={displayCompanyName(reservation.companyName)}
          initialPassword={lookupPassword}
          requirePassword={!memberOwned}
          onClose={() => setReviewOpen(false)}
          onSubmit={async (password, rating, body, photoDataUrls) => {
            await onSubmitReview(password, rating, body, photoDataUrls);
            setReviewOpen(false);
          }}
        />
      )}
    </article>
  );
}
