# 홈 「자세히」 → 업체 페이지 연결 (12-19)

업체 페이지 PC 화면(`partner-page-desktop-plan.md`, #39) 다음 단계.

## 목표

- 홈 목록의 「자세히」가 진짜 링크가 된다: `/partners/{id}/?terminal=&parking=&in=&out=` (지금 고른 조건 포함)
- PC(1024px 이상): 새 탭에서 업체 페이지가 열리고, 예약 상자에 고른 날짜 요금이 바로 나온다. 홈 목록·고른 날짜는 원래 탭에 그대로.
- 폰: 지금처럼 아래에서 올라오는 창. 창 안에 「업체 페이지 전체 보기」 링크 추가.

## 하지 않는 것

- 요금 계산·예약 창·예약 저장
- 업체 페이지의 「예약하기」가 홈에서 창을 여는 동작 (`/?partner=` — 그대로)
- 비교 탭 등 다른 곳에서 여는 창의 동작

## 구현

1. `src/utils/partnerPageLink.ts` (새 파일) — 검색 조건 → 주소 값. 업체 페이지 예약 상자(`public/partner-book.js`)·홈(`bookingSearchFromQuery`)과 같은 이름
2. `src/data/partnerPages.ts` (새 파일) — 업체 페이지가 있는 업체 목록(빌드 때 만든 `profiles.generated.json`, 페이지 생성기와 같은 목록). 페이지가 없는 업체는 링크 없이 예전 버튼
3. `HomePage.tsx` — 「자세히」: 페이지가 있으면 `<a target="_blank">`. PC는 그대로 새 탭, 폰은 기본 동작을 막고 창을 연다
4. `CompanyDetailSheet.tsx` — 후기 아래 「업체 페이지 전체 보기 (요금표 · 자주 묻는 질문 · 후기)」. PC는 새 탭. 폰은 같은 탭으로 가되, 떠나기 전 지금 주소에 검색 조건을 적어 둬서 뒤로 오면 고른 날짜가 남는다
5. `tests/partnerPageLink.test.ts` — 주소 값, 이상한 ID, 되돌아올 주소를 홈이 다시 읽었을 때 같은 조건

## 확인

- `tsc -b --noEmit`, `tests/*.test.ts`, `vite build`
- 배포 뒤: PC에서 「자세히」 → 새 탭 업체 페이지에 날짜·요금, 폰 너비에서 창 + 「업체 페이지 전체 보기」
