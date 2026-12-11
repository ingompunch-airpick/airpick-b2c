/**
 * 가유·시즌·안녕 접수증과 같은 만남 장소.
 * B2B 접수증(itchaPickupGuide)과 같은 문장만 가져온다.
 */

const ITCHA_IDS = new Set(['gayu', 'gayu_valet', 'season', 'hi', 'annyeong']);

const PLACE = {
  T1: '1터미널 지하2층 H26',
  T2: '2터미널 2층 서편 146',
} as const;

function isItchaCompany(companyId?: string, companyName?: string): boolean {
  const id = String(companyId || '')
    .trim()
    .toLowerCase();
  if (ITCHA_IDS.has(id)) return true;
  const name = companyName || '';
  return name.includes('가유') || name.includes('시즌') || name.includes('안녕');
}

function terminalKey(raw?: string): 'T1' | 'T2' | null {
  const t = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
  if (t === 'T1' || t === '1' || t.includes('제1') || t.includes('1터미널')) return 'T1';
  if (t === 'T2' || t === '2' || t.includes('제2') || t.includes('2터미널')) return 'T2';
  return null;
}

/** 접수증에 찍히는 업체 만남 장소. 없으면 빈 문자열. */
export function itchaHandoffPlace(
  companyId: string | undefined,
  companyName: string | undefined,
  terminal: string | undefined
): string {
  if (!isItchaCompany(companyId, companyName)) return '';
  const key = terminalKey(terminal);
  return key ? PLACE[key] : '';
}

/**
 * 내 예약·접수 완료 「인계」 줄에 붙일 구체 장소.
 * 출국장 대면(커브사이드)을 고른 손님에게는 단기주차장 장소를 붙이지 않는다 —
 * 「출국장에서 인계 · 지하2층 H26」처럼 두 곳이 섞여 보이던 문제.
 */
export function handoffSpecificPlace(input: {
  faceToFace: boolean;
  companyId?: string;
  companyName?: string;
  terminal?: string;
  fallback?: string;
}): string | undefined {
  if (input.faceToFace) return undefined;
  return itchaHandoffPlace(input.companyId, input.companyName, input.terminal) || input.fallback || undefined;
}

/**
 * 가유·시즌·안녕 — 주차한 뒤 만나는 곳까지 걸어가는 영상 (업체가 찍은 유튜브).
 * 예전엔 B2B 접수증 「가는 길 보기」 링크였고, 이제 알림톡 「가는 길」 페이지에만 보여 준다.
 */
const WALK_VIDEO_IDS = {
  T1: { departure: '1rMJdalTz2o', arrival: 'A6KbdA_Wo4w' },
  T2: { departure: '9TQLX_51n6o', arrival: 'Jrd5I7TXe9U' },
} as const;

export type ItchaWalkVideos = {
  terminal: 'T1' | 'T2';
  /** 만나는 곳 (예: 2터미널 2층 서편 146) */
  place: string;
  departureId: string;
  arrivalId: string;
};

export function itchaWalkVideos(
  companyId: string | undefined,
  companyName: string | undefined,
  terminal: string | undefined
): ItchaWalkVideos | null {
  if (!isItchaCompany(companyId, companyName)) return null;
  const key = terminalKey(terminal);
  if (!key) return null;
  return {
    terminal: key,
    place: PLACE[key],
    departureId: WALK_VIDEO_IDS[key].departure,
    arrivalId: WALK_VIDEO_IDS[key].arrival,
  };
}

export function youtubeWatchUrl(id: string): string {
  return `https://youtu.be/${id}`;
}

export function youtubeEmbedUrl(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1`;
}
