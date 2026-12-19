/** 업체 페이지 예약 상자 (public/partner-book.js) — 화면 없이 계산만. 값은 지어낸 예시. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

type Core = {
  fromValue(v: string): number;
  toValue(ms: number): string;
  freeCancelLine(inValue: string, freeHours: number, nowKst: number): string | null;
  checkStay(inValue: string, outValue: string, nowKst: number): string;
  pickRow(
    data: unknown,
    partnerId: string,
    terminal: string | null,
    parking: string | null
  ): { row: { total: number; parking: string } | null; soldOut: boolean };
  stayLabel(days: unknown): string;
};

const code = readFileSync(new URL('../public/partner-book.js', import.meta.url), 'utf8');
const sandbox: Record<string, unknown> = {};
vm.runInNewContext(code, { globalThis: sandbox, window: undefined });
const core = sandbox.AirpickPartnerBook as Core;

// 한국 시각을 UTC 칸에 담은 「지금」 — 2026-12-20 09:00
const NOW = Date.UTC(2026, 11, 20, 9, 0);

test('무료 취소 마감은 맡기는 때에서 무료 취소 시간을 뺀 한국 시각', () => {
  assert.equal(core.freeCancelLine('2026-12-26T10:00', 24, NOW), '12월 25일 10:00까지 무료 취소');
  assert.equal(core.freeCancelLine('2027-01-01T06:30', 24, NOW), '12월 31일 06:30까지 무료 취소');
});

test('무료 취소 마감이 이미 지났으면 문구를 내지 않는다', () => {
  assert.equal(core.freeCancelLine('2026-12-20T20:00', 24, NOW), null);
});

test('날짜 검사', () => {
  assert.equal(core.checkStay('2026-12-26T10:00', '2026-12-29T10:00', NOW), '');
  assert.match(core.checkStay('2026-12-19T10:00', '2026-12-21T10:00', NOW), /지났어요/);
  assert.match(core.checkStay('2026-12-26T10:00', '2026-12-26T09:00', NOW), /뒤여야/);
  assert.match(core.checkStay('2026-12-26T10:00', '2027-04-01T10:00', NOW), /90일/);
  assert.match(core.checkStay('', '', NOW), /모두 골라/);
});

const data = {
  partners: [
    { id: 'wawa', terminal: 'T1', parking: 'indoor', total: 50000 },
    { id: 'wawa', terminal: 'T1', parking: 'outdoor', total: 45000 },
    { id: 'other', terminal: 'T1', parking: 'outdoor', total: 30000 },
  ],
  soldOut: [{ id: 'gayu', terminal: 'T1', parking: 'outdoor' }],
};

test('주차장을 골랐으면 그 주차장 줄만', () => {
  assert.equal(core.pickRow(data, 'wawa', 'T1', 'indoor').row?.total, 50000);
});

test('주차장을 안 골랐으면 이 업체의 가장 싼 줄 (다른 업체는 보지 않는다)', () => {
  const r = core.pickRow(data, 'wawa', 'T1', null).row;
  assert.equal(r?.total, 45000);
  assert.equal(r?.parking, 'outdoor');
});

test('만차 목록에만 있으면 soldOut', () => {
  const r = core.pickRow(data, 'gayu', 'T1', 'outdoor');
  assert.equal(r.row, null);
  assert.equal(r.soldOut, true);
});

test('결과에 없으면 row 없음, 만차도 아님', () => {
  const r = core.pickRow(data, 'wawa', 'T2', 'indoor');
  assert.equal(r.row, null);
  assert.equal(r.soldOut, false);
});

test('한국 시각 값은 왕복해도 같다', () => {
  assert.equal(core.toValue(core.fromValue('2026-12-26T10:00')), '2026-12-26T10:00');
});

test('숙박 표기: 날 수를 홈과 같은 말로', () => {
  assert.equal(core.stayLabel(4), '3박 4일');
  assert.equal(core.stayLabel(2), '1박 2일');
  assert.equal(core.stayLabel(1), '당일');
  assert.equal(core.stayLabel(0), '');
  assert.equal(core.stayLabel(undefined), '');
});
