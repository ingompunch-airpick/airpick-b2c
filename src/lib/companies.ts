import { parseServiceStandard } from '../utils/serviceStandard';
import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import type { Company } from '../types';
import { deriveParkingAddressesFromCompanyData } from '../utils/companyParking';
import { parseAllParkingDistancesFromFirestore } from '../utils/parkingDistances';
import { parseInsuranceFromFirestore } from '../utils/insurance';
import { parseParkingProducts } from '../utils/parkingProducts';
import { mergePartnerPricing } from '../utils/pricing';
import { parseVerificationDocuments } from '../utils/verificationDocuments';
import { parseVerificationView } from '../utils/verification';
import { normalizeBookingLeadHours } from '../utils/bookingPolicy';
import { readScheduleBlocks } from '../utils/scheduleBlock';

/**
 * 업체가 「에어픽 사이트 예약만 막기」를 켠 경우 — 이 사이트에서는 마감으로 본다.
 * (업체 홈페이지·전화 접수는 별개라 공통 마감 칸과 따로 저장됨. 서버 bookingPolicy.airpickSideClosed 와 같다)
 */
function withAirpickClosures(data: Record<string, unknown>): {
  isOpen: boolean;
  blockedDatesIndoor?: string[];
  blockedDatesOutdoor?: string[];
} {
  const isOpen = data.isOpen !== false && data.airpickClosed !== true;
  const indoor = ymdList(data.blockedDatesIndoor);
  const outdoor = ymdList(data.blockedDatesOutdoor);
  const apIndoor = ymdList(data.airpickBlockedDatesIndoor) ?? [];
  const apOutdoor = ymdList(data.airpickBlockedDatesOutdoor) ?? [];
  if (!apIndoor.length && !apOutdoor.length) {
    return { isOpen, blockedDatesIndoor: indoor, blockedDatesOutdoor: outdoor };
  }
  const both = ymdList(data.blockedDates) ?? [];
  const split = Array.isArray(data.blockedDatesIndoor) || Array.isArray(data.blockedDatesOutdoor);
  const baseIndoor = split ? indoor ?? [] : both;
  const baseOutdoor = split ? outdoor ?? [] : both;
  return {
    isOpen,
    blockedDatesIndoor: [...new Set([...baseIndoor, ...apIndoor])],
    blockedDatesOutdoor: [...new Set([...baseOutdoor, ...apOutdoor])],
  };
}

function ymdList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value
    .map((v) => String(v || '').trim().slice(0, 10))
    .filter((v) => /^\d{4}-\d{2}-\d{2}$/.test(v));
}

function capNumber(value: unknown): number | undefined {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return Math.min(999, Math.floor(n));
}
import {
  parseCompanyPickupLocation,
  parsePartnerHomepageUsageSteps,
} from '../utils/companyUsageGuide';

export interface CompanyBookingPolicy {
  isOpen: boolean;
  blockedDates: string[];
  sameDayBookingBlocked: boolean;
  /** 입고 N시간 전 마감 (0이면 없음) */
  bookingLeadHours: number;
  hourlyCapEnabled: boolean;
  maxCarsPerHour: number;
}

function normalizeCompany(id: string, data: Record<string, unknown>): Company | null {
  const name = String(data.name || '').trim();
  if (!name) return null;
  if (data.status === 'suspended') return null;

  const insurance = parseInsuranceFromFirestore(data, id);

  const imageUrlsRaw = Array.isArray(data.image_urls)
    ? (data.image_urls as unknown[])
        .map((u) => String(u || '').trim())
        .filter(Boolean)
    : [];
  const primaryImage = String(data.image_url || '').trim();
  const image_urls =
    imageUrlsRaw.length > 0
      ? imageUrlsRaw
      : primaryImage
        ? [primaryImage]
        : undefined;

  const company: Company = {
    id,
    name,
    is_indoor: data.is_indoor !== false,
    supports_indoor: data.supports_indoor !== false,
    supports_outdoor: data.supports_outdoor !== false,
    base_price: Number(data.base_price) || 15000,
    extra_day_price: Number(data.extra_day_price) || 5000,
    base_days: Number(data.base_days) || 1,
    /** 실후기 집계만 사용. 시드·기본 4.5 등 가짜 평점 금지 */
    rating: Number(data.rating) > 0 ? Number(data.rating) : 0,
    reviews_count: Number(data.reviews_count) > 0 ? Number(data.reviews_count) : 0,
    features: Array.isArray(data.features) ? (data.features as string[]) : [],
    image_url: primaryImage,
    image_urls,
    terminals: Array.isArray(data.terminals) ? (data.terminals as string[]) : ['T1', 'T2'],
    phone: (() => {
      const raw = data.phone ?? data.contactPhone ?? data.inquiryPhone;
      const s = raw != null ? String(raw).trim() : '';
      return s || undefined;
    })(),
    representative: data.representative ? String(data.representative) : undefined,
    businessRegistration: (() => {
      const r = data.businessRegistration;
      if (!r || typeof r !== 'object') return undefined;
      const rec = r as Record<string, unknown>;
      const pick = (k: string) => (typeof rec[k] === 'string' && String(rec[k]).trim() ? String(rec[k]).trim() : undefined);
      const out = {
        name: pick('name'),
        number: pick('number'),
        representative: pick('representative'),
        address: pick('address'),
        email: pick('email'),
        mailOrderNumber: pick('mailOrderNumber'),
      };
      return Object.values(out).some(Boolean) ? out : undefined;
    })(),
    isOpen: withAirpickClosures(data).isOpen,
    blockedDates: Array.isArray(data.blockedDates) ? (data.blockedDates as string[]) : [],
    cancelCutoffHours:
      typeof data.cancelCutoffHours === 'number' ? data.cancelCutoffHours : undefined,
    sameDayBookingBlocked: data.sameDayBookingBlocked === true,
    bookingLeadHours: normalizeBookingLeadHours(data.bookingLeadHours),
    hourlyCapEnabled: data.hourlyCapEnabled === true,
    maxCarsPerHour:
      typeof data.maxCarsPerHour === 'number'
        ? data.maxCarsPerHour
        : Number(data.maxCarsPerHour) || undefined,
    blockedDatesIndoor: withAirpickClosures(data).blockedDatesIndoor,
    blockedDatesOutdoor: withAirpickClosures(data).blockedDatesOutdoor,
    scheduleBlocks: readScheduleBlocks(data.scheduleBlocks),
    dailyIntakeCapEnabled: data.dailyIntakeCapEnabled === true,
    maxCarsPerDay: capNumber(data.maxCarsPerDay),
    parkingCapEnabled: data.parkingCapEnabled === true,
    maxParkedCars: capNumber(data.maxParkedCars),
    maxParkedCarsIndoor: capNumber(data.maxParkedCarsIndoor),
    maxParkedCarsOutdoor: capNumber(data.maxParkedCarsOutdoor),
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
    sharesParkingLocation: data.sharesParkingLocation !== false,
    sharesPhotos: data.sharesPhotos !== false,
    sharesInsurance: data.sharesInsurance !== false,
    isAirpickPartner: data.isAirpickPartner !== false,
    listingApproved: data.listingApproved !== false,
    externalBookingUrl: data.externalBookingUrl ? String(data.externalBookingUrl) : undefined,
    pickupLocation: parseCompanyPickupLocation(data),
    serviceStandard: parseServiceStandard(data.serviceStandard),
    usageSteps: (() => {
      const steps = parsePartnerHomepageUsageSteps(data);
      return steps.length > 0 ? steps : undefined;
    })(),
    pricingProfile: data.pricingProfile ? String(data.pricingProfile) : undefined,
    indoorPricingProfile: data.indoorPricingProfile
      ? String(data.indoorPricingProfile)
      : undefined,
    outdoorPricingProfile: data.outdoorPricingProfile
      ? String(data.outdoorPricingProfile)
      : undefined,
    insurance,
    verificationDocuments: parseVerificationDocuments(data, id),
    verificationView: parseVerificationView(data),
    hasInsurance: insurance?.enrolled,
    insuranceProvider: insurance?.provider,
    insuranceLimit: insurance?.coverageLimitWon,
    ...parseAllParkingDistancesFromFirestore(data),
    ...deriveParkingAddressesFromCompanyData(data),
  };

  return mergePartnerPricing(company);
}

export async function fetchCompanyBookingPolicy(
  companyId: string
): Promise<CompanyBookingPolicy | null> {
  const snap = await getDoc(doc(db, 'companies', companyId));
  if (!snap.exists()) return null;
  const data = snap.data() as Record<string, unknown>;
  return {
    isOpen: withAirpickClosures(data).isOpen,
    blockedDates: Array.isArray(data.blockedDates) ? (data.blockedDates as string[]) : [],
    sameDayBookingBlocked: data.sameDayBookingBlocked === true,
    bookingLeadHours: normalizeBookingLeadHours(data.bookingLeadHours),
    hourlyCapEnabled: data.hourlyCapEnabled === true,
    maxCarsPerHour:
      typeof data.maxCarsPerHour === 'number'
        ? Math.max(0, Math.min(999, Math.floor(data.maxCarsPerHour)))
        : Math.max(0, Math.min(999, Math.floor(Number(data.maxCarsPerHour) || 0))),
  };
}

export async function fetchCompanies(): Promise<Company[]> {
  const snap = await getDocs(collection(db, 'companies'));
  // 인터넷이 끊기면 오류 대신 「빈 목록」이 올 수 있다 — 서버에서 받은 답이 아니면 실패로 본다
  if (snap.empty && snap.metadata.fromCache) throw new Error('companies_offline');
  return snap.docs
    .map((d) => normalizeCompany(d.id, d.data() as Record<string, unknown>))
    .filter((c): c is Company => c !== null)
    .sort((a, b) => a.name.localeCompare(b.name, 'ko'));
}

export async function fetchCompanyById(companyId: string): Promise<Company | null> {
  const id = String(companyId || '').trim();
  if (!id) return null;
  const snap = await getDoc(doc(db, 'companies', id));
  if (!snap.exists()) return null;
  return normalizeCompany(snap.id, snap.data() as Record<string, unknown>);
}

const companyListeners = new Set<(companies: Company[]) => void>();
/** 목록을 못 불러왔을 때 알릴 화면 */
const companyErrorListeners = new Set<() => void>();
/** 세션 동안 유지. 구독 해제해도 비우지 않는다. */
let companyListCache: Company[] | null = null;
let companyListInFlight: Promise<Company[]> | null = null;

function notifyCompanyListeners(list: Company[]): void {
  companyListeners.forEach((listener) => listener(list));
}

async function ensureCompaniesLoaded(): Promise<Company[]> {
  if (companyListCache) return companyListCache;
  if (companyListInFlight) return companyListInFlight;

  companyListInFlight = fetchCompanies()
    .then((list) => {
      companyListCache = list;
      companyListInFlight = null;
      notifyCompanyListeners(list);
      return list;
    })
    .catch((err) => {
      companyListInFlight = null;
      console.warn('companies load failed:', err);
      companyErrorListeners.forEach((listener) => listener());
      throw err;
    });

  return companyListInFlight;
}

/**
 * 화면 여러 곳이 불러도 getDocs는 세션당 한 번.
 * 실시간 onSnapshot 없음 — 예약 직전 개별 getDoc으로 마감·휴무를 맞춘다.
 */
export function subscribeCompanies(
  onData: (companies: Company[]) => void,
  /** 목록을 못 불러왔을 때 — 화면이 「다시 시도」를 보여 준다 */
  onError?: () => void
): () => void {
  companyListeners.add(onData);
  if (onError) companyErrorListeners.add(onError);
  if (companyListCache) {
    onData(companyListCache);
  } else {
    // 실패 알림은 ensureCompaniesLoaded 가 한 번만 보낸다
    void ensureCompaniesLoaded().catch(() => undefined);
  }
  return () => {
    companyListeners.delete(onData);
    if (onError) companyErrorListeners.delete(onError);
  };
}

/** 「다시 시도」 — 못 불러온 업체 목록을 다시 받는다. 결과는 subscribeCompanies 로 전해진다 */
export function retryCompaniesLoad(): void {
  void ensureCompaniesLoaded().catch(() => undefined);
}

/** 예약 직전 등 — 단건 최신값을 캐시에 반영(있을 때만) */
export function patchCompanyInSessionCache(company: Company): void {
  if (!companyListCache) return;
  const next = companyListCache.map((item) => (item.id === company.id ? company : item));
  companyListCache = next;
  notifyCompanyListeners(next);
}
