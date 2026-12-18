/**
 * 견적 주소(/quote) 정답표 만들기 — 개발용.
 *
 * 서버(airpick2-b-to-b/functions/src/pricing/quoteList.ts)는 「어느 업체가 나오는지·어떻게 맡기는지·얼마인지」를
 * 손님 사이트 규칙으로 옮겨 계산한다. 이 스크립트는 **손님 사이트 코드로** 같은 경우들의 답을 뽑아
 * 서버 테스트(test/quoteList.test.js)가 1원·한 줄도 다르지 않은지 대조하게 한다.
 *
 * 쓰는 법 (요금·상품·목록 규칙을 바꾼 뒤 다시 돌린다):
 *   TZ=Asia/Seoul npx tsx scripts/dev-quote-parity.ts ../airpick2-b-to-b/functions/test/fixtures/quoteParity.json
 *
 * 업체 문서는 실제 업체가 아니라 규칙의 갈래를 모두 밟도록 만든 시험용 값이다.
 */
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import type { BookingSearch, Company, Terminal } from '../src/types';
import { isGayuCompany, mergePartnerPricing } from '../src/utils/pricing';
import { calculateComparePrice, companyMatchesSearch } from '../src/utils/compareSort';
import { findParkingProduct, handoffSearchForCompany, parseParkingProducts } from '../src/utils/parkingProducts';
import { displayCompanyName } from '../src/utils/display';
import { checkCompanyForSearch, normalizeBookingLeadHours } from '../src/utils/bookingPolicy';
import { readScheduleBlocks } from '../src/utils/scheduleBlock';

/**
 * 「지금」을 고정한다 — 당일 마감·N시간 전 마감이 날짜에 따라 바뀌지 않게.
 * 2027-01-02 02:00 (한국 시간). 손님 화면의 todayYmd()는 기기 시간대를 쓰므로 TZ=Asia/Seoul 로 돌린다.
 */
const FIXED_NOW_MS = Date.UTC(2027, 0, 1, 17, 0);
{
  const RealDate = Date;
  class FixedDate extends RealDate {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(FIXED_NOW_MS);
      else super(...(args as [string]));
    }
    static now(): number {
      return FIXED_NOW_MS;
    }
  }
  globalThis.Date = FixedDate as unknown as DateConstructor;
}

type Doc = Record<string, unknown>;

const valet = (lot: 'indoor' | 'outdoor', over: Doc = {}): Doc => ({
  id: `pp_${lot}_${Object.keys(over).join('') || 'a'}`,
  type: 'valet',
  lot,
  terminal: 'both',
  curb: false,
  drop: true,
  ...over,
});

/** 규칙의 갈래를 밟는 시험용 업체 문서 */
const DOCS: Record<string, Doc> = {
  // 와와 — 요금 칸 일부가 비어 기본값을 쓰는 경우 + 출국장 인계(추가요금 0원·2터미널 1만 원)
  wawa: {
    name: '와와 발렛',
    // 공통 마감일 + 에어픽 사이트만 막은 실내 날 (따로 막은 값 없음 → 공통 마감일이 양쪽 기본)
    blockedDates: ['2027-01-02'], airpickBlockedDatesIndoor: ['2027-01-11'],
    indoorBasePrice: 50000, indoorBaseDays: 3, indoorExtraPrice: 10000,
    valetFeeT1: 0, valetFeeT2: 10000,
    parkingProducts: [valet('indoor', { curb: true, drop: false }), valet('outdoor', { curb: true, drop: false })],
  },
  // 주차벅스 — 단기주차장 입고 추가요금, 2터미널·야간 추가요금
  bucks: {
    name: '주차벅스 주차대행',
    // 야외만 막은 날 + 2터미널 출고 시간 마감
    blockedDatesOutdoor: ['2027-01-11'],
    scheduleBlocks: [{ leg: 'exit', terminal: 'T2', date: '2027-01-12', startTime: '09:00', endTime: '12:00' }],
    base_price: 40000, base_days: 2, extra_day_price: 5000,
    indoorBasePrice: 50000, indoorBaseDays: 3, indoorExtraPrice: 10000,
    outdoorBasePrice: 45000, outdoorBaseDays: 3, outdoorExtraPrice: 5000,
    t2Surcharge: 10000, surchargePrice: 10000, surchargeStartTime: '22:00', surchargeEndTime: '05:00',
    dropFeeT1: 5000, dropFeeT2: 0,
    parkingProducts: [valet('indoor'), valet('outdoor')],
  },
  // 아시아 — 야외 상품을 숨김
  asia: {
    name: '아시아 주차대행',
    sameDayBookingBlocked: true,
    indoorBasePrice: 50000, indoorBaseDays: 3, indoorExtraPrice: 10000,
    outdoorBasePrice: 15000, outdoorBaseDays: 1, outdoorExtraPrice: 5000,
    parkingProducts: [valet('indoor'), valet('outdoor', { hidden: true })],
  },
  // 가유 — 고정 요금표
  gayu: {
    name: '가유 주차대행',
    bookingLeadHours: 6,
    base_price: 40000, base_days: 3, extra_day_price: 5000,
    outdoorBasePrice: 40000, outdoorBaseDays: 3, outdoorExtraPrice: 5000,
    parkingProducts: [valet('outdoor')],
  },
  // 상품 칸이 없는 옛 문서 — 야외만
  hi: {
    name: '🚗 안녕 주차대행',
    scheduleBlocks: [{ leg: 'intake', terminal: 'all', date: '2027-01-11', startTime: '04:00', endTime: '05:00' }],
    supports_indoor: false, is_indoor: false,
    outdoorBasePrice: 40000, outdoorBaseDays: 3, outdoorExtraPrice: 5000,
    t2Surcharge: 10000, surchargePrice: 10000, surchargeStartTime: '19:00', surchargeEndTime: '05:00',
  },
  // 상품 칸이 없고 1터미널 대면 요금만 있는 옛 문서
  legacyface: {
    name: '옛문서 대면',
    blockedDates: ['2027-01-11', 12345],
    base_price: 30000, base_days: 2, extra_day_price: 7000,
    valetFeeT1: 15000,
  },
  // 1터미널만 받는 업체
  t1only: {
    name: '일터미널만',
    scheduleBlocks: [{ leg: 'intake', terminal: 'T1', date: '2027-01-02' }],
    terminals: ['T1'],
    indoorBasePrice: 45000, indoorBaseDays: 2, indoorExtraPrice: 9000,
    supports_outdoor: false,
    parkingProducts: [valet('indoor', { terminal: 'T1' })],
  },
  // 터미널마다 맡기는 방식이 다르고, 한 상품이 대면·비대면 둘 다 받는 경우 + 성수기 요금
  mixed: {
    name: '섞인 업체',
    blockedDatesIndoor: [], blockedDatesOutdoor: [], airpickBlockedDatesOutdoor: ['2027-01-02'],
    indoorBasePrice: 60000, indoorBaseDays: 3, indoorExtraPrice: 12000,
    outdoorBasePrice: 42000, outdoorBaseDays: 3, outdoorExtraPrice: 6000,
    valetFeeT1: 20000, dropFeeT1: 2000, dropFeeT2: 3000,
    peakStartTime: '12-20', peakEndTime: '01-05', peakSurcharge: 10000,
    parkingProducts: [
      valet('indoor', { terminal: 'T1', curb: true, drop: false }),
      valet('indoor', { terminal: 'T2' }),
      valet('outdoor', { curb: true, drop: true }),
    ],
  },
  // 대면 상품인데 대면 요금 칸이 없는 경우 (추가요금 없이 기본 요금만)
  meetnofee: {
    name: '대면요금 없음',
    outdoorBasePrice: 38000, outdoorBaseDays: 2, outdoorExtraPrice: 4000,
    supports_indoor: false,
    parkingProducts: [valet('outdoor', { curb: true, drop: false })],
  },
  // ── 목록에서 빠져야 하는 업체 ──
  season: { name: '시즌주차대행', listingApproved: false, outdoorBasePrice: 40000, outdoorBaseDays: 3, outdoorExtraPrice: 5000 },
  demo: { name: '데모 주차대행', indoorBasePrice: 1000, indoorBaseDays: 3, indoorExtraPrice: 100 },
  airpick: { name: '에어픽 본사', indoorBasePrice: 1000, indoorBaseDays: 3, indoorExtraPrice: 100 },
  stopped: { name: '정지 업체', status: 'suspended', indoorBasePrice: 50000, indoorBaseDays: 3, indoorExtraPrice: 10000 },
  closed: { name: '예약 중단', isOpen: false, indoorBasePrice: 50000, indoorBaseDays: 3, indoorExtraPrice: 10000 },
  apclosed: { name: '에어픽만 닫음', airpickClosed: true, indoorBasePrice: 50000, indoorBaseDays: 3, indoorExtraPrice: 10000 },
  notpartner: { name: '입점 아님', isAirpickPartner: false, indoorBasePrice: 50000, indoorBaseDays: 3, indoorExtraPrice: 10000 },
  nofee: { name: '요금 미설정' },
  noproducts: { name: '상품 없음', indoorBasePrice: 50000, indoorBaseDays: 3, indoorExtraPrice: 10000, parkingProducts: [] },
};

/** 손님 목록에 나오지 않는 내부·시험용 업체 — src/App.tsx 와 같다 */
const NOT_LISTED = new Set(['airpick', 'air25', 'demo']);

function hasPricingConfigured(data: Doc, id: string, name: string): boolean {
  if (isGayuCompany(id, name) || data.pricingProfile) return true;
  return ['outdoorBasePrice', 'indoorBasePrice', 'base_price', 'outdoorExtraPrice', 'indoorExtraPrice', 'extra_day_price'].some(
    (k) => Number(data[k]) > 0
  );
}

function ymdList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.map((v) => String(v || '').trim().slice(0, 10)).filter((v) => /^\d{4}-\d{2}-\d{2}$/.test(v));
}

/** src/lib/companies.ts withAirpickClosures 와 같은 계산 (그 파일은 firebase 를 불러서 여기서 못 쓴다) */
function withAirpickClosures(data: Doc): { blockedDatesIndoor?: string[]; blockedDatesOutdoor?: string[] } {
  const indoor = ymdList(data.blockedDatesIndoor);
  const outdoor = ymdList(data.blockedDatesOutdoor);
  const apIndoor = ymdList(data.airpickBlockedDatesIndoor) ?? [];
  const apOutdoor = ymdList(data.airpickBlockedDatesOutdoor) ?? [];
  if (!apIndoor.length && !apOutdoor.length) return { blockedDatesIndoor: indoor, blockedDatesOutdoor: outdoor };
  const both = ymdList(data.blockedDates) ?? [];
  const split = Array.isArray(data.blockedDatesIndoor) || Array.isArray(data.blockedDatesOutdoor);
  const baseIndoor = split ? indoor ?? [] : both;
  const baseOutdoor = split ? outdoor ?? [] : both;
  return {
    blockedDatesIndoor: [...new Set([...baseIndoor, ...apIndoor])],
    blockedDatesOutdoor: [...new Set([...baseOutdoor, ...apOutdoor])],
  };
}

/** Firestore 문서 → Company. src/lib/companies.ts normalizeCompany 에서 목록·요금에 쓰는 칸을 그대로 옮김 */
function toCompany(id: string, data: Doc): Company | null {
  const name = String(data.name || '').trim();
  if (!name) return null;
  if (data.status === 'suspended') return null;
  if (NOT_LISTED.has(id)) return null;
  if (data.isAirpickPartner === false || data.listingApproved === false) return null;
  // 예약 중단(업체가 닫음·에어픽 예약만 닫음)은 견적에 싣지 않는다
  if (data.isOpen === false || data.airpickClosed === true) return null;
  if (!hasPricingConfigured(data, id, name)) return null;
  return mergePartnerPricing({
    id,
    name,
    is_indoor: data.is_indoor !== false,
    supports_indoor: data.supports_indoor !== false,
    supports_outdoor: data.supports_outdoor !== false,
    base_price: Number(data.base_price) || 15000,
    extra_day_price: Number(data.extra_day_price) || 5000,
    base_days: Number(data.base_days) || 1,
    terminals: Array.isArray(data.terminals) ? (data.terminals as string[]) : ['T1', 'T2'],
    outdoorBasePrice: Number(data.outdoorBasePrice) || undefined,
    outdoorBaseDays: Number(data.outdoorBaseDays) || undefined,
    outdoorExtraPrice: Number(data.outdoorExtraPrice) || undefined,
    indoorBasePrice: Number(data.indoorBasePrice) || undefined,
    indoorBaseDays: Number(data.indoorBaseDays) || undefined,
    indoorExtraPrice: Number(data.indoorExtraPrice) || undefined,
    surchargeStartTime: data.surchargeStartTime ? String(data.surchargeStartTime) : undefined,
    surchargeEndTime: data.surchargeEndTime ? String(data.surchargeEndTime) : undefined,
    surchargePrice: Number(data.surchargePrice) || undefined,
    t2Surcharge: Number(data.t2Surcharge) || undefined,
    valetFeeT1: typeof data.valetFeeT1 === 'number' ? data.valetFeeT1 : undefined,
    valetFeeT2: typeof data.valetFeeT2 === 'number' ? data.valetFeeT2 : undefined,
    dropFeeT1: typeof data.dropFeeT1 === 'number' ? data.dropFeeT1 : undefined,
    dropFeeT2: typeof data.dropFeeT2 === 'number' ? data.dropFeeT2 : undefined,
    parkingProducts: parseParkingProducts(data.parkingProducts),
    peakStartTime: data.peakStartTime ? String(data.peakStartTime) : undefined,
    peakEndTime: data.peakEndTime ? String(data.peakEndTime) : undefined,
    peakSurcharge: Number(data.peakSurcharge) || undefined,
    status: data.status ? String(data.status) : 'active',
    isAirpickPartner: true,
    listingApproved: true,
    isOpen: true,
    blockedDates: Array.isArray(data.blockedDates) ? (data.blockedDates as string[]) : [],
    ...withAirpickClosures(data),
    scheduleBlocks: readScheduleBlocks(data.scheduleBlocks),
    sameDayBookingBlocked: data.sameDayBookingBlocked === true,
    bookingLeadHours: normalizeBookingLeadHours(data.bookingLeadHours),
    pricingProfile: data.pricingProfile ? String(data.pricingProfile) : undefined,
    indoorPricingProfile: data.indoorPricingProfile ? String(data.indoorPricingProfile) : undefined,
    outdoorPricingProfile: data.outdoorPricingProfile ? String(data.outdoorPricingProfile) : undefined,
  } as Company);
}

function addDays(ymd: string, n: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** 맡기는 날 — 평소 날짜와 성수기 구간(12-20~01-05) 안의 날짜 */
const IN_DATES = ['2027-01-11', '2027-01-02'];
/** 맡기는 날~찾는 날 포함 일수 */
const STAY_DAYS = [1, 2, 3, 4, 5, 8, 15, 30];
/** [맡기는 시각, 찾는 시각] — 낮, 밤·새벽, 야간 구간 경계 */
const TIMES: Array<[string, string]> = [
  ['10:00', '10:00'],
  ['23:30', '04:00'],
  ['04:55', '21:59'],
  ['19:00', '05:00'],
  ['18:59', '22:00'],
];

type Row = {
  id: string;
  name: string;
  terminal: Terminal;
  lot: 'indoor' | 'outdoor';
  handoff: 'face' | 'drop' | 'none';
  total: number;
  open: boolean;
};

function rowsFor(companies: Company[], inDate: string, outDate: string, inTime: string, outTime: string): Row[] {
  const rows: Row[] = [];
  for (const company of companies) {
    for (const terminal of ['T1', 'T2'] as const) {
      for (const lot of ['indoor', 'outdoor'] as const) {
        const base = { isIndoor: lot === 'indoor', terminal };
        const search: BookingSearch = {
          departureDate: inDate,
          arrivalDate: outDate,
          departureTime: inTime,
          arrivalTime: outTime,
          terminal,
          arrivalTerminal: terminal,
          isIndoor: base.isIndoor,
          isCardPayment: false,
          // 맡기는 방식은 업체 상품대로 — 홈 목록·예약창과 같은 규칙
          ...handoffSearchForCompany(company, base),
        };
        if (!companyMatchesSearch(company, search)) continue;
        const handoff = search.faceToFace ? 'face' : findParkingProduct(company, base, false) ? 'drop' : 'none';
        rows.push({
          id: company.id,
          name: displayCompanyName(company.name),
          terminal,
          lot,
          handoff,
          total: calculateComparePrice(company, search, 0),
          // 손님 목록의 「만차」 중 업체 마감 규칙 부분 (대수 한도는 집계 문서가 필요해 서버 테스트에서 따로 본다)
          open: checkCompanyForSearch(company, search).allowed,
        });
      }
    }
  }
  return rows;
}

async function main() {
  const outPath = process.argv[2];
  if (!outPath) throw new Error('쓸 파일 경로를 넣어 주세요.');
  const companies = Object.entries(DOCS)
    .map(([id, data]) => toCompany(id, data))
    .filter((c): c is Company => c !== null);

  const cases: Array<{ in: string; out: string; rows: string[] }> = [];
  for (const inDate of IN_DATES) {
    for (const days of STAY_DAYS) {
      for (const [inTime, outTime] of TIMES) {
        const outDate = addDays(inDate, days - 1);
        // 같은 날 찾는데 찾는 시각이 맡기는 시각보다 앞이면 견적 주소가 받지 않는 경우라 뺀다
        if (`${outDate}T${outTime}` <= `${inDate}T${inTime}`) continue;
        cases.push({
          in: `${inDate}T${inTime}`,
          out: `${outDate}T${outTime}`,
          rows: rowsFor(companies, inDate, outDate, inTime, outTime).map(
            (r) => `${r.id}|${r.name}|${r.terminal}|${r.lot}|${r.handoff}|${r.total}|${r.open ? 'open' : 'soldout'}`
          ),
        });
      }
    }
  }

  const out = {
    note: '손님 사이트 코드로 뽑은 견적 정답표. 고치지 말고 airpick-b2c scripts/dev-quote-parity.ts 로 다시 만든다.',
    rowFormat: '업체ID|표시 이름|터미널|실내·야외|맡기는 방식|총액|open 또는 soldout',
    nowMs: FIXED_NOW_MS,
    now: '2027-01-02T02:00 (한국 시간)',
    listed: companies.map((c) => c.id),
    docs: DOCS,
    cases,
  };
  await mkdir(path.dirname(path.resolve(outPath)), { recursive: true });
  await writeFile(outPath, JSON.stringify(out) + '\n', 'utf8');
  const rowCount = cases.reduce((n, c) => n + c.rows.length, 0);
  console.log(`[quote-parity] ${cases.length}가지 일정 · ${rowCount}줄 · 업체 ${companies.length}곳 → ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
