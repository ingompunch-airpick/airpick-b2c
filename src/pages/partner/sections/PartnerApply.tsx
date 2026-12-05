import { useState, type FormEvent } from 'react';
import { Button, Card, Container, FadeIn, Section, SectionTitle } from '../../../design-system';
import { COMPANY_LEGAL } from '../../../constants/companyLegal';
import { trackCtaClick, trackOutboundClick } from '../../../lib/analytics';
import { buildTelHref, formatPhoneDisplay } from '../../../utils/contact';

type Status = 'idle' | 'loading' | 'ok' | 'error';

/** /verified/ 기준과 같은 순서 */
const APPLY_STEPS = [
  '입점 상담 신청',
  '서류 확인 (사업자·보험)',
  '현장 확인 (주차장·CCTV)',
  '업체 계정 발급 · 비교 노출 시작',
] as const;

/** 업체명이 없는 신규 창업 신청 — 서버는 업체명을 필수로 받으므로 이 값으로 보낸다 */
const NEW_BUSINESS_LABEL = '신규 창업 (업체명 미정)';

function digitsPhone(v: string): string {
  return v.replace(/\D/g, '');
}

export function PartnerApply() {
  const [companyName, setCompanyName] = useState('');
  const [isNewBusiness, setIsNewBusiness] = useState(false);
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [memo, setMemo] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus('loading');
    setErrorMsg('');
    trackCtaClick('partner_apply_submit', 'partner');

    try {
      const res = await fetch('/api/partner-application', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: isNewBusiness ? NEW_BUSINESS_LABEL : companyName.trim(),
          contactName: contactName.trim(),
          phone: digitsPhone(phone),
          memo: memo.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setStatus('error');
        setErrorMsg(
          data.error === 'invalid_phone'
            ? '연락처를 확인해 주세요.'
            : data.error === 'missing_fields'
              ? '필수 항목을 모두 입력해 주세요.'
              : '잠시 후 다시 시도해 주세요.'
        );
        return;
      }
      setStatus('ok');
      setCompanyName('');
      setIsNewBusiness(false);
      setContactName('');
      setPhone('');
      setMemo('');
    } catch {
      setStatus('error');
      setErrorMsg('네트워크 오류입니다. 전화·카카오로도 문의할 수 있습니다.');
    }
  }

  const tel = buildTelHref(COMPANY_LEGAL.phone) ?? `tel:${COMPANY_LEGAL.phone}`;

  return (
    <Section id="apply" tone="sub">
      <Container>
        <SectionTitle
          align="center"
          className="mb-12"
          title={
            <>
              광고를 계속 사실 건가요?
              <br />
              아니면 플랫폼에 먼저 올라오실 건가요?
            </>
          }
          description="사업자·보험·주차장·CCTV 기준에 못 미치는 업체는 입점할 수 없습니다. 기준을 갖췄다면, 먼저 입점할수록 더 좋은 조건으로 함께 성장합니다. 상담은 무료입니다."
        />

        <div className="mx-auto grid max-w-4xl gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <FadeIn>
            <Card>
              {status === 'ok' ? (
                <div className="py-8 text-center">
                  <p className="text-lg font-bold text-mkt-ink">신청이 접수되었습니다.</p>
                  <p className="mt-2 text-sm text-mkt-muted">
                    영업일 기준 순차로 연락드립니다.
                  </p>
                  <Button className="mt-6" type="button" onClick={() => setStatus('idle')}>
                    추가 신청
                  </Button>
                </div>
              ) : (
                <form onSubmit={onSubmit} className="space-y-4">
                  <div>
                    <Field
                      label="업체명"
                      required={!isNewBusiness}
                      disabled={isNewBusiness}
                      value={isNewBusiness ? '' : companyName}
                      onChange={setCompanyName}
                      placeholder={isNewBusiness ? '신규 창업 · 업체명 미정' : '예: ○○주차대행'}
                    />
                    <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm text-mkt-muted">
                      <input
                        type="checkbox"
                        checked={isNewBusiness}
                        onChange={(e) => setIsNewBusiness(e.target.checked)}
                        className="size-4 accent-mkt-brand"
                      />
                      아직 업체명이 없어요 (신규 창업 준비 중)
                    </label>
                  </div>
                  <Field
                    label="담당자명"
                    required
                    value={contactName}
                    onChange={setContactName}
                    placeholder="홍길동"
                  />
                  <Field
                    label="연락처"
                    required
                    value={phone}
                    onChange={setPhone}
                    placeholder="01012345678"
                    inputMode="tel"
                  />
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold text-mkt-ink">
                      메모 (선택)
                    </span>
                    <textarea
                      value={memo}
                      onChange={(e) => setMemo(e.target.value)}
                      rows={3}
                      className="w-full rounded-2xl border border-mkt-border bg-white px-4 py-3 text-sm text-mkt-ink outline-none transition focus:border-mkt-brand"
                      placeholder="터미널, 실내/야외, 희망 일정 등"
                    />
                  </label>
                  {status === 'error' ? (
                    <p className="text-sm font-medium text-red-600" role="alert">
                      {errorMsg}
                    </p>
                  ) : null}
                  <Button type="submit" className="w-full" disabled={status === 'loading'}>
                    {status === 'loading' ? '전송 중…' : '무료 입점 상담 신청'}
                  </Button>
                </form>
              )}
            </Card>
          </FadeIn>

          <FadeIn delay={0.1} className="flex flex-col gap-4">
            <Card className="flex flex-1 flex-col gap-4">
              <p className="text-sm font-semibold text-mkt-ink">입점 절차</p>
              <ol className="space-y-2 text-sm text-mkt-muted">
                {APPLY_STEPS.map((step, i) => (
                  <li key={step} className="flex gap-2">
                    <span className="font-bold text-mkt-brand">{i + 1}</span>
                    {step}
                  </li>
                ))}
              </ol>
              <p className="mt-2 border-t border-mkt-border pt-4 text-sm font-semibold text-mkt-ink">
                바로 연락
              </p>
              <Button
                href={tel}
                variant="secondary"
                className="w-full"
                onClick={() =>
                  trackOutboundClick({
                    category: 'phone',
                    destination: COMPANY_LEGAL.phone,
                    itemName: '파트너 전화 문의',
                  })
                }
              >
                전화 문의
              </Button>
              <Button
                href={COMPANY_LEGAL.kakaoChatUrl}
                variant="secondary"
                className="w-full"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackCtaClick('partner_kakao', 'partner')}
              >
                카카오 문의
              </Button>
              <Button
                href={`mailto:${COMPANY_LEGAL.email}?subject=${encodeURIComponent('에어픽 입점·제휴 문의')}`}
                variant="secondary"
                className="w-full"
                onClick={() => trackCtaClick('partner_email', 'partner')}
              >
                이메일 문의
              </Button>
              <p className="text-xs leading-relaxed text-mkt-muted">
                고객센터 {COMPANY_LEGAL.supportHours} ·{' '}
                {formatPhoneDisplay(COMPANY_LEGAL.phone)}
              </p>
            </Card>
            <p className="text-center text-xs text-mkt-muted">
              이미 입점한 업체는{' '}
              <a
                href="/join/badge/"
                className="font-semibold text-mkt-brand underline-offset-2 hover:underline"
              >
                입점사 자료실
              </a>
              을 이용해 주세요.
            </p>
          </FadeIn>
        </div>
      </Container>
    </Section>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  required,
  disabled,
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-mkt-ink">
        {label}
        {required ? <span className="text-mkt-brand"> *</span> : null}
      </span>
      <input
        required={required}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        inputMode={inputMode}
        className="w-full rounded-2xl border border-mkt-border bg-white px-4 py-3 text-sm text-mkt-ink outline-none transition focus:border-mkt-brand disabled:cursor-not-allowed disabled:bg-mkt-border/30"
      />
    </label>
  );
}
