import type { Company, CompanyVerificationDocuments } from '../types';
import { publicCompanyDocUrl } from './publicDocUrl';
import { displayInsuranceLabel } from './trust';
import { shouldShowInsuranceBadge } from './trustDisplay';

export function parseVerificationDocuments(
  data: Record<string, unknown>,
  companyId: string
): CompanyVerificationDocuments | undefined {
  const raw = data.verificationDocuments;
  if (!raw || typeof raw !== 'object') return undefined;

  const v = raw as Record<string, unknown>;
  // 공개용 가린 사본만 보여 준다. 주차장 계약서는 공개하지 않는다 (기존 값도 무시)
  const businessRegistrationUrl = publicCompanyDocUrl(v.businessRegistrationUrl, companyId);
  if (!businessRegistrationUrl) return undefined;
  return { businessRegistrationUrl };
}

export function hasBusinessRegistrationDocument(company: Company): boolean {
  return !!company.verificationDocuments?.businessRegistrationUrl?.trim();
}

export function hasInsuranceCertificate(company: Company): boolean {
  return shouldShowInsuranceBadge(company) && !!displayInsuranceLabel(company);
}

/** 업체 상세 — 입점 확인 서류 1건 이상 */
export function companyHasVerificationDocuments(company: Company): boolean {
  return hasBusinessRegistrationDocument(company) || hasInsuranceCertificate(company);
}
