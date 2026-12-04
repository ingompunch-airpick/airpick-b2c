import * as PortOne from '@portone/browser-sdk/v2';
import { APP_CONFIG } from '../constants/appConfig';

/** 결제 채널: 포트원 → 토스페이먼츠만 (이니시스·KPN 폐기) */
const DEFAULT_ORDER_NAME = '에어픽 공항주차 예약';

/**
 * 지금 모드에 맞는 채널 키 — live 면 실연동 채널, 그 밖엔 테스트 채널.
 * 실연동 키를 미리 넣어 둬도 paymentMode 를 live 로 바꾸기 전엔 쓰지 않는다(시험 결제로 진짜 돈이 빠지지 않게).
 */
function modeChannelKey(): string {
  const key =
    APP_CONFIG.paymentMode === 'live'
      ? import.meta.env.VITE_PORTONE_CHANNEL_KEY_TOSS_LIVE
      : import.meta.env.VITE_PORTONE_CHANNEL_KEY_TOSS;
  return key?.trim() ?? '';
}

export function isPortoneEnabled(): boolean {
  if (import.meta.env.VITE_PORTONE_ENABLED !== 'true') return false;
  return Boolean(import.meta.env.VITE_PORTONE_STORE_ID?.trim() && modeChannelKey());
}

function channelKey(): string {
  const trimmed = modeChannelKey();
  if (!trimmed) throw new Error('PortOne 채널키가 없습니다.');
  return trimmed;
}

function storeId(): string {
  const id = import.meta.env.VITE_PORTONE_STORE_ID?.trim() ?? '';
  if (!id) throw new Error('PortOne storeId가 없습니다.');
  return id;
}

/** 결제창 구매자 이메일 — 회원 이메일이 없으면 플레이스홀더 */
export function portoneCustomerEmail(opts: {
  memberEmail?: string | null;
  phone: string;
}): string | undefined {
  // 토스 결제창은 이메일이 선택 항목 — 실제 회원 이메일만 넘긴다 (가짜 주소 채우지 않음)
  const fromMember = opts.memberEmail?.trim();
  if (fromMember && fromMember.includes('@')) return fromMember;
  return undefined;
}

/** paymentId는 영문·숫자만 (PG 공통으로 안전한 형태) */
export function newPortonePaymentId(): string {
  return `order${Date.now()}${Math.random().toString(36).slice(2, 10)}`;
}

export function paymentCompleteUrl(paymentId: string): string {
  const url = new URL('/payment/complete', window.location.origin);
  url.searchParams.set('paymentId', paymentId);
  return url.toString();
}

/**
 * TODO(온라인 결제): 상품 결제는 `/pay/{reservationId}` 예약별 고유 URL.
 * (현재 `/payment/complete` 는 PG 심사용이며 예약 점유·실패 시 자동취소 금지 원칙과 별개.)
 */

export async function requestPortoneCardPayment(opts: {
  totalAmount: number;
  /** 실결제: 서버가 만든 결제번호 (없으면 심사용으로 새로 만든다) */
  paymentId?: string;
  /** 결제창·카드 명세에 보이는 상품명 */
  orderName?: string;
  /** 결제창 열기 직전(모바일 리다이렉트 대비 요약 저장용) */
  onBeforeRequest?: (paymentId: string) => void;
  fullName: string;
  phoneNumber: string;
  email?: string;
}): Promise<{ paymentId: string }> {
  const amount = Math.round(Number(opts.totalAmount) || 0);
  if (amount <= 0) throw new Error('결제 금액이 올바르지 않습니다.');

  const paymentId = opts.paymentId?.trim() || newPortonePaymentId();
  const redirectUrl = paymentCompleteUrl(paymentId);
  opts.onBeforeRequest?.(paymentId);

  const response = await PortOne.requestPayment({
    storeId: storeId(),
    channelKey: channelKey(),
    paymentId,
    orderName: opts.orderName?.trim() || DEFAULT_ORDER_NAME,
    totalAmount: amount,
    currency: 'CURRENCY_KRW',
    payMethod: 'CARD',
    redirectUrl,
    customer: {
      fullName: opts.fullName.trim(),
      phoneNumber: opts.phoneNumber.trim(),
      ...(opts.email?.trim() ? { email: opts.email.trim() } : {}),
    },
  });

  if (response && typeof response === 'object' && 'code' in response && response.code != null) {
    const message =
      'message' in response && typeof response.message === 'string' && response.message
        ? response.message
        : '결제에 실패했습니다.';
    throw new Error(message);
  }

  return { paymentId };
}
