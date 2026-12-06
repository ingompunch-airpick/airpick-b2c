/**
 * 인천공항 공식 주차대행 요금 — 홈 「공항 공식보다 얼마나 저렴할까요?」 정본.
 * 가이드(scripts/generate-guides.mjs AIRPORT_OFFICIAL)·업체 홈(src/lib/officialCompare.ts)과 같은 숫자·같은 계산.
 * 바뀌면 세 곳을 asOf와 함께 같이 고친다. 숫자 창작 금지.
 * 계산: 대행료 + 하루 최대 × 날짜 수 (공항 요금은 날짜가 바뀌면 다음 날 요금이 붙는다 — 대표 결정 12-01)
 */
export const AIRPORT_OFFICIAL_VALET = {
  asOf: '2026-12-01',
  /** 공식 주차대행 서비스요금 · 일반차량 */
  valetFeeWon: 20_000,
  /** 실외 보관 = 장기주차장 소형 하루 최대 */
  outdoorDailyWon: 9_000,
  /** 실내 보관 = 단기주차장 소형 하루 최대 */
  indoorDailyWon: 24_000,
  sourceUrl: 'https://www.airport.kr/ap_ko/960/subview.do',
} as const;

/** 2일은 공식이 더 싼 칸이 있어 뺀다(대표 결정 12-01, 업체 홈·가이드와 같은 기준) */
export const OFFICIAL_COMPARE_DAYS = [3, 5, 7] as const;

export type ParkingLot = 'outdoor' | 'indoor';

export function officialValetWon(days: number, lot: ParkingLot): number {
  const d = Math.max(1, Math.round(days));
  const daily = lot === 'indoor' ? AIRPORT_OFFICIAL_VALET.indoorDailyWon : AIRPORT_OFFICIAL_VALET.outdoorDailyWon;
  return AIRPORT_OFFICIAL_VALET.valetFeeWon + daily * d;
}

type ProfileExample = { terminal: string; parking: string; days: number; total: number };
type ProfilesFile = { asOf?: string; partners?: { examples?: ProfileExample[] }[] };

/**
 * 입점 업체 1터미널 최저 요금 — 빌드 때 `npm run pricing`이 만든 data/partners/profiles.generated.json
 * (CI는 매시간 다시 빌드). 파일이 없으면(로컬 dev 등) 빈 값 → 블록을 숨긴다.
 */
const profileFiles = import.meta.glob<ProfilesFile>('../../data/partners/profiles.generated.json', {
  eager: true,
  import: 'default',
});
const profiles: ProfilesFile | undefined = Object.values(profileFiles)[0];

export const PARTNER_PRICE_AS_OF = profiles?.asOf ?? '';

export function partnerLowestWon(days: number, lot: ParkingLot): number | null {
  const label = lot === 'indoor' ? '실내' : '야외';
  const vals = (profiles?.partners ?? [])
    .flatMap((p) => p.examples ?? [])
    .filter((e) => e.terminal === 'T1' && e.parking === label && e.days === days && Number(e.total) > 0)
    .map((e) => Number(e.total));
  return vals.length ? Math.min(...vals) : null;
}
