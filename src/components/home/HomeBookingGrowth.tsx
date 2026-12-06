import { TrendingUp } from 'lucide-react';
import { BOOKING_GROWTH, BOOKING_GROWTH_ACTUAL_TOTAL } from '../../constants/bookingGrowth';

const fmt = (n: number) => n.toLocaleString('ko-KR');

/**
 * 홈 · 업체 목록 아래 — 월별 예약 성장 (숫자는 constants/bookingGrowth.ts).
 * 진행 중인 달은 실제 예약(진한 막대) + 월말 예상(점선·연한 막대)을 겹쳐 보여 주고 「예상」을 분명히 적는다.
 * 외부 차트 라이브러리 없이 div 막대.
 */
export default function HomeBookingGrowth() {
  const { months, current, asOfLabel, totalDisplay, title, thanks, promise } = BOOKING_GROWTH;
  const max = Math.max(current.projected, current.actual, ...months.map((m) => m.count));
  const pct = (n: number) => `${Math.max((n / max) * 100, 1.5)}%`;

  const summary =
    months.map((m) => `${m.label} ${fmt(m.count)}건`).join(', ') +
    `, ${current.label} ${asOfLabel} 실제 ${fmt(current.actual)}건 (월말 예상 ${fmt(current.projected)}건 이상)`;

  return (
    <section
      aria-labelledby="home-growth-title"
      className="rounded-[28px] bg-white p-4 shadow-[0_12px_40px_rgba(15,26,46,0.06)] ring-1 ring-[#0f1a2e]/6 md:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="home-growth-title" className="flex items-center gap-1.5 text-[17px] font-bold text-[#0f1a2e] md:text-[19px]">
            <TrendingUp size={18} className="shrink-0 text-[#c9a962]" aria-hidden />
            {title}
          </h2>
          <p className="mt-2 text-[26px] font-extrabold leading-tight tracking-tight text-[#0f1a2e] md:text-[30px]">
            누적 예약 {totalDisplay}건+
          </p>
          <p className="mt-0.5 break-keep text-[13px] font-medium text-[#0f1a2e]/55">
            {months[0].label}부터 · {asOfLabel} 실제 예약
          </p>
        </div>
      </div>

      <figure className="mt-5" aria-label={`월별 예약 건수: ${summary}`}>
        <div className="flex h-[150px] items-end gap-1.5 md:h-[180px] md:gap-3" aria-hidden>
          {months.map((m) => (
            <div key={m.label} className="flex h-full flex-1 flex-col items-center justify-end">
              <span className="mb-1 text-[11px] font-semibold tabular-nums text-[#0f1a2e]/60 md:text-[12px]">
                {fmt(m.count)}
              </span>
              <div className="w-full max-w-[44px] rounded-t-md bg-[#0f1a2e]/80" style={{ height: pct(m.count) }} />
            </div>
          ))}

          {/* 진행 중인 달: 점선 = 월말 예상, 안쪽 진한 막대 = 기준일까지 실제 */}
          <div className="flex h-full flex-1 flex-col items-center justify-end">
            <span className="mb-1 whitespace-nowrap text-[11px] font-bold tabular-nums text-[#a88a45] md:text-[12px]">
              {fmt(current.projected)}+
            </span>
            <div
              className="relative flex w-full max-w-[44px] items-end rounded-t-md border-[1.5px] border-dashed border-[#c9a962] bg-[#c9a962]/12"
              style={{ height: pct(current.projected) }}
            >
              <div className="w-full rounded-t-[4px] bg-[#c9a962]" style={{ height: `${(current.actual / current.projected) * 100}%` }}>
                <span className="block pt-0.5 text-center text-[10px] font-bold tabular-nums text-white md:text-[11px]">
                  {fmt(current.actual)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-1.5 flex gap-1.5 border-t border-[#0f1a2e]/10 pt-1.5 md:gap-3" aria-hidden>
          {months.map((m) => (
            <span key={m.label} className="flex-1 text-center text-[11px] font-medium text-[#0f1a2e]/55 md:text-[12px]">
              {m.label}
            </span>
          ))}
          <span className="flex-1 whitespace-nowrap text-center text-[11px] font-bold text-[#a88a45] md:text-[12px]">
            {current.label} 예상
          </span>
        </div>

        <figcaption className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 break-keep text-[12px] font-medium text-[#0f1a2e]/55">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#0f1a2e]/80" aria-hidden />
            월별 실제 예약
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#c9a962]" aria-hidden />
            {current.label} 실제 {fmt(current.actual)}건 ({asOfLabel})
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm border border-dashed border-[#c9a962] bg-[#c9a962]/12" aria-hidden />
            {current.label} 월말 예상
          </span>
        </figcaption>
      </figure>
      <div className="mt-4 rounded-2xl bg-[#f4f5f7] px-4 py-3">
        <p className="break-keep text-[14px] font-semibold leading-relaxed text-[#0f1a2e] md:text-[15px]">
          {thanks}
          <br />
          {promise}
        </p>
      </div>
      <span className="sr-only">실제 누적 예약 {fmt(BOOKING_GROWTH_ACTUAL_TOTAL)}건</span>
    </section>
  );
}
