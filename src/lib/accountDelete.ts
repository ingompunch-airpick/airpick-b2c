import { getApp } from 'firebase/app';
import { getFunctions, httpsCallable } from 'firebase/functions';

/**
 * 카카오 회원 탈퇴 (B2B Functions deleteMyAccount, asia-northeast3).
 * 진행 중인 예약이 있으면 서버가 막고 그 이유를 돌려준다.
 */
export async function deleteMyAccount(): Promise<void> {
  const call = httpsCallable<Record<string, never>, { ok: boolean }>(
    getFunctions(getApp(), 'asia-northeast3'),
    'deleteMyAccount'
  );
  try {
    await call({});
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    // 서버 문구(한국어)는 그대로, 그 밖의 오류는 쉬운 말로
    if (/[가-힣]/.test(message)) throw new Error(message.replace(/^.*?:\s*/, ''));
    throw new Error('탈퇴를 마치지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
}
