import { useState } from 'react';
import {
  AIRPORT_OFFICIAL_VALET,
  OFFICIAL_COMPARE_DAYS,
  officialValetWon,
  partnerLowestWon,
  type ParkingLot,
} from '../../data/airportOfficialValet';

const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;
const dot = (ymd: string) => ymd.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$1.$2.$3');

/** 홈 · 공항 공식 주차대행 vs 에어픽 입점 업체 최저가 (3·5·7일, 1터미널, 야간 할증 제외) */
export default function HomeOfficialCompare() {
  const [lot, setLot] = useState<ParkingLot>('outdoor');

  const rowsFor = (l: ParkingLot) =>
    OFFICIAL_COMPARE_DAYS.map((days) => {
      const official = officialValetWon(days, l);
      const partner = partnerLowestWon(days, l);
      return { days, official, partner, diff: partner == null ? 0 : official - partner };
    }).filter((r) => r.partner != null && r.diff > 0);

  const outdoorRows = rowsFor('outdoor');
  const indoorRows = rowsFor('indoor');
  if (!outdoorRows.length && !indoorRows.length) return null;
  const tabs = ([['outdoor', '야외 보관', outdoorRows], ['indoor', '실내 보관', indoorRows]] as const).filter(
    ([, , r]) => r.length > 0,
  );
  const active = tabs.find(([k]) => k === lot) ?? tabs[0];
  const rows = active[2];

  return (
    <section
      aria-labelledby="home-official-title"
      className="rounded-[28px] bg-white p-4 shadow-[0_12px_40px_rgba(15,26,46,0.06)] ring-1 ring-[#0f1a2e]/6 md:p-6"
    >
      <h2 id="home-official-title" className="text-[17px] font-bold text-[#0f1a2e] md:text-[19px]">
        공항 공식보다 얼마나 저렴할까요?
      </h2>
      <p className="mt-1 break-keep text-[13px] font-medium leading-snug text-[#0f1a2e]/55 md:text-[14px]">
        인천공항 공식 주차대행과 에어픽 입점 업체 중 가장 낮은 요금을 나란히 놓았어요.
      </p>

      {tabs.length > 1 ? (
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-full bg-[#f4f5f7] p-1" role="tablist" aria-label="보관 방식">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active[0] === key}
              onClick={() => setLot(key)}
              className={
                active[0] === key
                  ? 'rounded-full bg-[#0f1a2e] py-2 text-[14px] font-bold text-white'
                  : 'rounded-full py-2 text-[14px] font-semibold text-[#0f1a2e]/55'
              }
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}

      <table className="mt-3 w-full border-collapse text-[14px] md:text-[15px]">
        <thead>
          <tr className="border-b border-[#0f1a2e]/10 text-left text-[12px] font-semibold text-[#0f1a2e]/45 md:text-[13px]">
            <th scope="col" className="py-2 pr-2 font-semibold">일정</th>
            <th scope="col" className="py-2 pr-2 font-semibold">공항 공식</th>
            <th scope="col" className="py-2 pr-2 font-semibold">에어픽 입점 업체</th>
            <th scope="col" className="py-2 text-right font-semibold">차이</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.days} className="border-b border-[#0f1a2e]/6 last:border-0">
              <th scope="row" className="py-3 pr-2 text-left font-bold text-[#0f1a2e]">{r.days}일</th>
              <td className="py-3 pr-2 tabular-nums font-medium text-[#0f1a2e]/50">{won(r.official)}</td>
              <td className="py-3 pr-2 tabular-nums font-bold text-[#0f1a2e]">{won(r.partner!)}</td>
              <td className="py-3 text-right">
                <span className="whitespace-nowrap tabular-nums text-[13px] font-extrabold text-[#e8590c] md:text-[15px]">
                  {won(r.diff)} 저렴
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="mt-3 break-keep text-[12px] font-medium leading-relaxed text-[#0f1a2e]/45">
        공식은 주차대행 서비스요금 {won(AIRPORT_OFFICIAL_VALET.valetFeeWon)}(일반차량)에{' '}
        {active[0] === 'indoor'
          ? `단기주차장 하루 최대 ${won(AIRPORT_OFFICIAL_VALET.indoorDailyWon)}`
          : `장기주차장 하루 최대 ${won(AIRPORT_OFFICIAL_VALET.outdoorDailyWon)}`}
        을 날짜 수만큼 더한 금액이에요. 입점 업체는 1터미널 최저 요금이고 야간 할증은 빠져 있어요. 공항 요금{' '}
        {dot(AIRPORT_OFFICIAL_VALET.asOf)} 확인.
      </p>
    </section>
  );
}
