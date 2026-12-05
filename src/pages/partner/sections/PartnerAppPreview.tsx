/**
 * 파트너 앱 「주차접수 현황」 화면 예시.
 * 실제 고객 정보가 나가지 않도록 가상 데이터로 그린다 (실제 화면 레이아웃을 따름).
 */
const TABS = [
  { label: '당일 예약', count: '7건', active: true },
  { label: '주차 완료', count: '13건' },
  { label: '출차 완료', count: '5건' },
] as const;

const ROWS = [
  {
    car: '12가 3456',
    model: '그랜저',
    airpick: true,
    inAt: '2026-12-20 06:30',
    lot: '실내',
    customer: '김*수',
    price: '70,000원',
    status: '접수대기',
  },
  {
    car: '34나 7890',
    model: '쏘렌토',
    airpick: true,
    inAt: '2026-12-21 05:10',
    lot: '야외',
    customer: '이*영',
    price: '75,000원',
    status: '접수대기',
  },
  {
    car: '56다 1234',
    model: 'BMW 520i',
    airpick: false,
    inAt: '2026-12-22 08:00',
    lot: '실내',
    customer: '박*호',
    price: '90,000원',
    status: '입고',
  },
] as const;

export function PartnerAppPreview() {
  return (
    <div className="h-full w-full overflow-hidden bg-[#0b0b0c] p-3 text-white sm:p-4">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-bold">주차접수 현황</p>
        <span className="rounded-lg bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-white/80">
          오늘
        </span>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {TABS.map((t) => (
          <div
            key={t.label}
            className={`rounded-xl px-1 py-2 text-center ${
              'active' in t ? 'bg-amber-500 text-black' : 'bg-white/5 text-white/80'
            }`}
          >
            <p className="text-[11px] font-bold">{t.label}</p>
            <p className="text-[11px]">{t.count}</p>
          </div>
        ))}
      </div>

      <ul className="mt-3 space-y-2">
        {ROWS.map((r) => (
          <li key={r.car} className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="text-[13px] font-bold">{r.car}</span>
                <span className="truncate text-[11px] text-white/50">{r.model}</span>
                {r.airpick ? (
                  <span className="rounded-md bg-fuchsia-500/20 px-1.5 py-0.5 text-[10px] font-bold text-fuchsia-300">
                    에어픽
                  </span>
                ) : null}
              </div>
              <span
                className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                  r.status === '입고'
                    ? 'border-sky-400/50 text-sky-300'
                    : 'border-amber-500/60 text-amber-400'
                }`}
              >
                {r.status}
              </span>
            </div>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
              <div className="flex gap-1">
                <dt className="text-white/45">입고</dt>
                <dd className="text-white/85">{r.inAt}</dd>
              </div>
              <div className="flex gap-1">
                <dt className="text-white/45">주차</dt>
                <dd className="text-white/85">{r.lot}</dd>
              </div>
              <div className="flex gap-1">
                <dt className="text-white/45">고객</dt>
                <dd className="text-white/85">{r.customer}</dd>
              </div>
              <div className="flex gap-1">
                <dt className="text-white/45">금액</dt>
                <dd className="font-bold text-amber-400">{r.price}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}
