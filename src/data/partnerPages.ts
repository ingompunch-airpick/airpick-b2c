import type { BookingSearch } from '../types';
import {
  PARTNER_PAGE_DESKTOP_MIN_WIDTH,
  buildPartnerPageHref,
  searchRestoreUrl,
} from '../utils/partnerPageLink';

type ProfilesFile = { partners?: { id?: string }[] };

/**
 * 업체 페이지(/partners/{id}/)가 있는 업체 — 빌드 때 `npm run pricing`이 만든
 * data/partners/profiles.generated.json 과 같은 목록 (generate-partners.mjs 가 이 목록으로 페이지를 만든다).
 * 파일이 없으면(로컬 dev 등) 빈 목록 → 링크 없이 예전처럼 창만 연다.
 */
const profileFiles = import.meta.glob<ProfilesFile>('../../data/partners/profiles.generated.json', {
  eager: true,
  import: 'default',
});
const PAGE_IDS = new Set(
  (Object.values(profileFiles)[0]?.partners ?? [])
    .map((p) => String(p.id || '').trim())
    .filter(Boolean)
);

/** 업체 페이지 주소 (지금 검색 조건 포함). 페이지가 없는 업체는 null */
export function partnerPageHref(companyId: string, search: BookingSearch): string | null {
  if (!PAGE_IDS.has(companyId)) return null;
  return buildPartnerPageHref(companyId, search);
}

/** PC 너비(업체 페이지가 두 칸으로 보이는 너비)인지 */
export function isDesktopViewport(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(`(min-width: ${PARTNER_PAGE_DESKTOP_MIN_WIDTH}px)`).matches;
}

/**
 * 폰: 같은 탭에서 업체 페이지로. 떠나기 전 지금 주소에 검색 조건을 적어 둬서
 * 뒤로 가기로 돌아오면 고른 날짜가 그대로 남는다.
 */
export function goToPartnerPageSameTab(href: string, search: BookingSearch): void {
  try {
    window.history.replaceState(
      window.history.state,
      '',
      searchRestoreUrl(window.location.pathname, window.location.search, search)
    );
  } catch {
    /* 주소를 못 바꿔도 이동은 한다 */
  }
  window.location.assign(href);
}
