import { ExternalLink, ShieldCheck } from 'lucide-react';
import { INSURANCE_DISCLAIMER } from '../utils/insurance';
import { cn } from '../utils/cn';

export default function InsuranceCoverageCard({
  summary,
  detail,
  coverageLimitText,
  certificateUrl,
  verifiedOn,
  className,
}: {
  /** 에어픽(본사)이 보험을 확인한 날짜 — 없으면 「업체 제공 정보」 */
  verifiedOn?: string;
  summary: string;
  detail?: string;
  coverageLimitText?: string;
  certificateUrl?: string;
  className?: string;
}) {
  const cert = certificateUrl?.trim();
  const limitText = coverageLimitText?.trim();

  return (
    <section
      className={cn(
        'overflow-hidden rounded-2xl bg-sky-bg p-3.5 ring-1 ring-sky-border/60',
        className
      )}
      aria-label={verifiedOn ? '보험 가입 확인' : '가입 보험'}
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500">
          <ShieldCheck size={18} className="text-white" strokeWidth={2.5} aria-hidden />
        </div>
        <div className="min-w-0 flex-1 pt-0.5">
          <p className="text-sm font-bold leading-tight text-ink">
            {verifiedOn ? '보험 가입 확인' : '가입 보험'}
            <span className="ml-1 text-[12px] font-semibold text-muted">
              {verifiedOn ? `· 에어픽 확인 ${verifiedOn.replace(/-/g, '.')}` : '· 업체 제공 정보'}
            </span>
          </p>
          <p className="mt-1 text-[14px] font-bold leading-snug text-ink">{summary}</p>
          {detail ? (
            <p className="mt-0.5 text-[13px] font-semibold text-muted">{detail}</p>
          ) : null}
          {limitText ? (
            <p className="mt-1 text-[13px] font-semibold leading-snug text-ink">{limitText}</p>
          ) : null}
        </div>
      </div>

      <div className="mt-2.5 rounded-lg bg-white/80 px-3 py-2 ring-1 ring-sky-border/50">
        <p className="text-[13px] font-medium leading-relaxed text-muted">
          사고 발생 시{' '}
          <span className="font-bold text-ink">{summary}</span> 보장 적용 · {INSURANCE_DISCLAIMER}
        </p>
      </div>

      {cert ? (
        <a
          href={cert}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2.5 flex items-center justify-center gap-1.5 rounded-xl bg-white py-2.5 text-[13px] font-bold text-brand ring-1 ring-sky-border/70 transition-colors hover:bg-sky-soft"
        >
          <ExternalLink size={14} strokeWidth={2.25} />
          보험증권 보기
        </a>
      ) : null}
    </section>
  );
}
