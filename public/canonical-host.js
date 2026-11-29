/**
 * Firebase 기본 호스트(web.app / firebaseapp.com) → 공식 www 로 보냄.
 * 목적지는 canonical·sitemap과 동일한 유니코드 호스트(www.에어픽.kr).
 * (Hosting JSON 은 호스트별 리다이렉트를 못 해서 엔트리 HTML에서 처리)
 */
(function () {
  var host = location.hostname;
  if (!/(^|\.)web\.app$|(^|\.)firebaseapp\.com$/i.test(host)) return;
  // 미리보기 채널(예: airpick-b2c--preview-xxxx.web.app)은 검수용이라 리다이렉트하지 않음 (noindex만)
  var isPreviewChannel = host.indexOf('--') !== -1;

  var meta = document.createElement('meta');
  meta.name = 'robots';
  meta.content = 'noindex, nofollow';
  if (document.head) document.head.appendChild(meta);
  if (isPreviewChannel) return;

  var dest =
    'https://www.에어픽.kr' + location.pathname + location.search + location.hash;
  location.replace(dest);
})();

/**
 * 취소 안내 알림톡 「다른 업체 보기」: /again/T2-indoor-202612101000-202612131800
 * → 같은 터미널·주차 방식·일정의 검색 주소로 바꾼다 (앱이 뜨기 전에).
 * 형식이 안 맞으면(/again/home 등) 홈으로.
 */
(function () {
  var path = location.pathname;
  if (path.indexOf('/again/') !== 0) return;
  var m = path.match(/^\/again\/(T[12])-(indoor|outdoor)-(\d{12})-(\d{12})\/?$/i);
  var src = 'src=cancel_alimtalk';
  if (!m) {
    history.replaceState(null, '', '/?' + src + location.hash);
    return;
  }
  function dt(s) {
    return s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8) + 'T' + s.slice(8, 10) + ':' + s.slice(10, 12);
  }
  var q =
    '?terminal=' + m[1].toUpperCase() +
    '&parking=' + m[2].toLowerCase() +
    '&in=' + encodeURIComponent(dt(m[3])) +
    '&out=' + encodeURIComponent(dt(m[4])) +
    '&' + src;
  history.replaceState(null, '', '/' + q + location.hash);
})();
