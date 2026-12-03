import { test } from 'node:test';
import assert from 'node:assert/strict';
import { campaignFromLocation } from '../src/utils/acquisition.ts';

const IOS_GSA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/350.0.1 Mobile/15E148 Safari/604.1';
const base = { pageHost: 'www.에어픽.kr', userAgent: 'Mozilla/5.0' };

test('구글 검색·안드로이드 구글 앱·아이폰 구글 앱은 모두 google', () => {
  assert.equal(campaignFromLocation('/', '', { ...base, referrer: 'https://www.google.com/' })?.source, 'google');
  assert.equal(campaignFromLocation('/', '', { ...base, referrer: 'https://www.google.co.kr/' })?.source, 'google');
  assert.equal(
    campaignFromLocation('/', '', { ...base, referrer: 'android-app://com.google.android.googlequicksearchbox/' })?.source,
    'google'
  );
  assert.equal(campaignFromLocation('/', '', { ...base, referrer: '', userAgent: IOS_GSA })?.source, 'google');
});

test('그 밖은 그대로', () => {
  assert.equal(campaignFromLocation('/', '', { ...base, referrer: '' })?.source, 'direct');
  assert.equal(campaignFromLocation('/', '', { ...base, referrer: 'https://gemini.google.com/' })?.source, 'gemini');
  assert.equal(campaignFromLocation('/', '?src=guide_x', { ...base, referrer: '', userAgent: IOS_GSA })?.source, 'guide_x');
  assert.equal(campaignFromLocation('/', '', { ...base, referrer: 'https://m.search.naver.com/' })?.source, 'naver_search');
});
