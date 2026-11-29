/**
 * data/sitemap/urls.json → public/sitemap.xml
 *
 * 사용:
 *   npm run sitemap
 * build / deploy 시 자동 실행됨.
 *
 * 새 랜딩을 올리면 urls.json 의 urls[] 에 path 추가 후 npm run sitemap.
 * planned[] 는 문서용(사이트맵에 넣지 않음).
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const configPath = path.join(root, 'data/sitemap/urls.json');
const partnersPath = path.join(root, 'data/partners/pages.json');
const guidesPath = path.join(root, 'data/guides/pages.json');
const outPath = path.join(root, 'public/sitemap.xml');

/** 사이트맵 규격상 URL은 ASCII여야 해서 호스트를 퓨니코드로 (www.에어픽.kr → www.xn--oh5b1bw17d.kr). 같은 주소다. */
function asciiUrl(url) {
  return new URL(url).href;
}

const EXCLUDE_PREFIXES = ['/my', '/r/', '/admin', '/api/'];


function normalizePath(p) {
  const raw = String(p ?? '').trim();
  if (!raw || raw === '/') return '/';
  return raw.startsWith('/') ? raw : `/${raw}`;
}

function isExcluded(pathname) {
  if (pathname === '/my') return true;
  return EXCLUDE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix));
}

function escapeXml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatPriority(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '0.5';
  return Math.min(1, Math.max(0, n)).toFixed(1);
}

async function main() {
  const raw = await readFile(configPath, 'utf8');
  const config = JSON.parse(raw);
  const base = String(config.baseUrl || '').replace(/\/+$/, '');
  if (!base) {
    throw new Error('data/sitemap/urls.json: baseUrl 이 필요합니다.');
  }

  // 날짜를 모르는 페이지는 lastmod 를 비운다. 배포일을 넣으면 안 바뀐 페이지도 매번
  // 「오늘 바뀜」이 되어 IndexNow 로 계속 알리고, 검색엔진이 사이트맵 날짜를 믿지 않게 된다.
  const lastmodDefault = '';
  const entries = [];
  const seen = new Set();

  for (const item of config.urls ?? []) {
    const pathname = normalizePath(item.path);
    if (isExcluded(pathname)) {
      console.warn(`[sitemap] skip excluded: ${pathname}`);
      continue;
    }
    if (seen.has(pathname)) {
      console.warn(`[sitemap] skip duplicate: ${pathname}`);
      continue;
    }
    seen.add(pathname);

    const loc = pathname === '/' ? `${base}/` : `${base}${pathname}`;
    entries.push({
      loc,
      lastmod: item.lastmod || lastmodDefault,
      changefreq: item.changefreq || 'weekly',
      priority: formatPriority(item.priority ?? 0.5),
    });
  }

  // 입점 공개 URL — pages.json 과 자동 병합 (허브 + 각 id)
  try {
    const partnersRaw = await readFile(partnersPath, 'utf8');
    const { partners } = JSON.parse(partnersRaw);
    const partnerPaths = ['/partners/'];
    if (Array.isArray(partners)) {
      for (const p of partners) {
        const id = String(p?.id || '').trim();
        if (id) partnerPaths.push(`/partners/${id}/`);
      }
    }
    // npm run pricing 이 만든 입점 업체 전체 목록
    try {
      const profiles = JSON.parse(
        await readFile(path.join(root, 'data/partners/profiles.generated.json'), 'utf8')
      );
      for (const p of profiles.partners || []) {
        const id = String(p?.id || '').trim();
        if (id && !partnerPaths.includes(`/partners/${id}/`)) partnerPaths.push(`/partners/${id}/`);
      }
    } catch {
      /* 없으면 pages.json 만 */
    }
    for (const pathname of partnerPaths) {
      if (seen.has(pathname)) continue;
      seen.add(pathname);
      entries.push({
        loc: `${base}${pathname}`,
        lastmod: lastmodDefault,
        changefreq: 'weekly',
        priority: pathname === '/partners/' ? '0.8' : '0.7',
      });
    }
  } catch (err) {
    console.warn(`[sitemap] partners merge skipped: ${err.message}`);
  }

  // 가이드 — status=published 만 (허브는 urls.json에 있을 수 있음)
  try {
    const guidesRaw = await readFile(guidesPath, 'utf8');
    const { pages } = JSON.parse(guidesRaw);
    if (Array.isArray(pages)) {
      for (const page of pages) {
        if (page?.status === 'draft') continue;
        const slug = String(page?.slug || '').trim();
        if (!slug) continue;
        const pathname = `/guides/${slug}/`;
        if (seen.has(pathname)) {
          // urls.json에 남아 있어도 lastmod를 updated로 맞춤
          const hit = entries.find((e) => e.loc === `${base}${pathname}`);
          if (hit && page.updated) hit.lastmod = String(page.updated).slice(0, 10);
          continue;
        }
        seen.add(pathname);
        entries.push({
          loc: `${base}${pathname}`,
          lastmod: String(page.updated || page.published || '').slice(0, 10),
          changefreq: 'weekly',
          priority: '0.85',
        });
      }
    }
    // 가이드 목록은 가장 최근에 고친 가이드 날짜
    const hub = entries.find((e) => e.loc === `${base}/guides/`);
    if (hub && Array.isArray(pages)) {
      const latest = pages
        .filter((p) => p?.status !== 'draft')
        .map((p) => String(p?.updated || p?.published || '').slice(0, 10))
        .filter(Boolean)
        .sort()
        .pop();
      if (latest) hub.lastmod = latest;
    }
  } catch (err) {
    console.warn(`[sitemap] guides merge skipped: ${err.message}`);
  }

  if (entries.length === 0) {
    throw new Error('sitemap에 넣을 URL이 없습니다. data/sitemap/urls.json 을 확인하세요.');
  }

  const body = entries
    .map(
      (e) => `  <url>
    <loc>${escapeXml(asciiUrl(e.loc))}</loc>${e.lastmod ? `\n    <lastmod>${escapeXml(e.lastmod)}</lastmod>` : ''}
    <changefreq>${escapeXml(e.changefreq)}</changefreq>
    <priority>${escapeXml(e.priority)}</priority>
  </url>`
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!-- AUTO-GENERATED by npm run sitemap — edit data/sitemap/urls.json -->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;

  await writeFile(outPath, xml, 'utf8');

  const planned = (config.planned ?? []).length;
  console.log(`[sitemap] wrote ${entries.length} urls → public/sitemap.xml`);
  if (planned > 0) {
    console.log(`[sitemap] ${planned} planned paths (not included until moved to urls[])`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
