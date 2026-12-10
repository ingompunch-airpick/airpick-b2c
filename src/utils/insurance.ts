import { normalizeIsoDate } from './verification';
import type { Company, CompanyInsurance, Reservation } from '../types';
import { formatCoverageLimitDisplay } from './coverageLimitDisplay';
import { publicCompanyDocUrl } from './publicDocUrl';

const INSURANCE_DISCLAIMER =
  '보험 적용·보상 범위는 해당 업체와 보험사 약관에 따릅니다.';

/** 상품명을 비웠을 때만 쓰는 폴백. 업체가 적은 이름은 바꾸지 않는다. */
export const CANONICAL_INSURANCE_PRODUCT_NAME = '배상책임보험';

/**
 * 보험사 보장 항목 이름(「탁송운전위험」 등)의 「위험」은 손님에게 위험한 운전처럼 읽혀서
 * 그런 이름이면 손님 화면엔 「주차대행 보험」으로 보여 준다. 증권 원문은 B2B에 그대로 있다.
 */
export function normalizeInsuranceProductName(name?: string): string | undefined {
  const trimmed = name?.trim();
  if (!trimmed) return undefined;
  return trimmed.includes('위험') ? '주차대행 보험' : trimmed;
}

function resolveDisplayProductName(insurance: CompanyInsurance): string | undefined {
  if (!insurance.enrolled) return undefined;
  return normalizeInsuranceProductName(insurance.productName);
}

export { INSURANCE_DISCLAIMER };

export interface InsuranceDisplay {
  status: 'enrolled' | 'not_enrolled' | 'unknown';
  /** MY·뱃지에 표시할 한 줄 */
  summary?: string;
  /** 상품명 등 부가 설명 */
  detail?: string;
  /** 대인·대물·자차 한 줄 — 상세·예약·내 예약만 (비교 카드 제외) */
  coverageLimitText?: string;
  /** 보험증권 보기 URL */
  certificateUrl?: string;
}

function parseInsuranceObject(
  raw: Record<string, unknown>,
  companyId: string
): CompanyInsurance | undefined {
  if (raw.enrolled === false) {
    return { enrolled: false };
  }
  if (raw.enrolled !== true) return undefined;

  const provider = raw.provider ? String(raw.provider).trim() : undefined;
  const productName = raw.productName ? String(raw.productName).trim() : undefined;
  const coverageLimitText = raw.coverageLimitText
    ? String(raw.coverageLimitText).trim()
    : undefined;
  const limitRaw = raw.coverageLimitWon ?? raw.coverageLimit;
  const coverageLimitWon =
    limitRaw !== undefined && limitRaw !== null && limitRaw !== ''
      ? Number(limitRaw)
      : undefined;

  return {
    enrolled: true,
    provider: provider || undefined,
    productName: productName || undefined,
    coverageLimitText: coverageLimitText || undefined,
    coverageLimitWon:
      coverageLimitWon !== undefined && !Number.isNaN(coverageLimitWon)
        ? coverageLimitWon
        : undefined,
    // 공개용 가린 사본만 보여 준다
    certificateUrl: publicCompanyDocUrl(
      raw.certificateUrl ?? raw.policyDocumentUrl ?? raw.certificateImageUrl,
      companyId
    ),
    periodStart: normalizeIsoDate(raw.periodStart) || undefined,
    periodEnd: normalizeIsoDate(raw.periodEnd) || undefined,
    updatedAt: raw.updatedAt ? String(raw.updatedAt) : undefined,
  };
}

/** Firestore companies / reservations → 통일 insurance 객체 */
export function parseInsuranceFromFirestore(
  data: Record<string, unknown>,
  companyId: string
): CompanyInsurance | undefined {
  if (data.insurance && typeof data.insurance === 'object') {
    return parseInsuranceObject(data.insurance as Record<string, unknown>, companyId);
  }

  if (data.hasInsurance === false) {
    return { enrolled: false };
  }

  const provider = data.insuranceProvider ? String(data.insuranceProvider).trim() : '';
  const limit = data.insuranceLimit ? Number(data.insuranceLimit) : undefined;
  if (provider || (limit !== undefined && !Number.isNaN(limit))) {
    return {
      enrolled: true,
      provider: provider || undefined,
      coverageLimitWon: limit !== undefined && !Number.isNaN(limit) ? limit : undefined,
    };
  }

  return undefined;
}

export function formatCoverageLimitWon(won: number): string {
  if (won >= 100_000_000) {
    const eok = won / 100_000_000;
    return Number.isInteger(eok) ? `${eok}억원` : `${eok.toFixed(1)}억원`;
  }
  if (won >= 10_000_000) {
    return `${Math.round(won / 10_000_000)}천만원`;
  }
  return `${won.toLocaleString()}원`;
}

export function formatInsuranceSummary(insurance: CompanyInsurance): string | undefined {
  if (!insurance.enrolled) return undefined;

  const parts: string[] = [];
  if (insurance.provider) parts.push(insurance.provider);
  const productName = resolveDisplayProductName(insurance);
  if (productName) parts.push(productName);

  if (parts.length) return parts.join(' · ');
  return '보험 가입';
}

export function resolveInsuranceDisplay(
  reservation: Reservation,
  company?: Company
): InsuranceDisplay {
  const fromReservation = reservation.insurance ?? legacyReservationInsurance(reservation);
  const fromCompany = company?.insurance ?? legacyCompanyInsurance(company);

  const insurance = fromReservation ?? fromCompany;

  if (!insurance) {
    return { status: 'unknown' };
  }

  if (!insurance.enrolled) {
    return { status: 'not_enrolled', summary: '보험 미가입' };
  }

  const summary = formatInsuranceSummary(insurance);
  const productName = resolveDisplayProductName(insurance);
  const detail =
    productName && insurance.provider ? undefined : productName || undefined;
  const coverageLimitText =
    formatCoverageLimitDisplay(insurance.coverageLimitText) ||
    (typeof insurance.coverageLimitWon === 'number' && insurance.coverageLimitWon > 0
      ? formatCoverageLimitWon(insurance.coverageLimitWon)
      : undefined);

  return {
    status: 'enrolled',
    summary,
    detail,
    coverageLimitText,
    certificateUrl: insurance.certificateUrl,
  };
}

/** 화면 표기용 보험 한도 한 줄 (원본 필드는 그대로 둠) */
export function displayCoverageLimitText(company: Company): string | undefined {
  const raw = company.insurance?.coverageLimitText?.trim();
  const formatted = formatCoverageLimitDisplay(raw);
  return formatted || undefined;
}

function legacyReservationInsurance(reservation: Reservation): CompanyInsurance | undefined {
  if (!reservation.insuranceProvider && !reservation.insuranceLimit) return undefined;
  return {
    enrolled: true,
    provider: reservation.insuranceProvider,
    coverageLimitWon: reservation.insuranceLimit,
  };
}

function legacyCompanyInsurance(company?: Company): CompanyInsurance | undefined {
  if (!company) return undefined;
  if (company.hasInsurance === false) return { enrolled: false };
  if (!company.insuranceProvider && !company.insuranceLimit) return undefined;
  return {
    enrolled: true,
    provider: company.insuranceProvider,
    coverageLimitWon: company.insuranceLimit,
  };
}

/** 비교 탭 뱃지용 — 등록된 보험만 짧게 표시 */
export function displayInsuranceBadgeLabel(company: Company): string | null {
  if (company.sharesInsurance === false) return null;

  const insurance =
    company.insurance ??
    (company.hasInsurance === false
      ? { enrolled: false as const }
      : company.insuranceProvider || company.insuranceLimit
        ? {
            enrolled: true as const,
            provider: company.insuranceProvider,
            coverageLimitWon: company.insuranceLimit,
          }
        : undefined);

  if (!insurance) return null;
  if (!insurance.enrolled) return null;

  const summary = formatInsuranceSummary(insurance);
  return summary && summary !== '보험 가입' ? summary : '보험 가입';
}
