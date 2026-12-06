import { Check, ChevronRight } from 'lucide-react';
import { AIRPICK_CARE } from '../../constants/marketing';
import { trackCtaClick } from '../../lib/analytics';

/**
 * 홈 배너 바로 아래(검색 카드 위) — AIRPICK PROMISE(에어픽 안심케어) 3가지.
 * 배너 위에 걸치므로 흰 패널로 감싼다. 모바일·PC 모두 3칸.
 */
export default function HomePromiseStrip() {
  return (
    <section
      aria-labelledby="home-promise-title"
      className="rounded-[28px] bg-white p-4 shadow-[0_12px_40px_rgba(15,26,46,0.08)] ring-1 ring-[#0f1a2e]/6 md:p-5"
    >
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 id="home-promise-title" className="flex items-center gap-1.5 text-[17px] font-bold text-[#0f1a2e] md:text-[19px]">
            <img src="/brand-mark-gold.png?v=10" alt="" width={20} height={20} className="h-5 w-5 shrink-0 object-contain" draggable={false} />
            {AIRPICK_CARE.name}
          </h2>
          {/* 입점 기준을 손님에게도 보여 주는 한 줄 (대표 결정 12-03) — 다른 업체 비방처럼 읽히지 않게 긍정형 */}
          <p className="mt-1 break-keep text-[13px] font-semibold leading-snug text-[#0f1a2e]/70 md:text-[14px]">
            <strong className="font-bold text-[#0f1a2e]">{AIRPICK_CARE.gate}</strong>
            <span className="hidden md:inline"> · {AIRPICK_CARE.gateDetail}</span>
          </p>
        </div>
        <a
          href={AIRPICK_CARE.href}
          onClick={() => trackCtaClick('care_detail', 'home_promise')}
          className="inline-flex shrink-0 items-center text-[14px] font-semibold text-[#0f1a2e]/60 hover:text-[#0f1a2e]"
        >
          자세히
          <ChevronRight size={15} aria-hidden />
        </a>
      </div>

      <ul className="mt-3 grid grid-cols-3 gap-2 md:gap-3">
        {AIRPICK_CARE.items.map((item) => (
          <li key={item.id}>
            {/* 카드처럼 보여서 누르는 손님이 많다(Clarity 데드 클릭) — 안심케어 해당 항목으로 */}
            <a
              href={`${AIRPICK_CARE.href}#${item.id}`}
              onClick={() => trackCtaClick(`care_${item.id}`, 'home_promise')}
              className="block h-full rounded-2xl bg-[#f4f5f7] p-2.5 transition-colors hover:bg-[#eceef1] active:bg-[#e6e8ec] md:p-4"
            >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0f1a2e] md:h-7 md:w-7">
              <Check size={14} strokeWidth={3} className="text-[#c9a962]" aria-hidden />
            </span>
            <p className="mt-2 break-keep text-[14px] font-bold leading-snug text-[#0f1a2e] md:text-[16px]">{item.title}</p>
            <p className="mt-0.5 break-keep text-[13px] font-medium leading-snug text-[#0f1a2e]/60 md:text-[14px]">{item.short}</p>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
