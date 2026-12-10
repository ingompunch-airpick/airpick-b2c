/**
 * 손님에게 보여도 되는 서류 주소만 통과시킨다.
 * B2B 서버가 주민등록번호를 가려 올린 공개 사본(Storage companyPublicDocs/{업체}/…)만 해당하고,
 * 그 밖의 주소(예전에 올린 원본 등)는 보여 주지 않는다.
 */
export function publicCompanyDocUrl(url: unknown, companyId: string): string | undefined {
  const src = typeof url === 'string' ? url.trim() : '';
  const id = companyId.trim();
  if (!src || !id) return undefined;
  const m = /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/[^/]+\/o\/([^?#]+)/.exec(src);
  if (!m) return undefined;
  let path = '';
  try {
    path = decodeURIComponent(m[1]);
  } catch {
    return undefined;
  }
  if (path.includes('..')) return undefined;
  return path.startsWith(`companyPublicDocs/${id}/`) ? src : undefined;
}
