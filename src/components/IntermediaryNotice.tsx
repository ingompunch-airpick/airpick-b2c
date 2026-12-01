/**
 * 통신판매중개자 고지 — 예약 창·예약 확인(청약 확인) 화면.
 * 전자상거래법 제20조 제1항: 초기 화면 + 청약 확인 절차에 소비자가 알기 쉽게.
 * 글씨는 업체명(14px bold)보다 작지 않게 둔다.
 */
type Props = { providerName: string; className?: string };

/** 받침 있으면 「이」, 없으면 「가」 (영문·숫자로 끝나면 「가」) */
function subjectParticle(word: string): string {
  const code = word.charCodeAt(word.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return '가';
  return (code - 0xac00) % 28 === 0 ? '가' : '이';
}

export default function IntermediaryNotice({ providerName, className }: Props) {
  const name = providerName.trim() || '입점업체';
  return (
    <div
      role="note"
      aria-label="거래 당사자 안내"
      className={`rounded-2xl bg-[#f4f5f7] px-4 py-3 ring-1 ring-[#0f1a2e]/8 ${className ?? ''}`}
    >
      <p className="text-[14px] font-bold leading-snug text-ink">
        계약 당사자: 손님 ↔ {name} · 에어픽은 예약 중개
      </p>
      <p className="mt-1 text-[14px] font-medium leading-relaxed text-[#0f1a2e]/80">
        에어픽은 통신판매중개자로서 예약을 중개하며 주차대행 계약의 당사자가 아닙니다. 차량 인수·보관·인도와
        사고 배상은 {name}
        {subjectParticle(name)} 책임집니다. (에어픽의 고의·과실과 법령상 책임은 제외)
      </p>
    </div>
  );
}
