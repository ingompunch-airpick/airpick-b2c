import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import type { SocialProfile } from './socialAuth';
import {
  isSavedBookerName,
  MEMBER_PLACEHOLDER_NAME,
  memberHasFrequentInfo,
  readMember,
  saveMember,
  usableKakaoNickname,
  type MemberSession,
} from './memberSession';

/** 로컬 순서 먼저, 서버 이어 붙이고 중복 제거. 최대 20개. */
function mergeReservationIds(
  local: string[] | undefined,
  server: string[] | undefined
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of [...(local ?? []), ...(server ?? [])]) {
    const id = String(raw);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= 20) break;
  }
  return out;
}

function serverReservationIds(data: Record<string, unknown> | undefined): string[] {
  if (!data || !Array.isArray(data.reservationIds)) return [];
  return data.reservationIds.map(String);
}

/** 카카오 닉네임·사진은 표시용으로만 붙인다. 예약자명은 기존에 저장한 값이나 손님이 적은 값만 남긴다. */
export function memberFromKakaoProfile(
  profile: SocialProfile,
  existing: MemberSession | null,
  booker?: { name?: string; phone?: string; carNumber?: string; carModel?: string }
): MemberSession {
  const nickname = usableKakaoNickname(profile.name) || existing?.nickname || '';
  const photoUrl = profile.photoUrl || existing?.photoUrl || '';
  const keep = Boolean(existing && memberHasFrequentInfo(existing));
  const typedName = (booker?.name ?? '').trim();
  const name = isSavedBookerName(typedName)
    ? typedName
    : keep && existing && isSavedBookerName(existing.name)
      ? existing.name.trim()
      : MEMBER_PLACEHOLDER_NAME;
  const incomingPhone = (booker?.phone ?? '').trim();
  const phone =
    incomingPhone.replace(/\D/g, '').length >= 10
      ? incomingPhone
      : keep
        ? (existing?.phone ?? '')
        : '';
  const incomingCar = (booker?.carNumber ?? '').trim();
  const carNumber = incomingCar || (keep ? (existing?.carNumber ?? '') : '');
  const incomingModel = (booker?.carModel ?? '').trim();
  const carModel = incomingModel || (keep ? (existing?.carModel ?? '') : '');
  const typedSaved = isSavedBookerName(typedName) && incomingPhone.replace(/\D/g, '').length >= 10;
  return {
    name,
    phone,
    carModel,
    carNumber,
    reservationIds: existing?.reservationIds ?? [],
    provider: 'kakao',
    uid: profile.uid || existing?.uid,
    createdAt: existing?.createdAt,
    marketingOptIn: existing?.marketingOptIn === true,
    nickname: nickname || undefined,
    photoUrl: photoUrl || undefined,
    frequentSaved: typedSaved ? true : keep ? existing?.frequentSaved !== false : false,
    signupCouponUsed: existing?.signupCouponUsed === true ? true : undefined,
  };
}

function bookerSessionFromAccount(uid: string, data: Record<string, unknown>): MemberSession | null {
  if (data.uid !== uid || data.provider !== 'kakao') return null;
  const name = typeof data.name === 'string' ? data.name : '';
  const phone = typeof data.phone === 'string' ? data.phone : '';
  const carNumber = typeof data.carNumber === 'string' ? data.carNumber : '';
  const carModel = typeof data.carModel === 'string' ? data.carModel : '';
  const hasBooker =
    isSavedBookerName(name) ||
    phone.replace(/\D/g, '').length >= 10 ||
    Boolean(carNumber.trim()) ||
    Boolean(carModel.trim());
  if (!hasBooker) return null;
  return {
    name: name || MEMBER_PLACEHOLDER_NAME,
    phone,
    carModel,
    carNumber,
    reservationIds: Array.isArray(data.reservationIds) ? data.reservationIds.map(String).slice(0, 20) : [],
    provider: 'kakao',
    uid,
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : undefined,
    marketingOptIn: data.marketingOptIn === true,
    frequentSaved: true,
    signupCouponUsed: data.signupCouponUsed === true ? true : undefined,
  };
}

/** 로그아웃으로 브라우저 저장이 지워져도, 계정에 적어 둔 예약 정보를 다시 붙인다. */
export async function rememberedKakaoMember(
  uid: string,
  local: MemberSession | null
): Promise<MemberSession | null> {
  const same = local?.uid === uid ? local : null;
  const snap = await getDoc(doc(db, 'members', uid)).catch(() => null);
  const data = snap?.exists() ? (snap.data() as Record<string, unknown>) : undefined;
  const serverIds = serverReservationIds(data);

  if (same && memberHasFrequentInfo(same)) {
    return {
      ...same,
      reservationIds: mergeReservationIds(same.reservationIds, serverIds),
    };
  }

  const account = data ? bookerSessionFromAccount(uid, data) : null;
  if (!account) {
    if (!same) return null;
    return {
      ...same,
      reservationIds: mergeReservationIds(same.reservationIds, serverIds),
    };
  }
  return {
    ...account,
    nickname: same?.nickname || account.nickname,
    photoUrl: same?.photoUrl || account.photoUrl,
    reservationIds: mergeReservationIds(same?.reservationIds, account.reservationIds),
    marketingOptIn: same?.marketingOptIn === true || account.marketingOptIn === true,
    createdAt: account.createdAt || same?.createdAt,
    signupCouponUsed: same?.signupCouponUsed === true || account.signupCouponUsed === true ? true : undefined,
  };
}

/** 카카오 팝업으로 닉네임·사진을 받아 이 브라우저 세션에 붙인다. 예약자명은 바꾸지 않는다. */
export async function applyKakaoLogin(): Promise<MemberSession> {
  const { signInWithKakao } = await import('./socialAuth');
  const profile = await signInWithKakao();
  const base = await rememberedKakaoMember(profile.uid, readMember());
  const phone = base && base.phone.replace(/\D/g, '').length >= 10 ? base.phone : '';
  const session = memberFromKakaoProfile(profile, base, { phone });
  await saveKakaoMember(session).catch(() => undefined);
  return readMember() ?? session;
}

/**
 * 저장을 한 줄로 세운다. 카카오 로그인 복귀 때 App·예약 창이 거의 동시에 저장하면
 * 둘 다 "문서 없음"으로 읽고 createdAt을 각자 지금 시각으로 보내, 두 번째 쓰기가
 * 규칙(createdAt 유지)에 걸려 권한 오류가 났다. 앞 저장이 끝난 뒤 다시 읽고 쓴다.
 */
let memberSaveQueue: Promise<unknown> = Promise.resolve();

/** Firestore `members/{uid}` — 카카오 로그인 회원. 이 브라우저 캐시와 같이 갱신한다. */
export function saveKakaoMember(session: MemberSession): Promise<void> {
  const run = memberSaveQueue.catch(() => undefined).then(() => saveKakaoMemberNow(session));
  memberSaveQueue = run;
  return run;
}

async function saveKakaoMemberNow(session: MemberSession): Promise<void> {
  const now = new Date().toISOString();
  await auth.authStateReady();
  const user = auth.currentUser;
  const kakaoUid =
    user && !user.isAnonymous && user.providerData.some((item) => item.providerId === 'oidc.kakao')
      ? user.uid
      : null;

  const localPhoneDigits = session.phone.replace(/\D/g, '');
  const localPhone = localPhoneDigits.length >= 10 ? session.phone.trim() : '';

  let createdAt = session.createdAt || now;
  let serverExists = false;
  let serverPhone = '';
  let serverIds: string[] = [];
  if (session.uid && kakaoUid === session.uid) {
    const snap = await getDoc(doc(db, 'members', session.uid)).catch(() => null);
    if (snap?.exists()) {
      serverExists = true;
      const data = snap.data() as Record<string, unknown>;
      const prev = data.createdAt;
      if (typeof prev === 'string' && prev.length > 0 && prev.length <= 40) createdAt = prev;
      serverPhone = typeof data.phone === 'string' ? data.phone : '';
      serverIds = serverReservationIds(data);
    }
  }

  const reservationIds = mergeReservationIds(session.reservationIds, serverIds);
  const next: MemberSession = {
    ...session,
    phone: localPhone || (serverPhone.replace(/\D/g, '').length >= 10 ? serverPhone : ''),
    provider: 'kakao',
    createdAt,
    reservationIds,
  };
  saveMember(next);
  if (!next.uid) return;
  if (kakaoUid !== next.uid) {
    throw new Error('카카오 로그인이 풀려 있습니다. 로그아웃 후 다시 로그인한 뒤 저장해 주세요.');
  }

  const serverHasPhone = serverPhone.replace(/\D/g, '').length >= 10;
  const omitPhone = serverExists && serverHasPhone && !localPhone;

  await setDoc(
    doc(db, 'members', next.uid),
    {
      uid: next.uid,
      name: next.name,
      ...(omitPhone ? {} : { phone: localPhone }),
      carModel: (next.carModel ?? '').slice(0, 40),
      carNumber: next.carNumber,
      provider: 'kakao',
      // 서버 예약 목록은 Functions만 바꾼다(rules: 수정 시 그대로, 가입 시 빈 목록).
      // 수정 때는 아예 보내지 않아 merge로 서버 값이 유지된다. 이 브라우저에만 있는 번호는 위 saveMember 캐시에만 합친다.
      ...(serverExists ? {} : { reservationIds: [] }),
      ...(serverExists ? {} : { marketingOptIn: false }),
      ...(next.signupCouponUsed ? { signupCouponUsed: true } : {}),
      createdAt,
      updatedAt: now,
    },
    { merge: true }
  );
}
