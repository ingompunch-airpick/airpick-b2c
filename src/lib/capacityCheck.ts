import { doc, getDoc } from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';
import { db } from '../firebase';
import type { BookingSearch, Company } from '../types';
import { datesInRange } from '../utils/bookingPolicy';
import { isHourlyCapActive, normalizeMaxCarsPerHour, parseDepartureHour } from '../utils/hourlyCapacity';
import {
  countReservationsInDepartureHour,
  expandCompanyIds,
  fetchDayIntakeTotal,
} from './hourlyCapacityFirestore';

/**
 * 업체 대수 한도(시간당·하루·동시 주차)를 공개 집계 문서로 미리 본다.
 * 서버(onReservationWrite)는 넘치면 접수한 예약을 지운다 — 손님이 「완료」를 본 뒤 사라지지 않게 먼저 거른다.
 * 집계 문서: capacity/{업체}__{날짜}(입고 시간대별·합계), parkingOccupancy/{업체}(날짜별 실내·야외 대수).
 */

type CapTrip = Pick<BookingSearch, 'departureDate' | 'departureTime' | 'arrivalDate' | 'isIndoor'>;

function md(ymd: string): string {
  return `${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8, 10))}`;
}

function hasAnyCap(company: Company): boolean {
  return (
    isHourlyCapActive(company) ||
    (company.dailyIntakeCapEnabled === true && (company.maxCarsPerDay ?? 0) > 0) ||
    (company.parkingCapEnabled === true &&
      ((company.maxParkedCars ?? 0) > 0 ||
        (company.maxParkedCarsIndoor ?? 0) > 0 ||
        (company.maxParkedCarsOutdoor ?? 0) > 0))
  );
}

async function parkingUsedByDay(companyId: string): Promise<Record<string, { indoor: number; outdoor: number }>> {
  const ids = expandCompanyIds(companyId);
  const snaps = await Promise.all(ids.map((id) => getDoc(doc(db, 'parkingOccupancy', id))));
  const days: Record<string, { indoor: number; outdoor: number }> = {};
  for (const snap of snaps) {
    if (!snap.exists()) continue;
    const raw = ((snap.data() as { days?: unknown }).days || {}) as Record<string, { indoor?: unknown; outdoor?: unknown }>;
    for (const [day, cell] of Object.entries(raw)) {
      const prev = days[day] || { indoor: 0, outdoor: 0 };
      days[day] = {
        indoor: prev.indoor + (Number(cell?.indoor) || 0),
        outdoor: prev.outdoor + (Number(cell?.outdoor) || 0),
      };
    }
  }
  return days;
}

/** 넘치면 카드 한 줄(예: 「12/18 06시 입고 마감」), 괜찮으면 null. 읽기 실패는 통과(서버가 마지막에 다시 본다). */
export async function capacityBlockNote(company: Company, trip: CapTrip): Promise<string | null> {
  if (!hasAnyCap(company)) return null;
  try {
    if (isHourlyCapActive(company)) {
      const hour = parseDepartureHour(trip.departureTime);
      if (hour !== null) {
        const { count } = await countReservationsInDepartureHour(company.id, trip.departureDate, trip.departureTime);
        if (count >= normalizeMaxCarsPerHour(company.maxCarsPerHour)) {
          return `${md(trip.departureDate)} ${String(hour).padStart(2, '0')}시 입고 마감`;
        }
      }
    }

    if (company.dailyIntakeCapEnabled === true && (company.maxCarsPerDay ?? 0) > 0) {
      const total = await fetchDayIntakeTotal(company.id, trip.departureDate);
      if (total >= (company.maxCarsPerDay ?? 0)) return `${md(trip.departureDate)} 입고 마감`;
    }

    if (company.parkingCapEnabled === true) {
      const split = (company.maxParkedCarsIndoor ?? 0) > 0 || (company.maxParkedCarsOutdoor ?? 0) > 0;
      const indoor = trip.isIndoor !== false;
      const cap = split
        ? (indoor ? company.maxParkedCarsIndoor : company.maxParkedCarsOutdoor) ?? 0
        : company.maxParkedCars ?? 0;
      if (cap > 0) {
        const days = await parkingUsedByDay(company.id);
        for (const day of datesInRange(trip.departureDate, trip.arrivalDate || trip.departureDate)) {
          const cell = days[day];
          if (!cell) continue;
          const used = split ? (indoor ? cell.indoor : cell.outdoor) : cell.indoor + cell.outdoor;
          if (used >= cap) return `${md(day)} 주차 마감`;
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

/** 목록용 — 대수 한도가 켜진 업체만 읽는다. { 업체 id: 한 줄 } */
export function useCapacityBlocks(companies: Company[], trip: CapTrip): Record<string, string> {
  const [blocks, setBlocks] = useState<Record<string, string>>({});
  const capped = useMemo(() => companies.filter(hasAnyCap), [companies]);
  const key = `${capped.map((c) => c.id).join(',')}|${trip.departureDate}|${trip.departureTime}|${trip.arrivalDate}|${trip.isIndoor}`;
  useEffect(() => {
    if (!capped.length || !trip.departureDate) {
      setBlocks({});
      return;
    }
    let cancelled = false;
    void Promise.all(
      capped.map(async (company) => [company.id, await capacityBlockNote(company, trip)] as const)
    ).then((rows) => {
      if (cancelled) return;
      const next: Record<string, string> = {};
      for (const [id, note] of rows) if (note) next[id] = note;
      setBlocks(next);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return blocks;
}

/** 목록에 대수 마감을 반영 — 마감은 맨 아래로 (그 안 순서는 그대로) */
export function applyCapacityBlocks<T extends { company: Company; soldOut?: boolean; soldOutNote?: string }>(
  items: T[],
  blocks: Record<string, string>
): T[] {
  if (!Object.keys(blocks).length) return items;
  const marked = items.map((item) =>
    !item.soldOut && blocks[item.company.id]
      ? { ...item, soldOut: true, soldOutNote: blocks[item.company.id] }
      : item
  );
  return [...marked.filter((i) => !i.soldOut), ...marked.filter((i) => i.soldOut)];
}
