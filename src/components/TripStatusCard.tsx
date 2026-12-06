import { Phone, Plane } from 'lucide-react';
import type { Company, Reservation } from '../types';
import { displayCompanyName } from '../utils/display';
import { displayReservationCode } from '../utils/bookingNo';
import { buildTelHref } from '../utils/contact';
import { cn } from '../utils/cn';
import { parkingTypeLabel } from '../utils/parkingType';
import { resolveParkingLocationDisplay } from '../utils/parkingLocation';
import { hasAirpickTrackingAccess } from '../utils/reservationSource';
import { todaySeoulYmd, ymdToInputValue } from '../lib/icnFlight';

/**
 * 마이페이지 맨 위 「지금 여행」 카드 (2026-12-02 시안).
 * 상태 칩 → 맡김·주차 완료·찾는 날 3단계 → 입고 사진·주차 위치 → 귀국편 → 예약 상세·업체 전화.
 * 이동 기록(시속)·귀국 진행 버튼은 업체 앱 버튼이 생긴 뒤에 붙인다.
 */

const HANDED = new Set(['pending_in', 'checked_in', 'completed_in', 'request_out', 'checked_out', 'completed_out']);
const PARKED = new Set(['checked_in', 'completed_in', 'request_out', 'checked_out', 'completed_out']);

function todayYmd(): string {
  return ymdToInputValue(todaySeoulYmd()) || todaySeoulYmd();
}

function dayDiff(fromYmd: string, toYmd: string): number {
  const [y1, m1, d1] = fromYmd.split('-').map(Number);
  const [y2, m2, d2] = toYmd.split('-').map(Number);
  if (!y1 || !y2) return 0;
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

function mmdd(ymd: string): string {
  const p = ymd.split('-');
  return p.length < 3 ? ymd : `${Number(p[1])}/${Number(p[2])}`;
}

function koreanDate(ymd: string): string {
  const p = ymd.split('-');
  return p.length < 3 ? ymd : `${Number(p[1])}월 ${Number(p[2])}일`;
}

/** ISO 시각 → 한국 시간 HH:mm */
function kstTime(iso?: string): string {
  const ms = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(ms)) return '';
  const k = new Date(ms + 9 * 60 * 60 * 1000);
  return `${String(k.getUTCHours()).padStart(2, '0')}:${String(k.getUTCMinutes()).padStart(2, '0')}`;
}

function kstYmd(iso?: string): string {
  const ms = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(ms)) return '';
  return new Date(ms + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

type Chip = { label: string; tone: 'gold' | 'navy' };

function tripChip(r: Reservation): Chip {
  const today = todayYmd();
  const dep = r.departureDate;
  const arr = r.arrivalDate;
  if (r.status === 'request_out') return { label: '출고 준비 중', tone: 'gold' };
  if (PARKED.has(r.status)) {
    if (today === arr) return { label: '오늘 귀국', tone: 'gold' };
    const n = Math.max(1, dayDiff(dep, today) + 1);
    return { label: `보관 중 · ${n}일째`, tone: 'gold' };
  }
  if (r.status === 'pending_in') return { label: '차 받는 중', tone: 'gold' };
  if (today < dep) return { label: `예약 확정 · 출국 D-${dayDiff(today, dep)}`, tone: 'navy' };
  if (today === dep) return { label: '오늘 출국 · 차 맡기는 날', tone: 'gold' };
  return { label: '예약 확정', tone: 'navy' };
}

export default function TripStatusCard({
  reservation,
  company,
  onOpenDetail,
}: {
  reservation: Reservation;
  company?: Company;
  onOpenDetail: () => void;
}) {
  const chip = tripChip(reservation);
  const handed = HANDED.has(reservation.status);
  const parked = PARKED.has(reservation.status);
  const tracking = hasAirpickTrackingAccess(reservation);
  const photos = reservation.checkInPhotos ?? [];
  const parking = resolveParkingLocationDisplay(reservation, company);
  const parkingLine = parking ? parking.detail || parking.title : '';
  const telHref = buildTelHref(company?.phone);

  const parkedAt = kstTime(reservation.checkedInAt);
  const parkedDay = kstYmd(reservation.checkedInAt);
  const steps = [
    {
      label: '맡김',
      value: `${mmdd(reservation.departureDate)} ${(reservation.departureTime || '').slice(0, 5)}`.trim(),
      done: handed,
    },
    {
      label: '주차 완료',
      value: parked
        ? parkedAt
          ? `${mmdd(parkedDay || reservation.departureDate)} ${parkedAt}`
          : '완료'
        : '대기',
      done: parked,
    },
    {
      label: '찾는 날',
      value: `${mmdd(reservation.arrivalDate)} ${(reservation.arrivalTime || '').slice(0, 5)}`.trim(),
      done: false,
    },
  ];

  const flight = (reservation.arrivalFlight || '').trim().toUpperCase();
  const vehicle = [reservation.carNumber, reservation.carModel].filter(Boolean).join(' · ');

  return (
    <section
      data-clarity-mask="True"
      aria-label="지금 여행"
      className="relative rounded-[24px] bg-white p-5 shadow-[0_10px_30px_rgba(15,26,46,0.10)]"
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-bold',
            chip.tone === 'gold' ? 'bg-[#fbf5e6] text-[#7a5c14]' : 'bg-[#eef1f5] text-[#0f1a2e]'
          )}
        >
          <span
            className={cn('h-2 w-2 rounded-full', chip.tone === 'gold' ? 'bg-[#c9a244]' : 'bg-[#0f1a2e]')}
            aria-hidden="true"
          />
          {chip.label}
        </span>
        <span className="font-mono text-[13px] font-semibold text-[#0f1a2e]/55">
          {displayReservationCode(reservation)}
        </span>
      </div>

      <p className="mt-4 text-[20px] font-extrabold leading-tight text-[#0f1a2e]">
        {displayCompanyName(reservation.companyName)} · {parkingTypeLabel(reservation.isIndoor)}
      </p>
      {vehicle ? <p className="mt-1 text-[14px] font-medium text-[#0f1a2e]/60">{vehicle}</p> : null}

      <ol aria-label="진행 단계" className="mt-4 grid grid-cols-3 gap-2">
        {steps.map((s) => (
          <li key={s.label} className="flex flex-col gap-1.5">
            <span className={cn('h-1 rounded-full', s.done ? 'bg-[#0f1a2e]' : 'bg-[#d0d7e2]')} />
            <span className="text-[12px] font-medium text-[#0f1a2e]/55">{s.label}</span>
            <span className="text-[13px] font-bold tabular-nums text-[#0f1a2e]">{s.value}</span>
          </li>
        ))}
      </ol>

      {tracking && parked ? (
        <div className="mt-5">
          <div className="flex items-center justify-between">
            <p className="text-[15px] font-bold text-[#0f1a2e]">맡긴 뒤 기록</p>
            <button
              type="button"
              onClick={onOpenDetail}
              className="py-1 text-[13px] font-medium text-[#0f1a2e]/70"
            >
              전체 보기
            </button>
          </div>
          {photos.length > 0 ? (
            <div className="mt-2 grid grid-cols-3 gap-2">
              {photos.slice(0, 3).map((url, i) => {
                const more = i === 2 && photos.length > 3 ? photos.length - 3 : 0;
                return (
                  <a
                    key={`${url}_${i}`}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="relative block aspect-square overflow-hidden rounded-[14px] bg-[#e6ebf2]"
                    aria-label={more ? `입고 사진 ${more}장 더 보기` : `입고 사진 ${i + 1}`}
                  >
                    <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
                    {more ? (
                      <span className="absolute inset-0 flex items-center justify-center bg-[#0f1a2e]/55 text-[15px] font-bold text-white">
                        +{more}
                      </span>
                    ) : null}
                  </a>
                );
              })}
            </div>
          ) : (
            <p className="mt-2 rounded-[14px] bg-[#f3f5f8] px-4 py-3 text-[13px] font-medium text-[#0f1a2e]/60">
              업체가 입고 사진을 올리면 여기에 보여요.
            </p>
          )}
          {parkingLine ? (
            <div className="mt-2 rounded-[14px] bg-[#f3f5f8] px-4 py-3">
              <p className="text-[12px] font-medium text-[#0f1a2e]/55">주차 위치</p>
              <p className="mt-0.5 text-[15px] font-bold text-[#0f1a2e]">{parkingLine}</p>
            </div>
          ) : null}
        </div>
      ) : null}

      {flight ? (
        <div className="mt-4 flex items-start gap-3 rounded-[18px] bg-[#0f1a2e] p-4 text-white">
          <Plane size={20} strokeWidth={1.8} className="mt-0.5 shrink-0 text-[#c9a244]" aria-hidden="true" />
          <div>
            <p className="text-[15px] font-bold">
              {flight} · {koreanDate(reservation.arrivalDate)} {(reservation.arrivalTime || '').slice(0, 5)} 도착 예정
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-white/75">
              착륙하면 업체로 전화해 차 받을 시간을 맞춰 주세요.
            </p>
          </div>
        </div>
      ) : null}

      <div className={cn('mt-4 grid gap-2', telHref ? 'grid-cols-2' : 'grid-cols-1')}>
        <button
          type="button"
          onClick={onOpenDetail}
          className="h-12 rounded-[14px] border border-[#d0d7e2] text-[15px] font-bold text-[#0f1a2e]"
        >
          예약 상세
        </button>
        {telHref ? (
          <a
            href={telHref}
            className="flex h-12 items-center justify-center gap-1.5 rounded-[14px] bg-[#f3f5f8] text-[15px] font-bold text-[#0f1a2e]"
          >
            <Phone size={16} strokeWidth={1.9} aria-hidden="true" />
            업체 전화
          </a>
        ) : null}
      </div>
    </section>
  );
}
