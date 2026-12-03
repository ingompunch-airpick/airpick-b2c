import type { ServiceStandardRow, ServiceStandardView } from '../utils/serviceStandard';

function formatYmd(ymd: string): string {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[1]}.${m[2]}.${m[3]}` : '';
}

function Row({ row }: { row: ServiceStandardRow }) {
  return (
    <div className="text-sm">
      <p className="text-[13px] font-semibold leading-relaxed text-muted">{row.label}</p>
      <div className="mt-0.5 min-w-0 space-y-0.5">
        {row.choices.map((c) => (
          <p key={c} className="font-bold leading-relaxed text-ink">
            · {c}
          </p>
        ))}
        {row.text ? (
          <p className="whitespace-pre-line font-medium leading-relaxed text-ink break-words">{row.text}</p>
        ) : null}
      </div>
    </div>
  );
}

function Block({ title, rows }: { title: string; rows: ServiceStandardRow[] }) {
  if (rows.length === 0) return null;
  return (
    <section className="mt-4 space-y-3 rounded-2xl bg-sky-bg p-4 ring-1 ring-sky-border/60">
      <p className="text-[13px] font-bold text-brand">{title}</p>
      {rows.map((r) => (
        <Row key={r.key} row={r} />
      ))}
    </section>
  );
}

/** 업체 상세 — 입점 때 업체가 직접 쓴 서비스 기준표 (업체 제공 정보) */
export default function CompanyServiceStandard({ view }: { view: ServiceStandardView }) {
  const updated = formatYmd(view.updatedOn);
  return (
    <div>
      <Block title="맡기고 찾는 법" rows={view.how} />
      {view.caution ? (
        <section className="mt-4 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
          <p className="text-[13px] font-bold text-amber-800">{view.caution.label}</p>
          <p className="mt-1.5 whitespace-pre-line text-sm font-medium leading-relaxed text-ink break-words">
            {view.caution.text}
          </p>
        </section>
      ) : null}
      <Block title="차량·서비스" rows={view.car} />
      <Block title="업체 소개" rows={view.intro} />
      <p className="mt-2 text-[12px] font-medium leading-relaxed text-muted">
        업체가 직접 작성한 정보예요{updated ? ` · ${updated} 기준` : ''}. 현장 사정에 따라 다를 수 있으니 궁금한 점은
        업체에 확인해 주세요.
      </p>
    </div>
  );
}
