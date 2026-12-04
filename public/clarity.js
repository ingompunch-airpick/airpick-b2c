/**
 * Microsoft Clarity — 손님이 화면 어디서 머물고, 어디를 누르고, 어디서 나가는지(열지도·녹화).
 * - 이름·연락처·차량번호가 보이는 곳은 화면에서 data-clarity-mask 로 가린다(입력칸은 Clarity가 기본으로 가림).
 * - 대표·직원 기기(?internal=1), 미리보기 채널, 로컬에서는 켜지 않는다.
 * - 개인정보처리방침에 공개한 날(START) 전에는 켜지 않는다.
 * - 앱은 window.clarity('set'|'event', …)를 부른다. 꺼져 있으면 window.clarity 가 없어 아무 일도 없다.
 */
(function () {
  var PROJECT_ID = 'zncah4yize'; // Clarity 프로젝트 ID (공개값). 비어 있으면 켜지 않음
  var START = '2026-12-04'; // 대표 결정: 처리방침 공개일(12-04)부터 바로

  if (!PROJECT_ID) return;
  try {
    var q = new URLSearchParams(location.search).get('internal');
    if (q === '1') localStorage.setItem('airpick.internal', '1');
    else if (q === '0') localStorage.removeItem('airpick.internal');
    if (localStorage.getItem('airpick.internal') === '1') return;
  } catch (_) {
    /* 저장이 막힌 브라우저 — 그대로 진행 */
  }
  var host = location.hostname;
  // 미리보기 채널(airpick-b2c--xxxx.web.app)만 뺀다. 「--」만 보면 안 됨 — 공식 주소 www.xn--oh5b1bw17d.kr 에도 들어 있다
  var isPreviewChannel = host.indexOf('--') !== -1 && /(^|\.)web\.app$|(^|\.)firebaseapp\.com$/i.test(host);
  if (isPreviewChannel || host === 'localhost' || host === '127.0.0.1') return;
  var todayKst = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  if (todayKst < START) return;

  (function (c, l, a, r, i, t, y) {
    c[a] =
      c[a] ||
      function () {
        (c[a].q = c[a].q || []).push(arguments);
      };
    t = l.createElement(r);
    t.async = 1;
    t.src = 'https://www.clarity.ms/tag/' + i;
    y = l.getElementsByTagName(r)[0];
    y.parentNode.insertBefore(t, y);
  })(window, document, 'clarity', 'script', PROJECT_ID);

  // 처음 들어온 경로를 태그로 — Clarity에서 「구글로 온 손님 녹화만」 같이 걸러 보기
  try {
    var first = JSON.parse(localStorage.getItem('airpick.acquisition') || 'null');
    if (first && first.source) window.clarity('set', 'source', String(first.source).slice(0, 40));
  } catch (_) {
    /* 없음 */
  }
})();
