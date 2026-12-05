import { TrendingUp } from 'lucide-react';

/**
 * 에어픽 채널 매출 전월 대비 성장률.
 * 출처: 파트너 앱 본사 「현황 · 이번 달」 기간 매출(입고일 기준) 중 에어픽 몫, 테스트 예약 제외.
 * 7월 14만 → 8월 27만 → 9월 28만 → 10월 43만 → 11월 394만 (2026-12-05 조회).
 * 숫자를 바꿀 때는 같은 화면에서 다시 확인한다.
 */
/** 월별 에어픽 매출(만원, 입고일 기준). 화면에는 금액 대신 막대 높이와 전월 대비 상승률만 보인다 */
const MONTHS = [
  { month: '7월', revenue: 14, label: '첫 매출' },
  { month: '8월', revenue: 27, label: '+93%' },
  { month: '9월', revenue: 28, label: '+4%' },
  { month: '10월', revenue: 43, label: '+54%' },
  { month: '11월', revenue: 394, label: '+815%' },
] as const;

const MAX_REVENUE = Math.max(...MONTHS.map((m) => m.revenue));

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
        <p className="text-xs font-semibold text-mkt-muted">월별 매출 · 전월 대비 상승률</p>
        <div
          className="mt-3 grid h-48 grid-cols-5 items-end gap-3 border-b border-mkt-border"
          role="img"
          aria-label="7월부터 11월까지 매달 매출이 늘어난 막대 그래프. 전월 대비 8월 93%, 9월 4%, 10월 54%, 11월 815% 상승"
        >
          {MONTHS.map((m, i) => {
            const last = i === MONTHS.length - 1;
            // 작은 달도 막대가 보이도록 최소 높이를 둔다 (순서는 그대로 증가)
            const height = Math.max(8 + i * 2, Math.round((m.revenue / MAX_REVENUE) * 100));
            return (
              <div key={m.month} className="flex h-full flex-col items-center justify-end">
                <span
                  className={`mb-1.5 whitespace-nowrap text-[11px] font-bold tabular-nums ${
                    last ? 'text-emerald-600' : 'text-mkt-ink'
                  }`}
                >
                  {m.label}
                </span>
                <span
                  className={`w-full max-w-[2.75rem] rounded-t-lg ${last ? 'bg-emerald-500' : 'bg-emerald-300'}`}
                  style={{ height: `${height}%` }}
                />
              </div>
            );
          })}
        </div>
        <div className="mt-2 grid grid-cols-5 gap-3 text-center text-xs font-semibold text-mkt-ink">
          {MONTHS.map((m) => (
            <span key={m.month}>{m.month}</span>
          ))}
        </div>
        <p className="mt-3 text-right text-xs font-medium text-emerald-700">
          11월은 성수기 → 비수기 전환 달에도 전월 대비 815% 상승
        </p>
      </div>

      <p className="mt-6 border-t border-mkt-border pt-4 text-[11px] leading-relaxed text-mkt-muted">
        2026년 7월 첫 매출 · 입고일 기준 에어픽 예약 매출 · 11월까지 집계
      </p>
    </div>
  );
}
