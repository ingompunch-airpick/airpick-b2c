import type { Company, ParkingProduct, ParkingProductType, Terminal } from '../types';
import { companySupportsIndoor, companySupportsOutdoor } from './parkingType';

const TYPES = new Set<ParkingProductType>(['valet', 'walk', 'shuttle', 'official']);
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const PRODUCT_LIMIT = 12;

/** Firestore 값 → 상품. 모르는 값·깨진 값은 버린다 (손님 화면에 안 나감) */
export function parseParkingProduct(raw: unknown): ParkingProduct | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = String(r.id || '').trim();
  const type = String(r.type || '') as ParkingProductType;
  const lot = r.lot === 'indoor' || r.lot === 'outdoor' ? r.lot : null;
  const terminal = r.terminal === 'T1' || r.terminal === 'T2' || r.terminal === 'both' ? r.terminal : null;
  if (!id || !TYPES.has(type) || !lot || !terminal) return null;

  // curb(신규) 또는 레거시 meet → 출국장 대면
  const curbOrMeet =
    typeof r.curb === 'boolean' ? r.curb === true : r.meet === true;
  const product: ParkingProduct = {
    id,
    type,
    lot,
    terminal,
    meet: curbOrMeet,
    drop: r.drop === true,
  };
  if (r.hidden === true) product.hidden = true;
  const note = typeof r.transferNote === 'string' ? r.transferNote.trim() : '';
  if (note) product.transferNote = note.slice(0, 120);
  const minutes = Number(r.transferMinutes);
  if (Number.isInteger(minutes) && minutes > 0 && minutes <= 180) product.transferMinutes = minutes;
  if (r.keyHandover === 'leave' || r.keyHandover === 'keep') product.keyHandover = r.keyHandover;
  if (r.evCharging === 'yes' || r.evCharging === 'no') product.evCharging = r.evCharging;
  const hours = parseHours(r.hours);
  if (hours) product.hours = hours;
  const meetHours = parseHours(r.meetHours);
  if (meetHours && product.meet) product.meetHours = meetHours;
  return product;
}

function parseHours(raw: unknown): ParkingProduct['hours'] | undefined {
  const h = raw as Record<string, unknown> | undefined;
  if (h?.allDay === true) return { allDay: true };
  if (h && HHMM.test(String(h.open)) && HHMM.test(String(h.close))) {
    return { open: String(h.open), close: String(h.close) };
  }
  return undefined;
}

export function parseParkingProducts(raw: unknown): ParkingProduct[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .map(parseParkingProduct)
    .filter((p): p is ParkingProduct => p !== null)
    .slice(0, PRODUCT_LIMIT);
}

/** 상품 필드가 없는 업체 — 대면 요금이 있으면 대면만, 없으면 비대면만 받는 valet 상품 */
function legacyProducts(company: Company): ParkingProduct[] {
  const terminal: ParkingProduct['terminal'] =
    company.terminals.length === 1 && (company.terminals[0] === 'T1' || company.terminals[0] === 'T2')
      ? company.terminals[0]
      : 'both';
  const meet = typeof company.valetFeeT1 === 'number' || typeof company.valetFeeT2 === 'number';
  const lots: ParkingProduct['lot'][] = [];
  if (companySupportsIndoor(company)) lots.push('indoor');
  if (companySupportsOutdoor(company)) lots.push('outdoor');
  return lots.map((lot) => ({ id: `pp_valet_${lot}`, type: 'valet', lot, terminal, meet, drop: !meet }));
}

export function visibleParkingProducts(company: Company): ParkingProduct[] {
  const products = company.parkingProducts ?? legacyProducts(company);
  return products.filter((p) => !p.hidden);
}

function coversTerminal(product: ParkingProduct, terminal: Terminal): boolean {
  return product.terminal === 'both' || product.terminal === terminal;
}

/**
 * 검색 조건(실내/야외·터미널, 지정 시 대면/비대면)에 맞는 상품.
 * 대면은 업체에 그 터미널 대면 요금 필드가 있어야 한다 (0원 포함).
 */
export function findParkingProduct(
  company: Company,
  search: { isIndoor: boolean; terminal: Terminal },
  faceToFace?: boolean
): ParkingProduct | null {
  const lot = search.isIndoor ? 'indoor' : 'outdoor';
  const meetFee = search.terminal === 'T2' ? company.valetFeeT2 : company.valetFeeT1;
  return (
    visibleParkingProducts(company).find((p) => {
      if (p.lot !== lot || !coversTerminal(p, search.terminal)) return false;
      if (faceToFace === true) return p.meet && typeof meetFee === 'number';
      if (faceToFace === false) return p.drop;
      return p.meet || p.drop;
    }) ?? null
  );
}

/**
 * 인계 방식은 손님이 따로 고르지 않고 업체가 등록한 상품대로 정한다.
 * 그 터미널·주차장(실내/야외)에 출국장 상품이 있으면 출국장, 없으면 단기주차장.
 * 홈 목록·업체 상세·비교·다시 예약·예약창 안에서 조건을 바꿀 때 모두 이 규칙 하나만 쓴다.
 */
export function handoffSearchForCompany(
  company: Company,
  search: { isIndoor: boolean; terminal: Terminal }
): { faceToFace: boolean; pickupPointId: 'depart' | 'short' } {
  const face = findParkingProduct(company, search, true) != null;
  return { faceToFace: face, pickupPointId: face ? 'depart' : 'short' };
}

/** 손님 화면 한국어. 영어는 뱃지(`valetHandoffBadge`)만 */
export function valetHandoffTitle(meet: boolean): string {
  return meet ? '출국장에서 인계' : '단기주차장 입고';
}

export function valetHandoffBadge(meet: boolean): 'Curbside' | 'Drop-off' {
  return meet ? 'Curbside' : 'Drop-off';
}

/**
 * 키 보관 한 줄 — 업체가 상품에 적은 방식이 먼저.
 * 적지 않은 발렛 상품은 인계 장소에 맞춘 기본 문구, 발렛이 아닌 상품에 값이 없으면 문구 없음(null).
 * 홈 카드·업체 상세·예약 확인이 같은 문구를 쓴다.
 */
export function keyHandoverLine(product: ParkingProduct | null, meetHandoff: boolean): string | null {
  if (product?.keyHandover === 'leave') return '키를 맡깁니다';
  if (product?.keyHandover === 'keep') return '키를 직접 보관합니다';
  if (!product || product.type === 'valet') {
    return meetHandoff ? '키를 맡깁니다' : '단기주차장에서 키를 맡깁니다';
  }
  return null;
}

/** 비대면 입고 추가요금 — 필드 없음=0원 */
export function companyDropFee(company: Company, terminal: Terminal): number {
  const fee = terminal === 'T2' ? company.dropFeeT2 : company.dropFeeT1;
  return typeof fee === 'number' && fee > 0 ? fee : 0;
}

export interface ParkingProductFacts {
  key?: string;
  ev?: string;
  hours?: string;
  /** @deprecated 운영·인계 분리 전 한 줄. 화면은 operatingLine·handoffLine 사용 */
  meetHours?: string;
  /** 예: 운영 24시간 / 운영 09:00–18:00 */
  operatingLine?: string;
  /** 예: 대면 인계 / 비대면(직접 주차) */
  handoffLine?: string;
  transfer?: string;
}

/**
 * 업체가 입력한 항목 위주. 예외 기본값(대표 확인):
 * 전기차 미입력 = 불가, 대면 시간 미입력 = 24시간 대면 운영
 */
export function parkingProductFacts(product: ParkingProduct | null): ParkingProductFacts {
  if (!product) return {};
  const facts: ParkingProductFacts = {};
  if (product.keyHandover === 'leave') facts.key = '키를 맡깁니다';
  if (product.keyHandover === 'keep') facts.key = '키를 직접 보관합니다';
  facts.ev = product.evCharging === 'yes' ? '전기차 충전 가능' : '전기차 충전 불가';
  if (product.hours) {
    facts.hours = 'allDay' in product.hours ? '연중무휴' : `${product.hours.open}–${product.hours.close} 영업`;
    facts.operatingLine =
      'allDay' in product.hours ? '운영 24시간' : `운영 ${product.hours.open}–${product.hours.close}`;
  }
  if (product.meet) {
    const meetHours = product.meetHours ?? { allDay: true };
    facts.handoffLine = '대면 인계';
    if ('allDay' in meetHours) {
      if (!facts.operatingLine) facts.operatingLine = '운영 24시간';
      facts.meetHours = '24시간 대면 운영';
    } else {
      const range = `${meetHours.open}–${meetHours.close}`;
      if (!facts.operatingLine) facts.operatingLine = `운영 ${range}`;
      facts.meetHours = product.drop ? `${range} 대면 · 그 외 비대면` : `${range} 대면`;
      if (product.drop) facts.handoffLine = '대면 인계(시간 외 비대면)';
    }
  } else if (product.drop) {
    facts.handoffLine = '비대면(직접 주차)';
    facts.meetHours = '모두 비대면';
  }
  const transfer = [product.transferNote, product.transferMinutes ? `약 ${product.transferMinutes}분` : '']
    .filter(Boolean)
    .join(' · ');
  if (transfer) facts.transfer = transfer;
  return facts;
}

/** 카드 Clock 줄 — 운영·인계를 · 로 이어 붙임. 둘 다 없으면 null */
export function formatOperatingHandoffLine(facts: ParkingProductFacts): string | null {
  const parts = [facts.operatingLine, facts.handoffLine].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}
