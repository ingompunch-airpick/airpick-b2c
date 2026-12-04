/** 취소 마감 — 휴대폰 시간대와 상관없이 한국 시간 기준. 예약 값은 지어낸 것. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatFreeCancelUntilLine, parseCheckInDate } from '../src/utils/reservationCancel';
import type { Reservation } from '../src/types';

const sample = {
  id: 'sample',
  status: 'scheduled',
  createdBy: 'airpick-b2c',
  departureDate: '2026-12-24',
  departureTime: '06:30',
} as unknown as Reservation;

test('입고 시각은 한국 시간으로 읽는다', () => {
  assert.equal(parseCheckInDate(sample)?.toISOString(), '2026-12-23T21:30:00.000Z');
});

test('무료 취소 마감 문구는 한국 시간으로 보여 준다', () => {
  const line = formatFreeCancelUntilLine(sample, new Date('2026-12-20T00:00:00+09:00'));
  assert.equal(line, '12월 23일 06:30까지 무료 취소');
});
