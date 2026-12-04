/** 항공사 이름·편명 변경 (2026-12-04): 티웨이 → 트리니티, 아시아나 12/17부터 대한항공 편명, 파라타 추가 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  airlineNameForIata,
  canonicalAirlineName,
  flightNumberHint,
  icnTerminalHintForAirline,
  isKnownAirlineName,
  suggestedIcnTerminalForAirline,
  TRINITY_AIRLINE_NAME,
} from '../src/constants/airlines';

test('티웨이 옛 이름도 트리니티로 보고 1터미널·TW', () => {
  for (const n of ['티웨이항공', '트리니티항공', TRINITY_AIRLINE_NAME]) {
    assert.equal(canonicalAirlineName(n), TRINITY_AIRLINE_NAME);
    assert.equal(isKnownAirlineName(n), true);
    assert.equal(suggestedIcnTerminalForAirline(n, '2026-12-20'), 'T1');
    assert.equal(flightNumberHint(n, 'TW201'), null);
  }
  assert.equal(airlineNameForIata('TW'), TRINITY_AIRLINE_NAME);
  assert.match(icnTerminalHintForAirline('티웨이항공', '2026-12-20') || '', /트리니티항공\(옛 티웨이\)은 제1터미널/);
});

test('아시아나는 OZ·KE 편명 둘 다 맞음, 다른 코드는 안내', () => {
  assert.equal(flightNumberHint('아시아나항공', 'OZ102'), null);
  assert.equal(flightNumberHint('아시아나항공', 'KE5102'), null);
  assert.ok(flightNumberHint('아시아나항공', '7C1101'));
  assert.equal(suggestedIcnTerminalForAirline('아시아나항공', '2026-12-20'), 'T2');
});

test('파라타항공 = 1터미널 · WE', () => {
  assert.equal(isKnownAirlineName('파라타항공'), true);
  assert.equal(suggestedIcnTerminalForAirline('파라타항공', '2026-12-20'), 'T1');
  assert.equal(flightNumberHint('파라타항공', 'WE501'), null);
  assert.equal(airlineNameForIata('WE'), '파라타항공');
});
