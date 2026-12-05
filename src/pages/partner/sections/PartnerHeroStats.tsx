import { TrendingUp } from 'lucide-react';

/**
 * 에어픽 채널 매출 전월 대비 성장률.
 * 출처: 파트너 앱 본사 「현황 · 이번 달」 기간 매출(입고일 기준) 중 에어픽 몫, 테스트 예약 제외.
 * 7월 14만 → 8월 27만 → 9월 28만 → 10월 43만 → 11월 394만 (2026-12-05 조회).
 * 숫자를 바꿀 때는 같은 화면에서 다시 확인한다.
 */
const GROWTH = [
  { month: '8월', rate: 93 },
  { month: '9월', rate: 4 },
  { month: '10월', rate: 54 },
  { month: '11월', rate: 815, note: '성수기 → 비수기 전환 달' },
] as const;

const MAX_RATE = Math.max(...GROWTH.map((g) => g.rate));

export function PartnerHeroStats() {
  return (
    <div className="relative mx-auto w-full max-w-[440px] rounded-[1.75rem] border border-mkt-border bg-white p-6 shadow-mkt-hover sm:p-8">
      <div className="flex items-center gap-2 text-sm font-semibold text-mkt-muted">
        <TrendingUp className="size-4 text-emerald-600" aria-hidden />
        에어픽 채널 매출
      </div>

      <p className="mt-4 break-keep text-[1.625rem] font-bold leading-snug tracking-tight text-mkt-ink sm:text-3xl">
        첫 매출 이후
        <br />
        매출이 줄어든 달 <span className="text-emerald-600">0번</span>
      </p>

      <div className="mt-7">
        <p className="text-xs font-semibold text-mkt-muted">전월 대비 성장률</p>
        <ul className="mt-3 space-y-3">
          {GROWTH.map((g) => {
            const highlight = 'note' in g;
            // 막대는 비율이 너무 작으면 안 보이므로 최소 폭을 둔다
            const width = Math.max(6, Math.round((Math.sqrt(g.rate) / Math.sqrt(MAX_RATE)) * 100));
            return (
              <li key={g.month} className="grid grid-cols-[2.75rem_1fr_4.5rem] items-center gap-3">
                <span className="text-sm font-semibold text-mkt-ink">{g.month}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-mkt-sub">
                  <span
                    className={`block h-full rounded-full ${highlight ? 'bg-emerald-500' : 'bg-emerald-300'}`}
                    style={{ width: `${width}%` }}
                  />
                </span>
                <span
                  className={`text-right text-sm font-bold tabular-nums ${highlight ? 'text-emerald-600' : 'text-mkt-ink'}`}
                >
                  +{g.rate.toLocaleString('ko-KR')}%
                </span>
                {highlight ? (
                  <span className="col-span-3 -mt-1 text-right text-xs font-medium text-emerald-700">
                    {g.note}에도 성장
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>

      <p className="mt-6 border-t border-mkt-border pt-4 text-[11px] leading-relaxed text-mkt-muted">
        2026년 7월 첫 매출 · 입고일 기준 에어픽 예약 매출 · 11월까지 집계
      </p>
    </div>
  );
}
