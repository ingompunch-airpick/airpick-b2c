import { ChevronLeft, Shield } from 'lucide-react';
import type { ReactNode } from 'react';
import { COMPANY_LEGAL } from '../constants/companyLegal';
import { ESIM_TAB_LABEL } from '../constants/marketing';
import { formatPhoneDisplay } from '../utils/contact';

const COLLECTED_ITEMS = [
  '성함, 휴대폰번호, 차량기종, 차량번호',
  '예약 비밀번호(4자리, 예약 조회·취소 확인용)',
  '입·출국 일시, 터미널, 항공편 정보(입력 시)',
  '여행지, 요청사항(입력 시)',
  '입고 사진·주차 위치(입점업체가 올린 차량 보관 기록)',
  '카카오 회원: 회원 식별자, 닉네임, 저장한 이름·휴대폰번호·차량 정보, 광고 수신 동의 여부',
  '포인트 잔액과 적립·사용·회수 내역(카카오 회원)',
  '후기: 별점, 글, 사진(작성 시 · 이름과 차량번호는 일부를 가려 공개)',
  '서비스 이용 기록, 접속 로그, 쿠키, 화면 이용 기록(자동 수집될 수 있음 · Google Analytics, OpenAI 광고 측정 픽셀, 2026-12-04부터 Microsoft Clarity — 이름·연락처·차량번호는 가림)',
];

export default function PrivacyPolicyPage({ onBack }: { onBack: () => void }) {
  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-sky-bg">
      <header className="flex shrink-0 items-center gap-2 border-b border-sky-border/80 bg-sky-bg/95 px-2 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-md">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-0.5 rounded-full py-2 pl-1 pr-3 text-[15px] font-semibold text-[#0f1a2e]"
          aria-label="뒤로"
        >
          <ChevronLeft size={22} strokeWidth={2.25} />
          뒤로
        </button>
        <h1 className="text-base font-bold text-ink">개인정보처리방침</h1>
      </header>

      <div className="mx-auto w-full max-w-lg flex-1 overflow-y-auto px-4 pt-5 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <section className="rounded-3xl bg-gradient-to-br from-sky-tint to-sky-soft p-5 shadow-[0_4px_16px_rgba(49,130,246,0.1)]">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/15">
              <Shield size={20} className="text-brand" strokeWidth={2} />
            </div>
            <div>
              <p className="text-[13px] font-bold text-brand">{COMPANY_LEGAL.serviceName}</p>
              <p className="text-sm font-bold text-ink">개인정보 처리방침</p>
            </div>
          </div>
          <p className="mt-3 text-[13px] font-medium leading-relaxed text-muted">
            {COMPANY_LEGAL.name}(이하 &quot;회사&quot;)는 {COMPANY_LEGAL.serviceName} 서비스 이용과 관련하여
            개인정보보호법에 따라 이용자의 개인정보를 보호하고 이와 관련한 고충을 신속히 처리하기 위해
            다음과 같이 개인정보 처리방침을 수립·공개합니다.
          </p>
        </section>

        <PolicySection title="1. 개인정보의 처리 목적">
          회사는 다음 목적을 위해 개인정보를 처리합니다.
          <ul className="mt-2 list-disc space-y-1 pl-4">
            <li>주차대행 예약 접수·조회·취소 및 제휴 업체 연동</li>
            <li>입고 사진·주차 위치 등 차량 보관 기록 제공</li>
            <li>포인트 적립·사용 관리, 이용 후기 게시 및 업체 별점 집계</li>
            <li>고객 상담, 문의·민원 처리</li>
            <li>서비스 개선, 부정 이용 방지, 법령상 의무 이행</li>
            <li>광고성 정보 전송(동의한 경우에 한함): 할인·이벤트 안내</li>
          </ul>
        </PolicySection>

        <PolicySection title="2. 수집하는 개인정보 항목">
          <ul className="list-disc space-y-1 pl-4">
            {COLLECTED_ITEMS.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </PolicySection>

        <PolicySection title="3. 보유 및 이용 기간">
          원칙적으로 개인정보 처리 목적이 달성되면 지체 없이 파기합니다. 다만 관계 법령에 따라 보존할
          필요가 있는 경우 해당 기간 동안 보관합니다. 예: 계약·청약철회 기록 5년, 대금 결제 및 재화
          공급 기록 5년, 소비자 불만·분쟁 처리 기록 3년(전자상거래법), 접속 기록 3개월(통신비밀보호법).
          광고성 정보 수신 동의 정보: 동의 철회 또는 회원 탈퇴 시까지. 가입 쿠폰을 사용한 회원이 탈퇴하면
          쿠폰 중복 지급을 막기 위해 카카오 회원번호·휴대전화번호를 되돌릴 수 없게 변환한 값(해시)만 탈퇴 후
          1년간 보관합니다. 입고 사진은 출고 후 14일이 지나면 삭제합니다. 회원 정보와 포인트 잔액·내역은
          탈퇴 시 파기하며 남은 포인트는 소멸합니다. 후기는 작성자가 삭제를 요청할 때까지 이름을 가린 채
          게시합니다.
        </PolicySection>

        <PolicySection title="4. 개인정보의 제3자 제공">
          주차대행 예약의 이행을 위해 이용자가 선택한 <strong className="font-bold text-ink">입점 제휴
          업체</strong>에 예약에 필요한 정보(이름, 휴대전화번호, 차량번호, 차종, 출국·귀국 일시,
          항공편 정보 등)가 제공될 수 있습니다. {ESIM_TAB_LABEL} 비교의 경우 제휴사 사이트로 이동하여
          별도로 처리됩니다.
        </PolicySection>

        <PolicySection title="5. 결제 정보 · 처리 위탁">
          결제 처리·취소·환불은 토스페이먼츠 주식회사에, 결제 연동은 포트원(PortOne)에 위탁하며, 카드번호 등은 PG사가 처리하고
          회사는 저장하지 않습니다. 예약 알림은 네이버 클라우드에 위탁합니다. Firestore·손님용
          Functions는 Firebase asia-northeast3(서울)을 쓰고, 카카오·익명 로그인은 Firebase
          Authentication(Google LLC, 해외 처리 가능)을 사용합니다. 「항공권·일정표 사진으로
          채우기」(선택)는 Google LLC Vertex AI(일본 도쿄)에서 항공편만 읽고, 올린 파일은 저장하지
          않습니다. 국외이전 상세는
          <a href="/privacy/" className="text-brand underline-offset-2 hover:underline">
            개인정보처리방침
          </a>
          정적 페이지를 따릅니다.
        </PolicySection>

        <PolicySection title="6. 개인정보 보호책임자">
          <dl className="mt-2 space-y-1">
            <div className="flex gap-2">
              <dt className="shrink-0 text-muted">성명</dt>
              <dd>{COMPANY_LEGAL.privacyOfficer}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="shrink-0 text-muted">이메일</dt>
              <dd>{COMPANY_LEGAL.email}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="shrink-0 text-muted">전화</dt>
              <dd>{formatPhoneDisplay(COMPANY_LEGAL.phone)}</dd>
            </div>
          </dl>
        </PolicySection>

        <PolicySection title="7. 사업자 정보">
          <dl className="mt-2 space-y-1">
            <div className="flex gap-2">
              <dt className="shrink-0 text-muted">상호</dt>
              <dd>{COMPANY_LEGAL.name}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="shrink-0 text-muted">대표</dt>
              <dd>{COMPANY_LEGAL.representative}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="shrink-0 text-muted">사업자등록번호</dt>
              <dd>{COMPANY_LEGAL.registrationNumber}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="shrink-0 text-muted">주소</dt>
              <dd>{COMPANY_LEGAL.address}</dd>
            </div>
          </dl>
        </PolicySection>

        <p className="mt-6 text-[13px] font-medium text-muted-light">
          시행일: {COMPANY_LEGAL.policyEffectiveDate}
        </p>
        <p className="mt-2 text-[13px] font-medium text-muted-light">
          <a href="/terms/" className="text-brand underline-offset-2 hover:underline">
            이용약관
          </a>
          {' · '}
          <a href="/refund/" className="text-brand underline-offset-2 hover:underline">
            취소·환불 정책
          </a>
          {' · '}
          <a href="/pricing/" className="text-brand underline-offset-2 hover:underline">
            요금 안내
          </a>
        </p>
      </div>
    </div>
  );
}

function PolicySection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5 rounded-2xl bg-sky-soft px-4 py-3.5 ring-1 ring-sky-border/60">
      <h2 className="text-sm font-bold text-ink">{title}</h2>
      <div className="mt-2 text-[13px] font-medium leading-relaxed text-muted">{children}</div>
    </section>
  );
}
