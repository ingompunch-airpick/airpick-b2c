/**
 * 앱·폰 우선 — 유입은 앱이 더 많다 (docs/work/subpage-partner-style-plan.md 5번)
 * is-app  : 에어픽 앱(Capacitor), 홈 화면 앱(PWA), 카카오톡·네이버 등 앱 안 브라우저
 * has-dock: is-app 또는 폰 브라우저 → 하단 고정 「이심 · 주차대행 비교하기」 (가이드 요금 상자가 있으면 「요금 보기」)
 */
(function () {
  var root = document.documentElement;
  var ua = navigator.userAgent || '';
  var native = false;
  try {
    native = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  } catch (_) {
    native = false;
  }
  var standalone =
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true;
  var inAppBrowser = /KAKAOTALK|NAVER\(inapp|DaumApps|Instagram|FBAN|FBAV|Line\/|everytimeApp|; wv\)/i.test(ua);
  var isApp = native || standalone || inAppBrowser;
  var phone = window.matchMedia && window.matchMedia('(max-width: 767px)').matches;

  if (isApp) root.classList.add('is-app');
  if (!(isApp || phone)) return;
  root.classList.add('has-dock');

  var dock = document.createElement('nav');
  dock.className = 'app-dock';
  dock.setAttribute('aria-label', '바로 예약');
  // 가이드·업체 페이지: 본문 첫 버튼과 같은 곳으로 (터미널·업체·유입 src 유지)
  var mainHref = '/';
  var mainLabel = '주차대행 비교하기';
  try {
    var heroCta = document.querySelector('.hero a.cta:not(.secondary)');
    var h = heroCta && heroCta.getAttribute('href');
    if (h && h.charAt(0) === '/' && h.indexOf('/esim') !== 0) mainHref = h;
    // 업체 페이지: 「○○ 예약하기」
    var lbl = heroCta && heroCta.getAttribute('data-dock-label');
    if (lbl) mainLabel = lbl.slice(0, 24);
  } catch (_) {
    mainHref = '/';
  }
  // 가이드: 「내 일정으로 요금 보기」 상자가 있으면 하단 버튼은 「요금 보기」 → 상자로 이동 (12-18)
  var quoteBox = document.getElementById('quote-box');
  if (quoteBox) {
    mainHref = '#quote-box';
    mainLabel = '요금 보기';
  }
  dock.innerHTML = '<a class="sub" href="/esim">이심</a><a href=""></a>';
  dock.lastChild.setAttribute('href', mainHref);
  dock.lastChild.textContent = mainLabel;
  if (quoteBox) {
    dock.lastChild.addEventListener('click', function (e) {
      e.preventDefault();
      try {
        quoteBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (_) {
        quoteBox.scrollIntoView();
      }
    });
  }
  document.body.appendChild(dock);
})();

/** SEO 정적 페이지 뒤로가기 — 더보기에서 왔으면 메뉴로, 아니면 이전/홈 */
(function () {
  var MENU_KEY = 'airpick_open_menu';

  document.querySelectorAll('[data-seo-back]').forEach(function (el) {
    el.addEventListener('click', function (e) {
      var fromMenu = false;
      try {
        fromMenu = sessionStorage.getItem(MENU_KEY) === '1';
      } catch (_) {
        fromMenu = false;
      }

      if (fromMenu) {
        e.preventDefault();
        window.location.href = '/?menu=1';
        return;
      }

      var ref = document.referrer;
      var sameOrigin = false;
      if (ref) {
        try {
          sameOrigin = new URL(ref).origin === location.origin;
        } catch (_) {
          sameOrigin = false;
        }
      }
      if (sameOrigin && window.history.length > 1) {
        e.preventDefault();
        window.history.back();
      }
    });
  });
})();

/** 상단 내비에서 지금 보는 섹션 칩 표시 */
(function () {
  var path = location.pathname;
  var links = document.querySelectorAll('.topnav a:not(.brand)');
  var best = null;
  links.forEach(function (a) {
    var href = a.getAttribute('href') || '';
    if (href === '/' || href.charAt(0) !== '/') return;
    if (path === href || path.indexOf(href.replace(/\/?$/, '/')) === 0) {
      if (!best || href.length > best.getAttribute('href').length) best = a;
    }
  });
  if (best) best.setAttribute('aria-current', 'page');
})();

/**
 * 정적 페이지(가이드·업체·요금 등)로 바로 들어온 유입 기록.
 * ChatGPT·검색에서 가이드로 온 손님은 지금까지 아무 데도 남지 않았다.
 * - 첫 유입을 앱과 같은 자리(localStorage)에 남겨, 예약까지 가면 어디서 왔는지 알 수 있게
 * - /api/visit 로 방문 수와 처음 들어온 페이지를 센다 (같은 탭·같은 날·같은 경로는 1번)
 * 이름·연락처 같은 손님 정보는 보내지 않는다. 앱(src/utils/acquisition.ts)과 같은 규칙.
 */
(function () {
  try {
    var params = new URLSearchParams(location.search);
    // 대표·직원 기기(?internal=1 로 한 번 표시)는 방문으로 세지 않는다 — src/utils/internalDevice.ts 와 같은 키
    try {
      if (params.get('internal') === '1') localStorage.setItem('airpick.internal', '1');
      else if (params.get('internal') === '0') localStorage.removeItem('airpick.internal');
      if (localStorage.getItem('airpick.internal') === '1') return;
    } catch (_) {
      /* 저장이 막혀도 그대로 진행 */
    }
    var refHost = '';
    try {
      // 안드로이드 구글 앱: android-app://com.google.android.googlequicksearchbox/ (옛 크롬은 hostname 이 비어 옴)
      var androidApp = /^android-app:\/\/([a-z0-9._-]+)/i.exec(document.referrer || '');
      refHost = androidApp
        ? androidApp[1].toLowerCase()
        : document.referrer
          ? new URL(document.referrer).hostname.toLowerCase()
          : '';
    } catch (_) {
      refHost = '';
    }
    var here = location.hostname.toLowerCase();
    if (refHost && (refHost === here || /(^|\.)(xn--oh5b1bw17d\.kr|에어픽\.kr|airpick-b2c\.web\.app)$/.test(refHost))) {
      return; // 우리 페이지끼리 이동
    }
    var aliases = {
      chatgpt_com: 'chatgpt',
      chat_openai_com: 'chatgpt',
      openai_com: 'chatgpt',
      perplexity_ai: 'perplexity',
      www_perplexity_ai: 'perplexity',
      claude_ai: 'claude',
      gemini_google_com: 'gemini',
      copilot_microsoft_com: 'copilot'
    };
    var norm = function (raw) {
      var s = String(raw || '')
        .trim()
        .toLowerCase()
        .replace(/\./g, '_')
        .replace(/[^a-z0-9_-]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 40);
      if (!/^[a-z0-9_-]{1,40}$/.test(s)) return '';
      return aliases[s] || s;
    };
    var hostIs = function (h, needle) {
      return h === needle || h.slice(-(needle.length + 1)) === '.' + needle;
    };
    var organic = function (h) {
      if (!h) return '';
      if (h === 'search.naver.com' || h === 'm.search.naver.com') return 'naver_search';
      if (hostIs(h, 'blog.naver.com')) return 'naver_blog';
      if (hostIs(h, 'cafe.naver.com')) return 'naver_cafe';
      if (hostIs(h, 'gemini.google.com')) return 'gemini';
      if (h === 'com.google.android.googlequicksearchbox') return 'google';
      if (hostIs(h, 'google.com') || /^(www\.)?google\.[a-z.]+$/.test(h)) return 'google';
      if (hostIs(h, 'chatgpt.com') || hostIs(h, 'chat.openai.com')) return 'chatgpt';
      if (hostIs(h, 'perplexity.ai')) return 'perplexity';
      if (hostIs(h, 'claude.ai')) return 'claude';
      if (hostIs(h, 'copilot.microsoft.com')) return 'copilot';
      if (hostIs(h, 'youtube.com') || h === 'youtu.be') return 'youtube';
      if (h.indexOf('kakao') >= 0) return 'kakao';
      return norm('ref_' + h);
    };
    var srcParam = norm(params.get('src') || params.get('source'));
    var utm = norm(params.get('utm_source'));
    var naverAd = params.get('n_campaign_type') ? 'naver_ad' : '';
    // ChatGPT 광고는 OpenAI 가 oppref 를 항상 붙인다 — 있으면 광고, 없으면 ChatGPT 답변
    var oppref = String(params.get('oppref') || '').slice(0, 80);
    var source = oppref ? 'chatgpt_ad' : srcParam || utm || naverAd || organic(refHost);
    var medium = oppref ? 'cpc' : srcParam ? 'src' : utm ? 'utm' : naverAd ? 'naver_ad' : 'referrer';
    if (!source && /KAKAOTALK/.test(navigator.userAgent || '')) source = 'kakao';
    // 아이폰 구글 앱 안 브라우저 — referrer 없이 오는 경우가 많다
    if (!source && /\bGSA\//.test(navigator.userAgent || '')) source = 'google';
    if (!source) return; // 주소를 직접 쳤거나 즐겨찾기 — 세지 않음

    var now = Date.now();
    var monthMs = 30 * 24 * 60 * 60 * 1000;
    var hit = {
      source: source,
      medium: medium,
      campaign: String(params.get('utm_campaign') || params.get('cmp') || '').slice(0, 80),
      clickId: oppref,
      capturedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + monthMs).toISOString(),
      referrerHost: refHost || 'direct',
      landingPath: location.pathname.slice(0, 200),
      seoLanding: true
    };
    try {
      var old = JSON.parse(localStorage.getItem('airpick.acquisition') || 'null');
      var oldEnd = old && (Date.parse(old.expiresAt || '') || Date.parse(old.capturedAt || '') + monthMs);
      var valid = old && old.source && oldEnd > now;
      var soft = valid && (old.medium === 'direct' || old.medium === 'referrer');
      if (!valid || (soft && medium !== 'referrer')) {
        localStorage.setItem('airpick.acquisition', JSON.stringify(hit));
      }
      localStorage.setItem('airpick.acquisition.last', JSON.stringify(hit));
    } catch (_) {
      /* 사생활 보호 모드 등 */
    }

    var day = new Date(now + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
    var once = 'b2c.shortpath.' + source + '.' + day;
    try {
      if (sessionStorage.getItem(once)) return;
      sessionStorage.setItem(once, '1');
    } catch (_) {
      /* 세션 저장이 막혀도 한 번은 보낸다 */
    }
    var body = JSON.stringify({ source: source, path: location.pathname, kind: 'visit' });
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/visit', new Blob([body], { type: 'text/plain' }));
    } else if (window.fetch) {
      fetch('/api/visit', { method: 'POST', body: body, keepalive: true });
    }
  } catch (_) {
    /* 기록 실패는 화면에 영향 없음 */
  }
})();

/** 화면 이용 분석(Microsoft Clarity) — 위에서 유입을 남긴 뒤 불러야 처음 경로가 태그로 붙는다 */
(function () {
  try {
    if (document.querySelector('script[src="/clarity.js"]')) return;
    var s = document.createElement('script');
    s.src = '/clarity.js';
    s.async = true;
    document.head.appendChild(s);
  } catch (_) {
    /* 분석 도구가 막혀도 화면에는 영향 없음 */
  }
})();
