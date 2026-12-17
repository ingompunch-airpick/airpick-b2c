/** 키 보관 문구 — 홈 카드·업체 상세·예약 확인이 같은 문구를 쓴다. 상품 값은 지어낸 것. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { keyHandoverLine } from '../src/utils/parkingProducts';
import type { ParkingProduct } from '../src/types';

const valet: ParkingProduct = {
  id: 'pp_sample',
  type: 'valet',
  lot: 'indoor',
  terminal: 'both',
  meet: true,
  drop: true,
};

test('업체가 「키 직접 보관」으로 등록한 상품은 맡긴다고 쓰지 않는다', () => {
  assert.equal(keyHandoverLine({ ...valet, keyHandover: 'keep' }, true), '키를 직접 보관합니다');
  assert.equal(keyHandoverLine({ ...valet, keyHandover: 'keep' }, false), '키를 직접 보관합니다');
});

test('업체가 「키 맡김」으로 등록한 상품', () => {
  assert.equal(keyHandoverLine({ ...valet, keyHandover: 'leave' }, false), '키를 맡깁니다');
});

test('키 보관을 적지 않은 발렛 상품·상품 정보가 없는 업체는 인계 장소에 맞춘 기본 문구', () => {
  assert.equal(keyHandoverLine(valet, true), '키를 맡깁니다');
  assert.equal(keyHandoverLine(valet, false), '단기주차장에서 키를 맡깁니다');
  assert.equal(keyHandoverLine(null, true), '키를 맡깁니다');
  assert.equal(keyHandoverLine(null, false), '단기주차장에서 키를 맡깁니다');
});

test('발렛이 아닌 상품에 키 보관 값이 없으면 문구를 내지 않는다', () => {
  assert.equal(keyHandoverLine({ ...valet, type: 'walk' }, false), null);
  assert.equal(keyHandoverLine({ ...valet, type: 'shuttle' }, false), null);
});
