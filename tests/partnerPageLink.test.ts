import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BookingSearch } from '../src/types';
import { bookingSearchFromQuery } from '../src/utils/bookingSearchFromQuery';
import {
  buildPartnerPageHref,
  searchQueryParams,
  searchRestoreUrl,
} from '../src/utils/partnerPageLink';

const search: BookingSearch = {
  departureDate: '2026-12-26',
  arrivalDate: '2026-12-29',
  departureTime: '10:00',
  arrivalTime: '18:30',
  terminal: 'T2',
  isIndoor: false,
};

test('업체 페이지 주소: 터미널·주차장·날짜를 예약 상자가 읽는 이름으로 넣는다', () => {
  const href = buildPartnerPageHref('wawa', search);
  assert.ok(href);
  const url = new URL(href!, 'https://example.test');
  assert.equal(url.pathname, '/partners/wawa/');
  assert.equal(url.searchParams.get('terminal'), 'T2');
  assert.equal(url.searchParams.get('parking'), 'outdoor');
  assert.equal(url.searchParams.get('in'), '2026-12-26T10:00');
  assert.equal(url.searchParams.get('out'), '2026-12-29T18:30');
});

test('업체 페이지 주소: 이상한 업체 ID면 만들지 않는다', () => {
  assert.equal(buildPartnerPageHref('../x', search), null);
  assert.equal(buildPartnerPageHref('', search), null);
});

test('날짜·시간 모양이 아니면 그 값은 뺀다', () => {
  const params = searchQueryParams({ ...search, departureTime: '', arrivalDate: 'x' });
  assert.equal(params.has('in'), false);
  assert.equal(params.has('out'), false);
  assert.equal(params.get('terminal'), 'T2');
});

test('되돌아올 주소: 홈이 다시 읽으면 같은 검색 조건이 된다', () => {
  const back = searchRestoreUrl('/', '?utm_source=x&in=2020-01-01T00:00', search);
  const url = new URL(back, 'https://example.test');
  assert.equal(url.searchParams.get('utm_source'), 'x');
  const restored = bookingSearchFromQuery(url.searchParams).search;
  assert.equal(restored.terminal, 'T2');
  assert.equal(restored.isIndoor, false);
  assert.equal(restored.departureDate, '2026-12-26');
  assert.equal(restored.departureTime, '10:00');
  assert.equal(restored.arrivalDate, '2026-12-29');
  assert.equal(restored.arrivalTime, '18:30');
});
