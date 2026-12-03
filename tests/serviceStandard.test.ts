import test from 'node:test';
import assert from 'node:assert/strict';
import { parseServiceStandard, serviceStandardHasMeetingPlace } from '../src/utils/serviceStandard';

test('기준표: 정해 둔 문항만, 고른 값은 손님 말로, 메모는 따로', () => {
  const view = parseServiceStandard({
    updatedAt: '2026-12-03T06:00:00.000Z',
    items: [
      { sec: '맡길 때', k: 'handoff', l: '맡기는 방식', v: '커브사이드·드랍오프 · 새벽엔 드랍오프만', c: '커브사이드·드랍오프' },
      { sec: '맡길 때', k: 'meetT1', l: '만나는 장소 · 1터미널', v: '3층 6번 출구' },
      { sec: '차량', k: 'noCars', l: '못 받는 차', v: '캠핑카' },
      { sec: '강점', k: 'fit', l: '...', v: '가족 여행' },
      { sec: '강점', k: 'caution', l: '...', v: '하이패스 카드는 빼 주세요' },
      { sec: '담당', k: 'mgrTel', l: '담당자 연락처', v: '010-1111-2222' },
      { sec: '맡길 때', k: 'contactBefore', l: '...', v: '   ' },
    ],
  });
  assert.ok(view);
  assert.deepEqual(view!.how.map((r) => r.key), ['handoff', 'meetT1']);
  assert.deepEqual(view!.how[0].choices, ['출국장 앞에서 기사에게 인계', '단기주차장에 직접 주차(비대면)']);
  assert.equal(view!.how[0].text, '새벽엔 드랍오프만');
  assert.deepEqual(view!.car.map((r) => r.text), ['캠핑카']);
  assert.equal(view!.caution?.text, '하이패스 카드는 빼 주세요');
  assert.equal(view!.intro[0].label, '이런 손님께 잘 맞아요');
  assert.equal(view!.updatedOn, '2026-12-03');
  assert.ok(serviceStandardHasMeetingPlace(view));
  // 담당자 연락처는 절대 안 나옴
  assert.ok(![...view!.how, ...view!.car, ...view!.intro].some((r) => r.text.includes('010-')));
});

test('기준표: 없거나 빈 값이면 undefined', () => {
  assert.equal(parseServiceStandard(undefined), undefined);
  assert.equal(parseServiceStandard({ items: [{ k: 'mgrName', v: '홍길동' }] }), undefined);
});
