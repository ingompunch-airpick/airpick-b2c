import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysYmd,
  aiLinkNoteHtml,
  exampleBookingUrl,
  exampleQuoteUrl,
  exampleOptionsFromHref,
  exampleStay,
  refreshExampleDates,
} from '../scripts/ai-link-note.mjs';

const AS_OF = '2026-12-17';

test('예시 일정은 기준일 2주 뒤에 맡기고 3일 뒤에 찾는다', () => {
  assert.deepEqual(exampleStay(AS_OF), { inYmd: '2026-12-31', outYmd: '2027-01-03' });
  assert.equal(addDaysYmd('2027-02-27', 2), '2027-03-01');
});

test('지난 날짜 예시는 오늘 이후로 옮기고, 기간과 시각은 그대로 둔다', () => {
  const before =
    '바로가기: https://www.에어픽.kr/?terminal=T1&parking=indoor&in=2026-12-02T10:00&out=2026-12-05T10:00 (설명)\n' +
    '예: https://www.에어픽.kr/?terminal=T2&parking=indoor&in=2027-01-15T07:30&out=2027-01-22T21:00&src=ai_agent';
  const after = refreshExampleDates(before, AS_OF);
  assert.ok(after.includes('in=2026-12-31T10:00&out=2027-01-03T10:00'));
  // 7일 맡기는 예시는 7일 그대로, 시각도 그대로
  assert.ok(after.includes('in=2026-12-31T07:30&out=2027-01-07T21:00&src=ai_agent'));
  assert.ok(!after.includes('2026-12-02'));
});

test('HTML 안의 &amp; 주소도 같이 옮긴다', () => {
  const html = '<code>https://www.에어픽.kr/?terminal=T1&amp;parking=indoor&amp;in=2027-01-15T10:00&amp;out=2027-01-18T10:00&amp;src=ai_agent</code>';
  assert.equal(
    refreshExampleDates(html, AS_OF),
    '<code>https://www.에어픽.kr/?terminal=T1&amp;parking=indoor&amp;in=2026-12-31T10:00&amp;out=2027-01-03T10:00&amp;src=ai_agent</code>'
  );
});

test('같은 기준일로 다시 돌려도 결과가 같다', () => {
  const once = refreshExampleDates('in=2026-12-02T10:00&out=2026-12-05T10:00', AS_OF);
  assert.equal(refreshExampleDates(once, AS_OF), once);
});

test('형식 설명({YYYY-MM-DDTHH:mm})과 다른 글은 건드리지 않는다', () => {
  const text = '형식: ?in={YYYY-MM-DDTHH:mm}&out={YYYY-MM-DDTHH:mm} · 최종 업데이트: 2026-11-30';
  assert.equal(refreshExampleDates(text, AS_OF), text);
});

test('찾는 날이 맡기는 날보다 앞선 잘못된 예시는 3일 일정으로 바로잡는다', () => {
  assert.equal(
    refreshExampleDates('in=2026-12-05T10:00&out=2026-12-02T10:00', AS_OF),
    'in=2026-12-31T10:00&out=2027-01-03T10:00'
  );
});

test('예시 주소 — 터미널·실내/야외·업체', () => {
  assert.equal(
    exampleBookingUrl({ asOf: AS_OF }),
    'https://www.에어픽.kr/?terminal=T1&parking=indoor&in=2026-12-31T10:00&out=2027-01-03T10:00&src=ai_agent'
  );
  assert.equal(
    exampleBookingUrl({ asOf: AS_OF, terminal: 'T2', parking: 'outdoor', partnerId: 'gayu' }),
    'https://www.에어픽.kr/?terminal=T2&parking=outdoor&in=2026-12-31T10:00&out=2027-01-03T10:00&partner=gayu&src=ai_agent'
  );
});

test('견적 주소 예시는 예약 주소와 같은 칸을 쓴다', () => {
  assert.equal(
    exampleQuoteUrl({ asOf: AS_OF, terminal: 'T2', parking: 'outdoor', partnerId: 'gayu' }),
    'https://www.에어픽.kr/quote?terminal=T2&parking=outdoor&in=2026-12-31T10:00&out=2027-01-03T10:00&partner=gayu'
  );
  // 지난 날짜가 되면 같이 옮겨진다
  assert.equal(
    refreshExampleDates('https://www.에어픽.kr/quote?terminal=T1&parking=indoor&in=2026-12-02T10:00&out=2026-12-05T10:00', AS_OF),
    'https://www.에어픽.kr/quote?terminal=T1&parking=indoor&in=2026-12-31T10:00&out=2027-01-03T10:00'
  );
});

test('가이드 버튼 주소의 터미널·실내/야외를 예시에 그대로 쓴다', () => {
  assert.deepEqual(exampleOptionsFromHref('/?terminal=T2'), { terminal: 'T2' });
  assert.deepEqual(exampleOptionsFromHref('/?parking=indoor'), {});
  assert.deepEqual(exampleOptionsFromHref('/?parking=outdoor'), { parking: 'outdoor' });
  assert.deepEqual(exampleOptionsFromHref('/'), {});
});

test('안내 글에는 개인정보 칸이 없고 AI 표시(src=ai_agent)가 있다', () => {
  const html = aiLinkNoteHtml({ asOf: AS_OF, partnerId: 'wawa', partnerName: '와와 발렛' });
  assert.ok(html.includes('src=ai_agent'));
  assert.ok(html.includes('partner=wawa'));
  assert.ok(html.includes('/ai-booking/'));
  assert.ok(html.includes('/quote?terminal=T1&amp;parking=indoor'));
  for (const key of ['name=', 'phone=', 'car=', 'tel=']) assert.ok(!html.includes(key), key);
});
