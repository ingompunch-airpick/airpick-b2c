import { Check, ChevronRight } from 'lucide-react';
import { AIRPICK_CARE } from '../../constants/marketing';

/**
 * 홈 · 일반 사설 vs 에어픽 입점 업체 — 업체 홈(airpick-partner-homepage PrivateCompare)과 같은 표·같은 문구.
 * 오른쪽 칸만 「에어픽 입점 업체」. 입점 업체 전체에 공통으로 확인된 항목만 쓴다(안심케어 문구와 같은 범위).
 */
const ROWS: { label: string; general: string; partner: string }[] = [
  { label: '사업자 등록', general: '제3자 검증 X', partner: '사업자등록증 확인' },
  { label: '주차대행 보험', general: '제3자 검증 X', partner: '보험 가입 확인' },
  { label: '차 보관 장소', general: '제3자 검증 X', partner: '등록 주차장 주소 공개' },
  { label: '주차장 CCTV', general: '제3자 검증 X', partner: '에어픽 현장 확인' },
  { label: '입점 뒤 현장 재확인', general: '제3자 검증 X', partner: '6개월마다' },
  { label: '맡긴 뒤 내 차 상태', general: '업체마다 다름', partner: '입고 사진·주차 위치 공개' },
  { label: '요금', general: '현장 추가금 가능', partner: '홈페이지에 미리 공개' },
];

export default function HomePrivateCompare() {
  return (
    <section
      aria-labelledby="home-private-title"
      className="rounded-[28px] bg-white p-4 shadow-[0_12px_40px_rgba(15,26,46,0.06)] ring-1 ring-[#0f1a2e]/6 md:p-6"
    >
      <h2 id="home-private-title" className="text-[17px] font-bold text-[#0f1a2e] md:text-[19px]">
        일반 사설과 무엇이 다른가요?
      </h2>
      <p className="mt-1 break-keep text-[13px] font-medium leading-snug text-[#0f1a2e]/55 md:text-[14px]">
        에어픽 입점 업체도 공항이 지정한 공식 업체가 아닌 사설 주차대행이에요. 대신 에어픽이 아래 항목을 직접 확인했어요.
      </p>

      <div className="mt-4 overflow-hidden rounded-2xl ring-1 ring-[#0f1a2e]/8">
        <table className="w-full border-collapse text-[14px] md:text-[15px]">
          <thead>
            <tr className="border-b border-[#0f1a2e]/10 bg-[#f4f5f7] text-left text-[12px] md:text-[13px]">
              <th scope="col" className="w-[27%] px-3 py-2.5 font-semibold text-[#0f1a2e]/45">항목</th>
              <th scope="col" className="w-[29%] px-1 py-2.5 font-semibold leading-snug text-[#0f1a2e]/45">일반 사설 주차대행</th>
              <th scope="col" className="px-3 py-2.5 font-bold text-[#0f1a2e]">에어픽 입점 업체</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.label} className="border-b border-[#0f1a2e]/6 align-top last:border-0">
                <th scope="row" className="break-keep px-3 py-3 text-left font-semibold text-[#0f1a2e]/65">{row.label}</th>
                <td className="break-keep px-1 py-3 text-[12.5px] text-[#0f1a2e]/40 md:text-[15px]"><span className="whitespace-nowrap">{row.general}</span></td>
                <td className="px-3 py-3">
                  <span className="inline-flex items-start gap-1.5 break-keep font-bold text-[#0f1a2e]">
                    <Check size={16} strokeWidth={2.6} className="mt-[3px] shrink-0 text-[#c9a962]" aria-hidden />
                    <span>{row.partner}</span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <a
        href={AIRPICK_CARE.href}
        className="mt-4 inline-flex items-center gap-1 rounded-full bg-[#f4f5f7] px-4 py-2 text-[14px] font-bold text-[#0f1a2e] hover:bg-[#eceef1]"
      >
        업체 확인 기준 자세히 보기 <ChevronRight size={16} aria-hidden />
      </a>
    </section>
  );
}
