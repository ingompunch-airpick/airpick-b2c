/** 호스팅 보안 헤더 — 화면 주소에는 붙고, 로그인 창구(/__/)에는 붙지 않는다. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

type HeaderRule = { source?: string; regex?: string; headers: { key: string; value: string }[] };

const rules = (JSON.parse(readFileSync(new URL('../firebase.json', import.meta.url), 'utf8')) as {
  hosting: { headers: HeaderRule[] };
}).hosting.headers;

const securityRule = rules.find((r) => typeof r.regex === 'string');

test('보안 헤더 규칙은 맨 앞에 있고 캐시 설정을 건드리지 않는다', () => {
  assert.ok(securityRule, '정규식 규칙이 있어야 한다');
  assert.equal(rules[0], securityRule);
  const keys = securityRule!.headers.map((h) => h.key);
  assert.deepEqual(keys, [
    'X-Frame-Options',
    'Content-Security-Policy',
    'X-Content-Type-Options',
    'Referrer-Policy',
  ]);
  assert.ok(!keys.includes('Cache-Control'));
});

test('손님 화면 주소에는 붙는다', () => {
  const rx = new RegExp(securityRule!.regex!);
  for (const path of ['/', '/index.html', '/my', '/r/abc', '/payment/complete', '/guides/curbside/', '/_x', '/__x']) {
    assert.ok(rx.test(path), path);
  }
});

test('카카오 로그인이 쓰는 /__/ 주소에는 붙지 않는다', () => {
  const rx = new RegExp(securityRule!.regex!);
  for (const path of ['/__/auth/iframe', '/__/auth/handler', '/__/firebase/init.js', '/__/']) {
    assert.ok(!rx.test(path), path);
  }
});

test('첫 화면 두 주소는 캐시 규칙 옆에도 같은 헤더가 있다', () => {
  for (const source of ['/', '/index.html']) {
    const rule = rules.find((r) => r.source === source);
    assert.ok(rule, source);
    const map = Object.fromEntries(rule!.headers.map((h) => [h.key, h.value]));
    assert.equal(map['Cache-Control'], 'no-cache');
    assert.equal(map['X-Frame-Options'], 'SAMEORIGIN');
    assert.equal(map['Content-Security-Policy'], "frame-ancestors 'self'");
  }
});
