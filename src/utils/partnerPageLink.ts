import type { BookingSearch } from '../types';

/** 업체 페이지 두 칸 화면이 시작되는 너비 — public/seo.css `.partner-page` 와 같은 값 */
export const PARTNER_PAGE_DESKTOP_MIN_WIDTH = 1024;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

/**
 * 지금 검색 조건을 주소 값으로 — 업체 페이지 예약 상자(public/partner-book.js)와
 * 홈(bookingSearchFromQuery)이 같은 이름으로 읽는다: terminal · parking · in · out
 */
export function searchQueryParams(search: BookingSearch): URLSearchParams {
  const params = new URLSearchParams();
  params.set('terminal', search.terminal === 'T2' ? 'T2' : 'T1');
  params.set('parking', search.isIndoor ? 'indoor' : 'outdoor');
  if (DATE.test(search.departureDate) && TIME.test(search.departureTime)) {
    params.set('in', `${search.departureDate}T${search.departureTime}`);
  }
  if (DATE.test(search.arrivalDate) && TIME.test(search.arrivalTime)) {
    params.set('out', `${search.arrivalDate}T${search.arrivalTime}`);
  }
  return params;
}

/** `/partners/{id}/?terminal=…&parking=…&in=…&out=…` — 날짜를 가지고 업체 페이지로 */
export function buildPartnerPageHref(companyId: string, search: BookingSearch): string | null {
  const id = companyId.trim();
  if (!/^[A-Za-z0-9_-]+$/.test(id)) return null;
  return `/partners/${id}/?${searchQueryParams(search).toString()}`;
}

/**
 * 같은 탭에서 업체 페이지로 떠나기 전, 지금 화면 주소에 검색 조건을 적어 둔다.
 * 뒤로 가기로 돌아오면 홈이 이 주소를 읽어 고른 날짜를 그대로 되살린다.
 */
export function searchRestoreUrl(pathname: string, currentQuery: string, search: BookingSearch): string {
  const params = new URLSearchParams(currentQuery);
  searchQueryParams(search).forEach((value, key) => params.set(key, value));
  return `${pathname}?${params.toString()}`;
}
