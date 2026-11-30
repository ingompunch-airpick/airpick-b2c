# Research: 편명 미정 · 돌발 예약

> 2026-11-30 대표 결정 정리 + 코드 확인. 다음: `flight-tbd-rush-plan.md`

## 1. 손님 경로

- 시작: AI 에이전트가 llms.txt의 예약 링크(`…&src=ai_agent`)로 들어오거나, 공항 가는 길에 급하게 예약(돌발 = 맡기는 시각 30분~1시간 전에 들어오는 예약).
- 중간: 예약 창에서 가는/오는 항공사·편명이 **필수**(`bookingFormCheck.invalidBookingFields`). 편명을 모르면 막힘.
  - 11/30 단계 기록: ai_agent가 open → invalid에서 멈춤.
- 끝: 예약 완료 → 예약 알림톡(접수증 버튼) → 전날 19시 「내일 입고 안내」 알림톡 → 업체가 차 받음(입고 사진).
- 이탈 지점: 편명 칸. AI는 사용자 편명을 모르는 경우가 많고, 돌발 손님은 운전 중이라 입력이 어렵다.

## 2. 관련 파일

| 역할 | 경로 |
|------|------|
| 예약 창 | B2C `src/components/BookingModal.tsx`, `src/components/AirlineSelect.tsx` |
| 필수 칸 검사 | B2C `src/utils/bookingFormCheck.ts` |
| 예약 쓰기 | B2C `src/lib/reservations.ts` (`placeReservation`, `checkBookingPolicy` 호출) |
| 업체 접수 규칙(화면) | B2C `src/utils/bookingPolicy.ts` — `isOpen`·`blockedDates`·`sameDayBookingBlocked`만 봄 |
| 유입 표시 | B2C `src/utils/acquisition.ts` — `src=ai_agent` → source `ai_agent` |
| 접수증 | B2C `src/pages/ReceiptPage.tsx` |
| AI 안내 | B2C `public/llms.txt`, `public/ai-booking/` |
| 업체 접수 규칙(서버) | B2B `functions/src/bookingPolicy.ts` `enforceBookingPolicyOnCreate` — `sameDayBookingBlocked`, **`bookingLeadHours`(0~24)** 검사, 어기면 문서 삭제 |
| 업체 설정 | B2B `src/utils/bookingLead.ts`, `src/components/BlockoutCalendarModal.tsx` 「당일 예약: 받음 / N시간 전 마감 / 당일은 받지 않음」 |
| 업체 예약 카드·입고 | B2B `src/components/ReservationCard.tsx`, `src/components/ScratchModal.tsx` |
| 손님 수정 권한 | B2B `firestore.rules` — 손님은 `heardFrom` 한 번만 직접 수정, 나머지는 Functions |
| 전날 알림톡 | B2B `functions/src/alimtalk/ncpTemplates.ts` `remind`(검수된 고정 문구), `processRemindBatch.ts`(매일 19:00 KST) |

## 3. 이미 있는 규칙 (코드·합의)

- 업체별 「N시간 전 마감」(`bookingLeadHours`)이 **이미 있다**. 서버는 지키지만 **B2C 화면은 이 값을 안 읽는다** → 마감된 업체도 목록·예약 창이 열리고, 접수 직후 서버가 예약을 지운다(손님은 완료 화면을 봤는데 예약이 사라짐). 이번에 같이 고친다.
- 대표 결정(11-30):
  - 「아직 모름」은 **AI 예약과 돌발 예약에만**. 일반 손님은 지금처럼 편명 필수.
  - 돌발 기준: 맡기는 시각까지 **2시간 이내**(설정값 하나로 바꿀 수 있게).
  - 업체가 돌발을 받을지 고를 수 있게 → 기존 「당일 예약」 설정을 「돌발」 말로 보이게 정리(새 필드 안 만듦).
  - 편명 받는 순서: 손님이 접수증에서 직접 → 전날 저녁까지 없으면 본사 「편명 미정」 목록 → 에어픽이 전화 → 업체는 입고 때 한 번만 확인. 귀국 편명은 차 맡길 때까지 꼭(계약서 제6조 ④).
  - 새 알림톡 템플릿은 지금 안 만든다(검수 필요). 편명 미정 건수를 보고 나중에 결정.
  - 대리 예약: 연락처는 **차 맡기는 사람** 기준. 「예약하는 분 연락처」는 선택 칸.
- 예약 창 오류 표시·단계 기록은 6bfff7a에서 정리됨(그 구조를 그대로 씀).

## 4. 건드리면 안 되는 것

- [x] Functions / Firestore rules 배포는 B2B만 (대표가 터미널에서)
- [x] 숫자 지어내기 금지
- [x] 비회원 예약을 카카오 계정에 자동 병합 금지
- [x] main만. 커밋·푸시·배포는 「올려」 뒤
- 기타: 검수된 알림톡 문구(`remind` 등) 수정 금지. 개인정보(편명 포함) URL 파라미터 금지.

## 5. 모르는 것 / 확인 필요

- 지금 「N시간 전 마감」을 켜 둔 업체가 있는지(Firestore `companies.bookingLeadHours`) — 있으면 그 업체는 이미 돌발을 안 받는 중.
- 접수증을 여는 기기는 예약한 기기와 다를 수 있음(AI 에이전트 브라우저) → 편명 추가는 접수증 코드로 확인하는 Function이 필요.
