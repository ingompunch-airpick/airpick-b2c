# 「출국장에서 인계」 → 「터미널에서 인계」 문구 정리 (12-19)

## 왜

네이버 파워링크 광고와 모두의 창업 지원을 앞두고, 손님이 보는 화면에서 「출국장 인계」「Curbside」 표현을 뺀다. (12/19 대표 결정)

## 정한 것 (대표 확인)

| 항목 | 지금 | 바꿈 |
|------|------|------|
| 상품 이름 | 출국장에서 인계 | 터미널에서 인계 |
| 영어 뱃지 | Curbside · Drop-off | 뺌 (단기주차장 입고는 이름 그대로) |
| 추가요금 이름 | 출국장 인계비 | 터미널 인계비 |
| 예약 뒤 만나는 곳 | 3층 출국장에서 기사님을 만납니다 | 터미널 3층에서 기사님을 만납니다. 정확한 위치는 기사님이 연락드립니다 |
| 가이드 2편(curbside, handoff-by-partner) | — | 오늘은 그대로 (따로 정함) |

## 바꾸는 곳

- 홈 카드·업체 창·예약 창: `src/utils/parkingProducts.ts`, `src/data/pickupPins.ts`, `HomePage.tsx`, `CompanyDetailSheet.tsx`, `BookingModal.tsx`
- 내 예약·가는 길: `pickupPins.ts`(handoffPlaceLine), `src/utils/directionsPlaces.ts`, `DirectionsPage.tsx`
- FAQ(앱·웹): `src/constants/support.ts` → `npm run faq` 로 `public/faq/index.html` 다시 만듦
- 이용 안내·업체 서비스 기준: `parkingSupport.ts`, `serviceStandard.ts`(반환 문구 「입국장 앞」도 「터미널에서」로)
- 요금 페이지 한 줄: `scripts/generate-pricing.ts`
- 홈 프리렌더·사실 페이지·AI 파일의 손으로 쓴 줄: `index.html`, `public/facts/index.html`, `public/llms.txt`

## 안 바꾸는 것

- 가이드 본문과 가이드에서 만드는 줄(`data/guides/pages.json`, `generate-guides.mjs`, llms.txt 가이드 요약)
- 항공사·스마트패스 글의 「출국장」(주차대행 인계와 무관한 일반 표현)
- 손님 후기 원문
- 주소 `/directions/curb`, `/guides/curbside/` 와 주소 해석 규칙(예전 링크가 계속 열려야 함)
- 요금 계산·예약 저장 값 (글자만 바꿈)
- 알림톡·견적 페이지 문구 (airpick2-b-to-b 저장소)

## 확인

- `tsc -b --noEmit`, `tests/*.test.ts`
- 배포 뒤 홈 카드·업체 창·예약 창에서 문구 확인
