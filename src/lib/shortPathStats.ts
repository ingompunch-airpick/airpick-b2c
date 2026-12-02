/**
 * B2C 짧은 경로(/long1 등)·?src=·referrer 분류 방문 — 일별 sources 카운트.
 * 예약 acquisitionSource 와 같은 키. 본사 유입 탭에서 읽음.
 */
import { doc, increment, setDoc, updateDoc } from 'firebase/firestore';
import { deviceClass } from '../utils/deviceClass';
import { db } from '../firebase';
import { campaignFromLocation, type AcquisitionCaptureOpts } from '../utils/acquisition';
import { isInternalDevice } from '../utils/internalDevice';

const SOURCE_RE = /^[a-z0-9_-]{1,40}$/;
const QUERY_KEY_RE = /^[a-zA-Z0-9가-힣_\- .]{1,80}$/;

function kstTodayKey(): string {
  return new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function sessionKey(source: string, day: string): string {
  return `b2c.shortpath.${source}.${day}`;
}

function nQuerySessionKey(query: string, day: string): string {
  return `b2c.nquery.${query}.${day}`;
}

function sanitizeNQuery(raw: string): string | null {
  const q = raw.trim().slice(0, 80);
  if (!q || !QUERY_KEY_RE.test(q)) return null;
  return q;
}

/** 바깥에서 앱 화면으로 바로 들어왔는지 (우리 가이드·업체 페이지에서 넘어온 건 제외) */
function cameFromOutside(): boolean {
  try {
    if (!document.referrer) return true;
    const host = new URL(document.referrer).hostname.toLowerCase();
    return host !== window.location.hostname.toLowerCase() && !/(^|\.)(xn--oh5b1bw17d\.kr|airpick-b2c\.web\.app)$/.test(host);
  } catch {
    return true;
  }
}

/** 처음 들어온 페이지 — 방문은 위에서 세므로 페이지만 (Functions recordVisit) */
function sendLandingBeacon(source: string, pathname: string): void {
  try {
    const body = JSON.stringify({ source, path: pathname || '/', kind: 'landing' });
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/visit', new Blob([body], { type: 'text/plain' }));
    } else {
      void fetch('/api/visit', { method: 'POST', body, keepalive: true });
    }
  } catch {
    /* 기록 실패는 화면에 영향 없음 */
  }
}

/** 경로·src·referrer 유입 1회(같은 소스·같은 날·같은 탭 세션은 1번). */
export async function recordB2cShortPathVisit(
  pathname: string,
  search = '',
  opts?: Pick<AcquisitionCaptureOpts, 'allowOrganic'>
): Promise<void> {
  // 대표·직원 기기는 방문으로 세지 않는다
  if (isInternalDevice()) return;
  const hit = campaignFromLocation(pathname || '/', search, {
    allowOrganic: opts?.allowOrganic,
  });
  const source = hit?.source;
  if (!source || !SOURCE_RE.test(source)) return;

  const day = kstTodayKey();
  const sk = sessionKey(source, day);
  let countVisit = true;
  try {
    if (sessionStorage.getItem(sk)) countVisit = false;
    else sessionStorage.setItem(sk, '1');
  } catch {
    /* private mode 등 — 카운트는 시도 */
  }

  if (countVisit && opts?.allowOrganic !== false && cameFromOutside()) {
    sendLandingBeacon(source, pathname);
  }

  const ref = doc(db, 'b2cShortPathStats', 'airpick', 'days', day);
  const updatedAt = new Date().toISOString();
  try {
    if (countVisit) {
      await setDoc(ref, { pageViews: increment(1), updatedAt }, { merge: true });
      await updateDoc(ref, { [`sources.${source}`]: increment(1) });
      // 기기(PC·모바일)는 따로 — 규칙 배포 전이라 막혀도 경로 숫자에는 영향 없게
      await updateDoc(ref, { [`devices.${deviceClass()}`]: increment(1) }).catch(() => {});
    } else {
      await setDoc(ref, { updatedAt }, { merge: true });
    }

    const nQuery = hit?.naver?.n_query ? sanitizeNQuery(hit.naver.n_query) : null;
    const isPowerLink = Boolean(hit?.naver?.n_campaign_type);
    if (nQuery && isPowerLink) {
      const qk = nQuerySessionKey(nQuery, day);
      let countQuery = true;
      try {
        if (sessionStorage.getItem(qk)) countQuery = false;
        else sessionStorage.setItem(qk, '1');
      } catch {
        /* ignore */
      }
      if (countQuery) {
        // Firestore map key에 . 이 있으면 경로가 갈라지므로 치환
        const mapKey = nQuery.replace(/\./g, '_');
        await updateDoc(ref, { [`nQueries.${mapKey}`]: increment(1) });
      }
    }
  } catch {
    /* rules 미배포 등이면 무시 */
  }
}
