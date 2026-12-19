import { Car, ChevronRight, Clock, KeyRound, MapPin, Phone, Receipt, Shield, Star, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import AffiliatePrice from './AffiliatePrice';
import AirportSavingsLine from './AirportSavingsLine';
import CompanyServiceStandard from './CompanyServiceStandard';
import CompanyVerificationDocuments from './CompanyVerificationDocuments';
import ParkingMapPinPreview from './ParkingMapPinPreview';
import { goToPartnerPageSameTab, isDesktopViewport, partnerPageHref } from '../data/partnerPages';
import { pickupPin } from '../data/pickupPins';
import { trackOutboundClick } from '../lib/analytics';
import {
  fetchCompanyReviewSnapshot,
  SHOW_PUBLIC_REVIEW_DATES,
  formatReviewDate,
  type CompanyReviewSnapshot,
} from '../lib/reviews';
import type { BookingSearch, Company, CompanyParkingLot, CompanyReview } from '../types';
import { listCompanyParkingLotsForDisplay } from '../utils/companyParking';
import { buildTelHref, formatPhoneDisplay } from '../utils/contact';
import { formatStayPhrase } from '../utils/dates';
import { displayCompanyName } from '../utils/display';
import { companyPhotoUrl, companyThumbnailUrl } from '../utils/imageUrl';
import { companyCardPhotoUrl } from '../utils/parkingLocation';
import {
  companySupportsIndoor,
  companySupportsOutdoor,
  companyValetFee,
  parkingTypeLabel,
} from '../utils/parkingType';
import {
  companyDropFee,
  findParkingProduct,
  handoffSearchForCompany,
  keyHandoverLine,
  valetHandoffTitle,
} from '../utils/parkingProducts';
import { getParkingDayCount, getPriceBreakdown } from '../utils/pricing';
import { resolveCompanyUsageSteps } from '../utils/companyUsageGuide';
import { DEFAULT_CANCEL_CUTOFF_HOURS } from '../utils/reservationCancel';
import { displayCoverageLimitText } from '../utils/insurance';
import { displayInsuranceLabel } from '../utils/trust';
import { shouldShowInsuranceBadge } from '../utils/trustDisplay';
import { cn } from '../utils/cn';
import { serviceStandardHasMeetingPlace } from '../utils/serviceStandard';
import { APP_CONFIG } from '../constants/appConfig';
import { AIRPICK_CARE, PRICE_INCLUSION } from '../constants/marketing';
import { isPaymentStepVisible } from '../lib/paymentMode';
import { useBodyScrollLock } from '../lib/scrollLock';

function StarRating({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <div className="flex items-center gap-0.5" aria-label={`별점 ${rating}점`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          size={size}
          className={cn(
            i < Math.round(rating) ? 'fill-amber-400 text-amber-400' : 'text-sky-tint'
          )}
          strokeWidth={2}
        />
      ))}
    </div>
  );
}

function ReviewItem({ review }: { review: CompanyReview }) {
  const identity = [review.authorMask, review.carMask].filter(Boolean).join(' · ');
  const photos = (review.photoUrls ?? []).filter(Boolean).slice(0, 3);
  return (
    <div className="rounded-xl bg-white px-3.5 py-3 ring-1 ring-sky-border/50">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-ink">{identity || '익명'}</p>
              {SHOW_PUBLIC_REVIEW_DATES ? (
                <p className="mt-0.5 text-[13px] font-medium text-muted-light">
                  {formatReviewDate(review.createdAt)}
                </p>
              ) : null}
            </div>
            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-amber-500 px-1.5 py-0.5 text-[12px] font-bold text-white">
              <Star size={10} className="fill-white text-white" aria-hidden />
              {review.rating}
            </span>
          </div>
          <div className="mt-1.5">
            <StarRating rating={review.rating} size={11} />
          </div>
          {review.body?.trim() ? (
            <p className="mt-1.5 text-sm leading-relaxed text-ink">{review.body.trim()}</p>
          ) : null}
          <p className="mt-2 text-[13px] font-semibold text-muted">주차대행</p>
        </div>
        {photos.length > 0 ? (
          <div
            className={cn(
              'grid shrink-0 gap-1',
              photos.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
            )}
          >
            {photos.map((url, index) => (
              <a
                key={`${url}_${index}`}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="block overflow-hidden rounded-lg ring-1 ring-sky-border/60"
              >
                <img
                  src={companyThumbnailUrl(url, 96)}
                  alt={`후기 사진 ${index + 1}`}
                  width={48}
                  height={48}
                  className="h-12 w-12 object-cover"
                  loading="lazy"
                  decoding="async"
                />
              </a>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function FactIconRow({
  icon: Icon,
  title,
  detail,
}: {
  icon: typeof Car;
  title: string;
  detail?: string;
}) {
  return (
    <li className="flex gap-2.5">
      <Icon size={20} strokeWidth={2} className="mt-0.5 shrink-0 text-ink" aria-hidden />
      <span className="min-w-0 text-[15px] font-semibold leading-snug text-ink">
        {title}
        {detail ? (
          <span className="font-medium text-ink/55"> · {detail}</span>
        ) : null}
      </span>
    </li>
  );
}

function nightSurchargeLine(company: Company): string | null {
  const fee = company.surchargePrice;
  const start = company.surchargeStartTime?.trim();
  const end = company.surchargeEndTime?.trim();
  if (typeof fee !== 'number' || fee <= 0 || !start || !end) return null;
  return `${start}–${end} 입고·출고 시 ${fee.toLocaleString()}원`;
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3 text-sm">
      <span className="w-16 shrink-0 font-semibold text-muted">{label}</span>
      <span className="font-medium leading-snug text-ink">{value}</span>
    </div>
  );
}

function LotPhotoStrip({ photos }: { photos?: string[] }) {
  if (!photos?.length) return null;
  return (
    <div className="-mx-0.5 flex gap-2 overflow-x-auto px-0.5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {photos.map((url, index) => (
        <a
          key={`${url}_${index}`}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="block shrink-0 overflow-hidden rounded-xl ring-1 ring-sky-border/60"
        >
          <img
            src={companyPhotoUrl(url, 320)}
            alt={`주차장 사진 ${index + 1}`}
            width={160}
            height={112}
            className="h-28 w-40 object-cover"
            loading="lazy"
            decoding="async"
          />
        </a>
      ))}
      {photos.length > 1 ? <div className="w-6 shrink-0" aria-hidden /> : null}
    </div>
  );
}

function ParkingLotCard({ lot }: { lot: CompanyParkingLot }) {
  const typeLabel = parkingTypeLabel(lot.type === 'indoor');
  const hasLocation =
    !!lot.parkingAddress?.trim() || (lot.lat != null && lot.lng != null) || !!lot.mapUrl;

  return (
    <div className="rounded-xl bg-white px-3.5 py-3 ring-1 ring-sky-border/60">
      <div className="flex items-start gap-2">
        <MapPin size={16} className="mt-0.5 shrink-0 text-brand" strokeWidth={2.25} />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold text-brand">
            {lot.name || `${typeLabel} 주차장`}
          </p>
          {lot.parkingAddress?.trim() ? (
            <p className="mt-0.5 text-sm font-semibold leading-snug text-ink">
              {lot.parkingAddress.trim()}
            </p>
          ) : (
            <p className="mt-0.5 text-[13px] font-medium text-muted">주소 미등록</p>
          )}
        </div>
      </div>
      {hasLocation ? (
        <div className="mt-2.5">
          <ParkingMapPinPreview
            address={lot.parkingAddress}
            mapUrl={lot.mapUrl}
            lat={lot.lat}
            lng={lot.lng}
          />
        </div>
      ) : null}
      {lot.photos?.length ? (
        <div className="mt-2.5">
          <p className="mb-1.5 text-[13px] font-bold text-muted">주차장 사진</p>
          <LotPhotoStrip photos={lot.photos} />
        </div>
      ) : null}
    </div>
  );
}

/** 요금 구성 — 기본·추가일·할증을 나눠 「왜 이 금액인지」 보여 준다. 명세 합이 총액과 다르면 총액만. */
function PriceBreakdownCard({
  company,
  search,
  affiliateDiscountWon,
}: {
  company: Company;
  search: BookingSearch;
  affiliateDiscountWon: number;
}) {
  // 목록 금액(calculateComparePrice)과 같은 규칙 — 출국장 인계비·비대면 추가요금까지 넣어야 총액이 목록과 같다
  const isT2 = search.terminal === 'T2' || (search.arrivalTerminal ?? search.terminal) === 'T2';
  const meetFee = companyValetFee(company, search.terminal);
  const valetFee = search.faceToFace && meetFee != null ? meetFee : 0;
  const dropFee =
    !search.faceToFace && findParkingProduct(company, search, false)
      ? companyDropFee(company, search.terminal)
      : 0;
  const b = getPriceBreakdown(
    company,
    search.departureDate,
    search.arrivalDate,
    search.isIndoor,
    isT2,
    search.departureTime,
    search.arrivalTime,
    false,
    valetFee,
    dropFee
  );
  const rows: { label: string; detail?: string; won: number; always?: boolean }[] = [
    { label: `기본 요금 (${b.baseDays}일)`, won: b.basePrice, always: true },
    { label: `추가 ${b.extraDays}일`, won: b.extraAmount },
    {
      label: '야간 할증',
      detail: b.nightDetails.length ? b.nightDetails.join(' · ') : undefined,
      won: b.nightSurcharge,
      always: true,
    },
    { label: '2터미널 할증', won: b.t2Surcharge },
    { label: '혼잡 시간 할증', won: b.peakSurcharge },
    { label: '터미널 인계비', won: b.valetFee },
    { label: '단기주차장 입고 추가요금', won: b.dropFee },
  ];
  const sum = rows.reduce((acc, r) => acc + r.won, 0);
  const consistent = Math.round(sum) === Math.round(b.total);
  const discount = Math.min(Math.max(0, affiliateDiscountWon), b.total);
  const won = (n: number) => `${Math.round(n).toLocaleString()}원`;

  return (
    <section className="mt-4 rounded-2xl bg-white p-4 ring-1 ring-[#0f1a2e]/10" aria-label="요금 구성">
      <p className="text-[13px] font-bold text-brand">요금 구성 · {formatStayPhrase(b.days)}</p>
      {consistent ? (
        <ul className="mt-2.5 space-y-1.5">
          {rows
            .filter((r) => r.always || r.won > 0)
            .map((r) => (
              <li key={r.label} className="flex items-start justify-between gap-3 text-[14px]">
                <span className="font-medium text-ink/75">
                  {r.label}
                  {r.detail ? <span className="ml-1 text-[13px] text-muted">({r.detail})</span> : null}
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-ink">{won(r.won)}</span>
              </li>
            ))}
        </ul>
      ) : null}
      {discount > 0 ? (
        <div className="mt-1.5 flex items-center justify-between gap-3 text-[14px]">
          <span className="font-medium text-ink/75">제휴 할인</span>
          <span className="font-semibold tabular-nums text-emerald-700">−{won(discount)}</span>
        </div>
      ) : null}
      <div className="mt-2.5 flex items-center justify-between gap-3 border-t border-[#0f1a2e]/10 pt-2.5">
        <span className="text-[14px] font-bold text-ink">총액</span>
        <span className="text-[17px] font-bold tabular-nums text-ink">{won(b.total - discount)}</span>
      </div>
      <p className="mt-2 text-[13px] font-medium leading-relaxed text-muted">
        예약 화면에서 일정·터미널을 바꾸면 금액이 다시 계산돼요.
      </p>
    </section>
  );
}

export default function CompanyDetailSheet({
  company,
  price,
  search: searchProp,
  affiliateDiscountWon = 0,
  onClose,
  onBook,
}: {
  company: Company;
  price: number;
  search: BookingSearch;
  /** 제휴 손님 할인(원) — 있으면 정상가 취소선 + 할인가 */
  affiliateDiscountWon?: number;
  onClose: () => void;
  onBook: () => void;
}) {
  useBodyScrollLock();
  // 업체 상세·비교·다시 예약 링크로 바로 열려도 인계 방식은 업체 상품대로
  const search = useMemo(
    () => ({ ...searchProp, ...handoffSearchForCompany(company, searchProp) }),
    [company, searchProp]
  );
  const name = displayCompanyName(company.name);
  const [reviewSnapshot, setReviewSnapshot] = useState<CompanyReviewSnapshot | null>(null);

  useEffect(() => {
    let cancelled = false;
    setReviewSnapshot(null);
    void fetchCompanyReviewSnapshot(company.id).then((snapshot) => {
      if (!cancelled) setReviewSnapshot(snapshot);
    });
    return () => {
      cancelled = true;
    };
  }, [company.id]);

  useEffect(() => {
    if (!reviewSnapshot || reviewSnapshot.count <= 0 || reviewSnapshot.averageRating == null) {
      return;
    }

    const scriptId = `ld-company-review-${company.id}`;
    document.getElementById(scriptId)?.remove();

    const reviewsLd = reviewSnapshot.recent.map((review) => ({
      '@type': 'Review',
      author: {
        '@type': 'Person',
        name: review.authorMask || '익명',
      },
      ...(SHOW_PUBLIC_REVIEW_DATES && review.createdAt.slice(0, 10)
        ? { datePublished: review.createdAt.slice(0, 10) }
        : {}),
      reviewRating: {
        '@type': 'Rating',
        ratingValue: review.rating,
        bestRating: 5,
        worstRating: 1,
      },
      ...(review.body?.trim() ? { reviewBody: review.body.trim() } : {}),
    }));

    const payload = {
      '@context': 'https://schema.org',
      '@type': 'LocalBusiness',
      name,
      url: 'https://www.에어픽.kr/',
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: reviewSnapshot.averageRating,
        reviewCount: reviewSnapshot.count,
        bestRating: 5,
        worstRating: 1,
      },
      ...(reviewsLd.length > 0 ? { review: reviewsLd } : {}),
    };

    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = scriptId;
    script.text = JSON.stringify(payload);
    document.head.appendChild(script);

    return () => {
      document.getElementById(scriptId)?.remove();
    };
  }, [company.id, name, reviewSnapshot]);

  const terminals =
    company.terminals?.length > 0 ? company.terminals.join(' · ') : 'T1 · T2';

  const parkingTypes = [
    companySupportsIndoor(company) && parkingTypeLabel(true),
    companySupportsOutdoor(company) && parkingTypeLabel(false),
  ]
    .filter(Boolean)
    .join(' · ');

  const telHref = buildTelHref(company.phone);
  const parkingLots = listCompanyParkingLotsForDisplay(company, search.isIndoor);
  const usageSteps = resolveCompanyUsageSteps(company);

  const pickupId =
    // 인계 방식은 업체가 등록한 상품대로 (실내라고 대면으로 고정하지 않음)
    search.pickupPointId === 'depart' || search.faceToFace
      ? 'depart'
      : 'short';
  const pin = pickupPin(search.terminal, pickupId);
  const meetHandoff = pin.meetHandoff;
  const transferTitle = valetHandoffTitle(meetHandoff);
  // 업체 페이지(요금표·자주 묻는 질문·후기 전체) — 지금 고른 날짜를 가지고 간다
  const pageHref = partnerPageHref(company.id, search);
  // 키 보관은 업체가 상품에 적은 방식대로 (홈 카드와 같은 문구)
  const product = findParkingProduct(company, search, meetHandoff);
  const keyTitle = keyHandoverLine(product, meetHandoff);
  const keyChip = keyTitle ? (product?.keyHandover === 'keep' ? '키 직접 보관' : '키 맡김') : null;
  const lotLabel = parkingTypeLabel(search.isIndoor);
  const thumbSrc = companyThumbnailUrl(companyCardPhotoUrl(company, search.isIndoor), 128);
  const stay = formatStayPhrase(
    getParkingDayCount(search.departureDate, search.arrivalDate)
  );
  const nightLine = nightSurchargeLine(company);
  const insuranceLabel =
    shouldShowInsuranceBadge(company) ? displayInsuranceLabel(company) : undefined;
  const coverageLimitText = displayCoverageLimitText(company);

  const reviewsLoading = reviewSnapshot == null;
  const reviews = reviewSnapshot?.recent ?? [];
  const reviewCount = reviewSnapshot?.count ?? 0;
  const reviewAverage = reviewSnapshot?.averageRating;

  return (
    /* 헤더·하단 탭 사이에만 띄움 — 예전엔 하단 탭이 「예약하기」 버튼을 가렸음 */
    <div className="fixed inset-x-0 top-[var(--app-header-h,60px)] bottom-[var(--app-tab-h,56px)] z-[55] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-sky-deep/50"
        aria-label="닫기"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${name} 상세`}
        className="relative z-10 flex max-h-full w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-xl sm:rounded-3xl lg:max-w-5xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-sky-border/50 px-5 py-4">
          <div className="flex min-w-0 gap-3">
            {thumbSrc ? (
            <img
              src={thumbSrc}
              alt={name}
              width={64}
              height={64}
              className="h-16 w-16 shrink-0 rounded-2xl object-cover ring-2 ring-sky-tint"
              decoding="async"
            />
            ) : null}
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-brand">에어픽 입점 · 주차대행</p>
              <h2 className="text-lg font-bold text-ink">{name}</h2>
              {!reviewsLoading && reviewCount > 0 && reviewAverage != null ? (
                <div className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-muted">
                  <Star size={13} className="fill-amber-400 text-amber-400" aria-hidden />
                  <span className="tabular-nums text-ink">{reviewAverage.toFixed(1)}</span>
                  <span>·</span>
                  <span>후기 {reviewCount}</span>
                </div>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-full p-2 hover:bg-sky-tint"
            aria-label="닫기"
          >
            <X size={20} className="text-muted" />
          </button>
        </div>

        {/* PC(lg↑): 왼쪽 정보 스크롤 · 오른쪽 금액·예약 고정 */}
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 lg:px-6 lg:py-5">
          <section className="rounded-2xl bg-sky-bg p-4 ring-1 ring-sky-border/60">
            <p className="text-[13px] font-bold text-brand">이 상품</p>
            <ul className="mt-3 space-y-2.5">
              <FactIconRow icon={Car} title={transferTitle} detail={pin.detail} />
              {keyTitle ? <FactIconRow icon={KeyRound} title={keyTitle} /> : null}
              {insuranceLabel || coverageLimitText ? (
                <FactIconRow
                  icon={Shield}
                  title={coverageLimitText || insuranceLabel || '입점 확인 보험'}
                  detail={
                    coverageLimitText && insuranceLabel ? insuranceLabel : undefined
                  }
                />
              ) : null}
              <FactIconRow icon={MapPin} title={`${lotLabel} · ${search.terminal}`} />
              <FactIconRow
                icon={Clock}
                title={`입고 ${DEFAULT_CANCEL_CUTOFF_HOURS}시간 전까지 무료 취소`}
                detail={`이후 입고 전까지 ${Math.round(APP_CONFIG.refund.lateRefundRatio * 100)}% 환불 · 입고 후 환불 불가`}
              />
              <FactIconRow
                icon={Receipt}
                title={PRICE_INCLUSION.detailTitle}
                detail={PRICE_INCLUSION.detailBody}
              />
              {nightLine ? (
                <FactIconRow icon={Clock} title="야간·새벽 할증" detail={nightLine} />
              ) : null}
            </ul>
          </section>

          <PriceBreakdownCard company={company} search={search} affiliateDiscountWon={affiliateDiscountWon} />

          {/* 에어픽 안심케어 — 입점 업체 전부 적용 */}
          <section className="mt-4 rounded-2xl bg-[#0f1a2e] p-4 text-white" aria-label={AIRPICK_CARE.name}>
            <p className="flex items-center gap-1.5 text-[14px] font-bold">
              <img src="/brand-mark-gold.png?v=10" alt="" width={18} height={18} className="h-[18px] w-[18px] shrink-0 object-contain" draggable={false} />
              {AIRPICK_CARE.name} 적용
            </p>
            <ul className="mt-2 space-y-1 text-[14px] font-medium leading-relaxed text-white/80">
              {AIRPICK_CARE.items
                .filter((item) => item.id !== 'verified')
                .map((item) => (
                  <li key={item.id}>· {item.title}</li>
                ))}
            </ul>
            <a href={AIRPICK_CARE.href} target="_blank" rel="noopener" className="mt-2 inline-block text-[14px] font-bold text-[#e3c987] underline underline-offset-2">
              안심케어 자세히 보기
            </a>
          </section>

          <section className="mt-4 space-y-3 rounded-2xl bg-sky-bg p-4 ring-1 ring-sky-border/60">
            <p className="text-[13px] font-bold text-brand">이용 방법</p>
            <ol className="space-y-3">
              {usageSteps.map((step, index) => (
                <li key={`${step.title}_${index}`} className="flex gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-[12px] font-bold text-white">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-ink">{step.title}</p>
                    <p className="mt-0.5 text-[14px] font-medium leading-relaxed text-muted">
                      {step.body}
                    </p>
                    {step.mediaSrc ? (
                      <img
                        src={companyPhotoUrl(step.mediaSrc, 640)}
                        alt={step.title}
                        width={320}
                        height={180}
                        className="mt-2 max-h-36 w-full rounded-xl object-cover ring-1 ring-sky-border/50"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
            {company.pickupLocation?.trim() &&
            !(company.usageSteps && company.usageSteps.length > 0) &&
            !serviceStandardHasMeetingPlace(company.serviceStandard) ? (
              <p className="text-[13px] font-medium leading-relaxed text-muted">
                인계 · {company.pickupLocation.trim()}
              </p>
            ) : null}
          </section>

          {company.serviceStandard ? <CompanyServiceStandard view={company.serviceStandard} /> : null}

          <section className="mt-4 space-y-2 rounded-2xl bg-sky-bg p-4 ring-1 ring-sky-border/60">
            <p className="text-[13px] font-bold text-brand">업체 정보</p>
            <InfoRow label="터미널" value={terminals} />
            {parkingTypes ? <InfoRow label="주차" value={parkingTypes} /> : null}
            {telHref ? (
              <div className="flex items-center gap-3 text-sm">
                <span className="w-16 shrink-0 font-semibold text-muted">문의</span>
                <a
                  href={telHref}
                  className="inline-flex min-w-0 items-center gap-1.5 font-bold text-brand underline-offset-2 hover:underline"
                  onClick={() =>
                    trackOutboundClick({
                      category: 'phone',
                      destination: company.phone || '',
                      itemId: company.id,
                      itemName: name,
                    })
                  }
                >
                  <Phone size={14} strokeWidth={2.25} aria-hidden />
                  {formatPhoneDisplay(company.phone!)}
                </a>
              </div>
            ) : (
              <p className="text-[13px] font-medium leading-relaxed text-muted">
                업체 연락처가 아직 등록되지 않았습니다. 예약 후 안내되거나, 에어픽 고객센터로 문의해
                주세요.
              </p>
            )}
          </section>

          <div className="mt-4">
            <CompanyVerificationDocuments company={company} />
          </div>

          {parkingLots.length > 0 ? (
            <section className="mt-4 space-y-2">
              <p className="text-[13px] font-bold text-brand">주차장 위치</p>
              {parkingLots.map((lot) => (
                <ParkingLotCard key={lot.id} lot={lot} />
              ))}
            </section>
          ) : null}

          <section className="mt-4">
            <p className="text-[13px] font-bold text-brand">
              {reviewSnapshot && reviewSnapshot.count > 0
                ? `평점과 실후기 ${reviewSnapshot.count}건`
                : '실후기'}
            </p>
            <div className="mt-2 space-y-2">
              {reviewsLoading ? (
                <p className="rounded-xl bg-sky-bg py-6 text-center text-[13px] font-medium text-muted">
                  후기 불러오는 중…
                </p>
              ) : reviews.length > 0 ? (
                reviews.map((review) => <ReviewItem key={review.id} review={review} />)
              ) : (
                <div className="rounded-xl bg-sky-bg px-4 py-6 text-center text-[13px] leading-relaxed text-muted ring-1 ring-sky-border/50">
                  <p className="font-semibold text-ink">신규 입점</p>
                  <p className="mt-2">
                    에어픽은 이용 고객의 실후기만 표시합니다.
                    <br />
                    가짜 별점·시드 후기는 사용하지 않습니다.
                  </p>
                  <p className="mt-2">이용 후 예약 탭에서 후기를 남길 수 있습니다.</p>
                </div>
              )}
            </div>
          </section>

          {pageHref ? (
            // PC: 새 탭. 폰: 같은 탭으로 가고, 뒤로 오면 고른 날짜가 남아 있다
            <a
              href={pageHref}
              target="_blank"
              rel="noopener"
              onClick={(e) => {
                if (isDesktopViewport()) return;
                e.preventDefault();
                goToPartnerPageSameTab(pageHref, search);
              }}
              className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3.5 ring-1 ring-sky-border/60 transition active:scale-[0.99]"
            >
              <span className="min-w-0">
                <span className="block text-[14px] font-bold text-ink">업체 페이지 전체 보기</span>
                <span className="mt-0.5 block text-[13px] font-medium text-muted">
                  요금표 · 자주 묻는 질문 · 후기
                </span>
              </span>
              <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
            </a>
          ) : null}
        </div>

        <div className="shrink-0 border-t border-sky-border/50 bg-white px-5 py-3 pb-[max(1rem,env(safe-area-inset-bottom))] lg:flex lg:w-80 lg:flex-col lg:justify-start lg:border-l lg:border-t-0 lg:px-6 lg:py-6 lg:rounded-br-3xl">
          <div className="mb-3 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-sky-bg px-2.5 py-1 text-[12px] font-bold text-ink ring-1 ring-sky-border/60">
              {transferTitle}
            </span>
            <span className="rounded-full bg-sky-bg px-2.5 py-1 text-[12px] font-bold text-ink ring-1 ring-sky-border/60">
              {lotLabel}
            </span>
            {keyChip ? (
              <span className="rounded-full bg-sky-bg px-2.5 py-1 text-[12px] font-bold text-ink ring-1 ring-sky-border/60">
                {keyChip}
              </span>
            ) : null}
          </div>
          <div className="mb-3 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-muted">총 {stay}{isPaymentStepVisible() ? '' : ' · 현장 결제'}</p>
              <AffiliatePrice
                price={price}
                affiliateDiscountWon={affiliateDiscountWon}
                size="lg"
                align="start"
                className="mt-0.5"
                priceClassName={
                  affiliateDiscountWon > 0
                    ? 'text-2xl font-bold text-muted-light'
                    : 'text-2xl font-bold text-ink'
                }
              />
              <AirportSavingsLine
                days={getParkingDayCount(search.departureDate, search.arrivalDate)}
                displayPriceWon={price}
                className="mt-1"
              />
            </div>
            {telHref ? (
              <a
                href={telHref}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl px-2 py-2 text-[13px] font-bold text-brand"
                onClick={() =>
                  trackOutboundClick({
                    category: 'phone',
                    destination: company.phone || '',
                    itemId: company.id,
                    itemName: name,
                  })
                }
              >
                <Phone size={14} strokeWidth={2.25} aria-hidden />
                전화
              </a>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onBook}
            className="w-full rounded-2xl bg-[#0f1a2e] py-3.5 text-sm font-bold text-white transition-colors hover:bg-brand active:scale-[0.99]"
          >
            예약하기
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}
