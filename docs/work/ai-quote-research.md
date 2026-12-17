# Research: 견적 주소 (AI가 날짜별 요금을 글자로 읽는 주소)

> 작성 2026-12-17. 다음: `ai-quote-plan.md`

## 1. 손님 한 명의 경로

- 시작: 손님이 AI 비서(ChatGPT·Claude·톡톡박사·버드 등)에게 「1/15~18 인천공항 1터미널 실내 주차대행 얼마야? 예약해 줘」라고 묻는다.
- 중간: AI가 에어픽 예약 링크(`/?terminal=T1&parking=indoor&in=…&out=…`)를 열어 본다.
- 끝: AI가 금액과 링크를 답하고, 손님이 링크를 눌러 예약한다.
- 이탈·헷갈림이 나는 지점:
  - **AI가 링크를 열어도 요금이 안 보인다.** 12/17에 자바스크립트를 실행하지 않는 방식(대부분의 AI가 페이지를 읽는 방식)으로 열어 봤다. 업체 목록과 그 날짜 요금은 없고 「야외 3일 4만 원부터」 같은 일반 문구만 보였다.
  - 화면을 직접 조작하는 일부 에이전트만 요금을 볼 수 있다.
  - 그래서 AI는 요금표 페이지(`/pricing/`)의 3·5·7일 예시로 어림하거나, 다른 블로그 글을 인용한다.
- 지금 숫자(본사 화면, 12/17): 「AI 비서·에이전트」 경로 방문 7 → 예약 6. 들어오면 거의 예약하므로 부족한 것은 들어오는 수다.

## 2. 관련 파일

| 역할 | 경로 |
|------|------|
| 예약 링크 읽기(같은 칸 이름을 견적 주소도 쓴다) | `airpick-b2c/src/utils/bookingSearchFromQuery.ts` |
| 목록에 나오는 업체 규칙 | `airpick-b2c/src/lib/parkingCompare.ts`, `src/App.tsx`(내부·시험 업체 제외), `src/utils/parkingType.ts` `companyMatchesSearch` |
| 상품(실내/야외·터미널)과 맡기는 방식 고르기 | `airpick-b2c/src/utils/parkingProducts.ts` `findParkingProduct`, `handoffSearchForCompany` |
| 목록 금액 | `airpick-b2c/src/utils/compareSort.ts` `calculateComparePrice` |
| **서버 요금 계산(12/15, 순수 함수)** | `airpick2-b-to-b/functions/src/pricing/quote.ts` `quotePrice`, `pricingCompanyFromDoc` |
| 예약 만들 때 서버 검사 | `airpick2-b-to-b/functions/src/reservations/createReservation.ts` (금액이 화면과 다르면 `price_changed`) |
| 마감·만차 규칙 | `functions/src/bookingPolicy.ts`, `parkingCapacity.ts`, `hourlyCapacity.ts`, `dailyIntakeCapacity.ts` |
| 만차 집계 문서(손님 화면이 읽는 것) | `capacity/{업체}__{날짜}`, `parkingOccupancy/{업체}` |
| 사이트 주소 → 서버 함수 연결 | `airpick-b2c/firebase.json` `rewrites` (지금도 `/api/*` 8개가 `asia-northeast3` 함수로 연결) |
| AI 안내 글 | `public/llms.txt`, `public/ai-booking/index.html`, `scripts/ai-link-note.mjs` |

## 3. 이미 있는 규칙 (코드·합의)

- 서버 요금 계산 `quotePrice`는 손님 화면 금액과 「1원도 다르지 않게」 옮긴 것이다. 정답 금액표 테스트가 있다(`functions/test/pricingQuote.test.js`).
- 예약할 때 서버가 다시 계산하고, 화면 금액과 다르면 저장하지 않는다. 견적 주소의 금액이 혹시 어긋나도 잘못된 금액으로 예약되지는 않는다.
- 맡기는 방식은 손님이 고르지 않는다. 그 터미널·주차장에 출국장 상품이 있으면 출국장, 없으면 단기주차장이다.
- 목록에서 빠지는 업체: 본사 정지(`status: suspended`), 손님앱 숨김(`listingApproved: false`), 예약 중단(`isOpen: false`), 내부·시험 업체(`airpick`, `air25`, `demo`), 그 조건의 상품을 숨긴 업체.
- 예약 가능 기간: 맡기는 날이 6개월(184일) 이내, 한 번에 최대 90일.
- 개인정보는 주소에 넣지 않는다. 견적 주소가 받는 값은 터미널·실내/야외·날짜·시각·업체 ID뿐이다.
- 업체 홈페이지에는 AI만 보이는 숨은 안내를 만들지 않는다. 견적 주소도 사람이 열면 같은 내용이 보이는 페이지로 만든다.
- Functions 배포는 B2B 레포에서, 대표가 명령을 실행한다.

## 4. 건드리면 안 되는 것

- [x] Functions / Firestore rules 배포는 B2B(`airpick2-b-to-b`)만
- [x] 후기 수·보험 보장·복귀 시간 등 숫자 지어내기 금지
- [x] 커밋·푸시·호스팅 배포는 요청 전까지 금지
- **전문가 작업 중(12/18~)과 끝난 뒤 1달은 결제·요금·예약 코드를 직접 고치지 않는다.** 견적 주소는 새 파일로만 만들고, 기존 요금 계산은 불러 쓰기만 한다.
- 「최고·1위·최저가·보장」 표현 금지. 순서는 금액순으로만 보여 주고 추천 문구를 붙이지 않는다.

## 5. 모르는 것 / 확인 필요

- 만차·마감 표시: 서버의 만차 검사는 그 업체 예약 문서를 통째로 읽는다(업체당 수십~수백 건). 공개 주소에서 매번 돌리기엔 무겁다. 손님 화면처럼 집계 문서 2개만 읽는 방식이 맞지만, 그러려면 예약 코드 파일(`parkingCapacity.ts` 등)에서 계산 함수를 꺼내 써야 한다 → 전문가 작업과 겹칠 수 있어 2단계로 미룬다.
- 호출 비용: 1단계는 업체 문서만 읽고(1~2분 기억해 둠) 계산은 서버 안에서 끝난다. 실제 호출 수는 열고 나서 잰다.
- 어느 AI가 실제로 견적 주소를 부르는지는 열어 봐야 안다. 그래서 하루 호출 수를 부른 곳 종류별로 센다(개인정보·IP는 남기지 않음).

## 6. 한 줄 결론

이 작업의 범위는 **날짜·터미널·실내/야외를 넣으면 업체별 총액과 예약 링크가 글자로 나오는 주소 하나(사람용 페이지 + 기계용 JSON)** 이고, 하지 않는 것은 **만차·마감 표시(2단계), 예약 대행, AI 도구(MCP) 등록(견적 주소 다음)** 이다.
