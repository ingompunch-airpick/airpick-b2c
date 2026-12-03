/**
 * 업체 서비스 기준표 (companies/{id}.serviceStandard) — 입점 계약 링크에서 업체가 직접 쓴 내용.
 * 손님 사이트 업체 상세에 「업체 제공 정보」로 보여 준다. 정해 둔 문항만 보여 주고, 나머지는 버린다.
 */

export type ServiceStandardRow = {
  key: string;
  label: string;
  /** 고르는 문항이면 손님이 알아듣는 말로 바꾼 선택지 */
  choices: string[];
  /** 업체가 적은 글 (고른 값 뒤 메모 포함) */
  text: string;
};

export type ServiceStandardView = {
  how: ServiceStandardRow[];
  car: ServiceStandardRow[];
  caution: ServiceStandardRow | null;
  intro: ServiceStandardRow[];
  /** YYYY-MM-DD */
  updatedOn: string;
};

const MAX_TEXT = 500;

const HOW: [string, string][] = [
  ['handoff', '맡기는 방식'],
  ['meetT1', '만나는 곳 · 1터미널'],
  ['meetT2', '만나는 곳 · 2터미널'],
  ['contactBefore', '공항 가기 전 연락'],
  ['returnWay', '찾는 방식'],
  ['returnPlace', '반환 장소·키'],
  ['returnContact', '귀국 후 연락'],
  ['dropFee', '비대면 반환 시 주차요금'],
];

const CAR: [string, string][] = [
  ['bigCars', '수입·대형·승합차'],
  ['noCars', '못 받는 차'],
  ['hipass', '하이패스'],
  ['extras', '추가 서비스'],
  ['security', '주차장 보안'],
  ['damage', '파손됐을 때'],
];

const INTRO: [string, string][] = [
  ['fit', '이런 손님께 잘 맞아요'],
  ['diff', '다른 업체와 다른 점'],
  ['care', '맡긴 동안 해 주는 관리'],
  ['praise', '손님들이 자주 칭찬하는 점'],
];

const CHOICE_TEXT: Record<string, Record<string, string>> = {
  handoff: {
    커브사이드: '출국장 앞에서 기사에게 인계',
    드랍오프: '단기주차장에 직접 주차(비대면)',
    밋앤그릿: '정한 장소에서 만나 인계',
  },
  returnWay: {
    커브사이드: '입국장 앞에서 기사가 반환',
    드랍오프: '단기주차장에서 비대면 반환',
    밋앤그릿: '정한 장소에서 만나 반환',
  },
};

type RawItem = { k: string; v: string; c: string };

function readItems(raw: unknown): Map<string, RawItem> {
  const out = new Map<string, RawItem>();
  if (!raw || typeof raw !== 'object') return out;
  const items = (raw as { items?: unknown }).items;
  if (!Array.isArray(items)) return out;
  for (const it of items) {
    if (!it || typeof it !== 'object') continue;
    const r = it as Record<string, unknown>;
    const k = typeof r.k === 'string' ? r.k : '';
    const v = typeof r.v === 'string' ? r.v.trim().slice(0, MAX_TEXT) : '';
    const c = typeof r.c === 'string' ? r.c.trim() : '';
    if (k && v) out.set(k, { k, v, c });
  }
  return out;
}

function toRow(key: string, label: string, item: RawItem | undefined): ServiceStandardRow | null {
  if (!item) return null;
  const map = CHOICE_TEXT[key];
  if (map && item.c) {
    const picked = item.c.split('·').map((x) => x.trim()).filter(Boolean);
    const choices = picked.map((p) => map[p] || p);
    // v = "커브사이드·드랍오프 · 메모" → 메모만 남김
    const note = item.v.startsWith(item.c) ? item.v.slice(item.c.length).replace(/^\s*·\s*/, '') : item.v;
    return { key, label, choices, text: note.trim() };
  }
  return { key, label, choices: [], text: item.v };
}

function rows(spec: [string, string][], items: Map<string, RawItem>): ServiceStandardRow[] {
  return spec
    .map(([k, label]) => toRow(k, label, items.get(k)))
    .filter((r): r is ServiceStandardRow => !!r && (r.choices.length > 0 || r.text.length > 0));
}

export function parseServiceStandard(raw: unknown): ServiceStandardView | undefined {
  const items = readItems(raw);
  if (items.size === 0) return undefined;
  const how = rows(HOW, items);
  const car = rows(CAR, items);
  const intro = rows(INTRO, items);
  const caution = toRow('caution', '예약 전 꼭 확인', items.get('caution'));
  if (!how.length && !car.length && !intro.length && !caution) return undefined;
  const updatedAt = raw && typeof raw === 'object' ? (raw as { updatedAt?: unknown }).updatedAt : '';
  const updatedOn = typeof updatedAt === 'string' && /^\d{4}-\d{2}-\d{2}/.test(updatedAt) ? updatedAt.slice(0, 10) : '';
  return { how, car, caution, intro, updatedOn };
}

/** 기준표에 만나는 곳이 있으면 예전 「인계 ·」 한 줄은 겹치므로 숨긴다 */
export function serviceStandardHasMeetingPlace(view: ServiceStandardView | undefined): boolean {
  return !!view?.how.some((r) => r.key === 'meetT1' || r.key === 'meetT2');
}
