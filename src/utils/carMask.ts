/**
 * 후기 공개용 차량번호 — 실제 차라는 건 보이되 누군지는 알 수 없게 (대표 결정 2026-11-29).
 * 앞자리 첫 글자와 한글만 남긴다. 이미 가린 값(211나69**)에 다시 써도 같은 결과.
 * Functions utils/carNumber.ts publicCarMask 와 같은 규칙.
 */
export function publicCarMask(raw: string | undefined | null): string {
  const t = String(raw || '').trim().replace(/\s+/g, '');
  if (!t) return '';
  const m = t.match(/^(.*)([가-힣])([0-9*]*)$/);
  if (!m || !m[1]) return t.length <= 1 ? '*' : `${t[0]}${'*'.repeat(Math.min(t.length - 1, 7))}`;
  const [, front, hangul, back] = m;
  return `${front[0]}${'*'.repeat(front.length - 1)}${hangul}${'*'.repeat(Math.max(back.length, 4))}`;
}
