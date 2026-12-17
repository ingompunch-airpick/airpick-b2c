import { COMPANY_LEGAL } from '../constants/companyLegal';
import { buildTelHref, formatPhoneDisplay } from '../utils/contact';

/** 업체 목록을 못 불러왔을 때 — 회색 뼈대 화면에 멈춰 있지 않게 알리고 다시 시도하게 한다 */
export default function CompaniesLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mx-auto max-w-lg px-4 pb-[calc(8rem+env(safe-area-inset-bottom))] pt-10" role="alert">
      <div className="rounded-[28px] bg-white p-6 text-center shadow-[0_12px_40px_rgba(15,26,46,0.08)] ring-1 ring-[#0f1a2e]/6">
        <p className="text-[18px] font-bold text-[#0f1a2e]">업체 목록을 불러오지 못했어요</p>
        <p className="mt-2 text-[15px] font-medium leading-relaxed text-[#0f1a2e]/70">
          인터넷 연결을 확인한 뒤 다시 시도해 주세요.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 w-full rounded-xl bg-brand py-3.5 text-[16px] font-bold text-white transition-colors hover:bg-brand-dark"
        >
          다시 시도
        </button>
        <p className="mt-4 text-[13px] font-medium leading-relaxed text-[#0f1a2e]/60">
          계속 안 되면 고객센터{' '}
          <a href={buildTelHref(COMPANY_LEGAL.phone)} className="font-bold underline underline-offset-2">
            {formatPhoneDisplay(COMPANY_LEGAL.phone)}
          </a>
          {' '}({COMPANY_LEGAL.supportHours})로 연락해 주세요.
        </p>
      </div>
    </div>
  );
}
