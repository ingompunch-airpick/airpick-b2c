/**
 * 업체 페이지 일정 줄 + 예약 카드 (2026-12-19, 12-20 시안 맞춤 — docs/work/partner-page-match-mockup-plan.md)
 *
 * - 머리줄 아래 일정 줄(양식)에서 터미널·보관·맡기는 시각·찾는 시각을 고르면, 오른쪽 예약 카드와 메뉴줄에 이 업체 총액이 나온다.
 * - 주소에 terminal·parking·in·out 이 있으면 일정 줄을 채우고 바로 계산한다 (홈 「자세히」에서 넘어올 때).
 * - 같은 사이트의 /api/quote 에 partner=이 업체 를 붙여 부른다. 요금 계산은 서버가 하고 여기서는 보여 주기만.
 * - 이 파일이 안 돌거나 불러오기가 실패하면 보통 양식처럼 예약 화면(/)으로 같은 칸을 넘긴다.
 * - 화면에 넣는 글자는 모두 textContent. 이름·연락처·차량번호는 받지 않는다.
 */
(function (root) {
  'use strict';

  var HOUR = 3600000;
  var DAY = 24 * HOUR;
  var KST = 9 * HOUR;
  var MAX_AHEAD_DAYS = 184;
  var MAX_STAY_DAYS = 90;
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];

  function pad(n) {
    return (n < 10 ? '0' : '') + n;
  }
  /** 한국 시각 'YYYY-MM-DDTHH:mm' ↔ 계산용 숫자 (기기 시간대와 관계없이, 한국 시각을 UTC 칸에 담는다) */
  function toValue(ms) {
    var d = new Date(ms);
    return (
      d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) +
      'T' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes())
    );
  }
  function fromValue(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v || '');
    if (!m) return NaN;
    return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  }
  /** 12/26(토) 10:00 */
  function shortLabel(v) {
    var ms = fromValue(v);
    if (isNaN(ms)) return String(v || '');
    var d = new Date(ms);
    return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + '(' + WEEK[d.getUTCDay()] + ') ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes());
  }
  function won(n) {
    return Number(n).toLocaleString('ko-KR') + '원';
  }

  /**
   * 무료 취소 마감 문구 — 앱 「내 예약」과 같은 말 (12월 23일 06:30까지 무료 취소).
   * nowKst 는 한국 시각을 UTC 칸에 담은 숫자. 이미 지났으면 null.
   */
  function freeCancelLine(inValue, freeHours, nowKst) {
    var start = fromValue(inValue);
    var hours = Number(freeHours);
    if (isNaN(start) || !(hours >= 0)) return null;
    var deadline = start - hours * HOUR;
    if (deadline <= nowKst) return null;
    var d = new Date(deadline);
    return (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일 ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + '까지 무료 취소';
  }

  /** 입력 검사 — 가이드 상자와 같은 기준. 문제 없으면 '' */
  function checkStay(inValue, outValue, nowKst) {
    var a = fromValue(inValue);
    var b = fromValue(outValue);
    if (isNaN(a) || isNaN(b)) return '맡기는 때와 찾는 때를 모두 골라 주세요.';
    if (a < nowKst - 30 * 60000) return '맡기는 때가 이미 지났어요. 다시 골라 주세요.';
    if (b <= a) return '찾는 때는 맡기는 때보다 뒤여야 해요.';
    if (b - a > MAX_STAY_DAYS * DAY) return '한 번에 ' + MAX_STAY_DAYS + '일까지 볼 수 있어요.';
    var today0 = nowKst - (nowKst % DAY);
    if (a > today0 + MAX_AHEAD_DAYS * DAY) return '6개월 안의 일정만 볼 수 있어요.';
    return '';
  }

  /**
   * 견적 결과에서 이 업체 줄 고르기. 주차장을 골랐으면 그 주차장만, 안 골랐으면 가장 싼 줄.
   * 반환 { row, soldOut } — 예약할 수 있는 줄이 없고 만차 목록에 있으면 soldOut=true.
   */
  function pickRow(data, partnerId, terminal, parking) {
    var open = data && Array.isArray(data.partners) ? data.partners : [];
    var full = data && Array.isArray(data.soldOut) ? data.soldOut : [];
    function fits(p) {
      if (!p || String(p.id) !== String(partnerId)) return false;
      if (terminal && p.terminal && p.terminal !== terminal) return false;
      if (parking && p.parking && p.parking !== parking) return false;
      return true;
    }
    var best = null;
    for (var i = 0; i < open.length; i++) {
      if (!fits(open[i]) || !(Number(open[i].total) > 0)) continue;
      if (!best || Number(open[i].total) < Number(best.total)) best = open[i];
    }
    if (best) return { row: best, soldOut: false };
    for (var j = 0; j < full.length; j++) {
      if (fits(full[j])) return { row: null, soldOut: true };
    }
    return { row: null, soldOut: false };
  }

  /** 견적의 날 수 → 홈과 같은 말 (4일 → 3박 4일, 1일 → 당일) */
  function stayLabel(days) {
    var d = Number(days);
    if (!(d >= 1) || d !== Math.floor(d)) return '';
    return d === 1 ? '당일' : d - 1 + '박 ' + d + '일';
  }

  var core = {
    toValue: toValue,
    fromValue: fromValue,
    shortLabel: shortLabel,
    freeCancelLine: freeCancelLine,
    checkStay: checkStay,
    pickRow: pickRow,
    stayLabel: stayLabel,
  };
  root.AirpickPartnerBook = core;

  if (typeof document === 'undefined') return;

  var box = document.getElementById('book');
  var form = document.querySelector('form[data-partner-book]');
  if (!box || !form || !window.fetch || !window.URLSearchParams) return;

  var partnerId = box.getAttribute('data-partner') || '';
  var freeHours = Number(box.getAttribute('data-free-hours') || 24);
  var result = box.querySelector('.p-book-result');
  var goLink = box.querySelector('.p-book-go');
  var changeLink = box.querySelector('.p-book-change');
  var tabsTotal = document.querySelector('.p-tabs-total');
  var datesWrap = document.getElementById('dates');
  var sumBtn = datesWrap ? datesWrap.querySelector('.p-dates-sum') : null;
  var sumText = sumBtn ? sumBtn.querySelector('b') : null;
  var noteEl = form.querySelector('.p-dates-note');
  var errorEl = form.querySelector('.quote-error');
  var button = form.querySelector('.quote-submit');
  var els = form.elements;
  var inEl = els['in'];
  var outEl = els['out'];
  if (!partnerId || !result || !inEl || !outEl || !button) return;

  function kstNow() {
    return Date.now() + KST;
  }

  // ── 주소 칸으로 채우기. 없으면 내일 오전 10시에 맡기고 3일 뒤 같은 시각에 찾기
  var here = new URLSearchParams(location.search);
  var fromUrl = !!(here.get('in') && here.get('out'));
  var now = kstNow();
  var today0 = now - (now % DAY);
  var t = here.get('terminal');
  if ((t === 'T1' || t === 'T2') && els['terminal']) els['terminal'].value = t;
  var pk = here.get('parking');
  if ((pk === 'indoor' || pk === 'outdoor') && els['parking']) {
    for (var o = 0; o < els['parking'].options.length; o++) {
      if (els['parking'].options[o].value === pk) els['parking'].value = pk;
    }
  }
  if (fromUrl && !isNaN(fromValue(here.get('in'))) && !isNaN(fromValue(here.get('out')))) {
    inEl.value = here.get('in').slice(0, 16);
    outEl.value = here.get('out').slice(0, 16);
  }
  inEl.min = toValue(now - (now % (10 * 60000)));
  inEl.max = toValue(today0 + MAX_AHEAD_DAYS * DAY);
  outEl.max = toValue(today0 + (MAX_AHEAD_DAYS + MAX_STAY_DAYS) * DAY);
  if (!inEl.value) inEl.value = toValue(today0 + DAY + 10 * HOUR);
  if (!outEl.value) outEl.value = toValue(fromValue(inEl.value) + 3 * DAY);
  outEl.min = inEl.value;
  if (fromUrl && noteEl) noteEl.textContent = '홈에서 넣은 일정이 그대로 넘어왔어요';

  // 맡기는 때를 바꾸면 찾는 때도 같은 기간만큼 따라 움직인다 (직접 고친 뒤에는 그대로)
  var outTouched = fromUrl;
  var lastIn = fromValue(inEl.value);
  outEl.addEventListener('change', function () {
    outTouched = true;
  });
  inEl.addEventListener('change', function () {
    var next = fromValue(inEl.value);
    if (isNaN(next)) return;
    var out = fromValue(outEl.value);
    var stay = !isNaN(out) && !isNaN(lastIn) && out > lastIn ? out - lastIn : 3 * DAY;
    if (!outTouched || isNaN(out) || out <= next) outEl.value = toValue(next + stay);
    outEl.min = inEl.value;
    lastIn = next;
  });

  // ── 폰: 일정 줄을 한 줄 요약으로 접어 두고 「바꾸기」로 편다 (PC는 늘 펼쳐 있음 — seo.css)
  function selectedText(name) {
    var sel = els[name];
    if (!sel || !sel.options || sel.selectedIndex < 0) return '';
    return sel.options[sel.selectedIndex].text;
  }
  function updateSummary() {
    if (!sumText) return;
    sumText.textContent =
      [selectedText('terminal'), selectedText('parking')].filter(Boolean).join(' · ') +
      ' · ' + shortLabel(inEl.value) + ' → ' + shortLabel(outEl.value);
  }
  function collapse(on) {
    if (!datesWrap || !sumBtn) return;
    if (on) datesWrap.classList.add('is-collapsed');
    else datesWrap.classList.remove('is-collapsed');
    sumBtn.setAttribute('aria-expanded', on ? 'false' : 'true');
  }
  if (sumBtn && datesWrap) {
    sumBtn.hidden = false;
    updateSummary();
    collapse(true);
    sumBtn.addEventListener('click', function () {
      collapse(!datesWrap.classList.contains('is-collapsed'));
    });
  }
  if (changeLink && datesWrap) {
    changeLink.addEventListener('click', function (e) {
      e.preventDefault();
      collapse(false);
      try {
        datesWrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (_) {
        datesWrap.scrollIntoView();
      }
      try {
        inEl.focus({ preventScroll: true });
      } catch (_) {}
    });
  }

  function showError(msg) {
    if (!errorEl) return;
    errorEl.textContent = msg;
    errorEl.hidden = !msg;
    if (msg) collapse(false);
  }

  function params() {
    var q = new URLSearchParams();
    var fields = ['terminal', 'parking', 'in', 'out'];
    for (var i = 0; i < fields.length; i++) {
      var el = els[fields[i]];
      if (el && el.value) q.set(fields[i], el.value);
    }
    return q;
  }

  /** 같은 사이트 주소는 앞부분을 떼고, 유입 표시는 업체 페이지로 */
  function samePath(url) {
    try {
      var u = new URL(url, location.href);
      u.searchParams.set('src', 'partner_page');
      return u.pathname + u.search + u.hash;
    } catch (_) {
      return url;
    }
  }

  function bookingHref(q) {
    var b = new URLSearchParams(q.toString());
    b.set('partner', partnerId);
    b.set('src', 'partner_page');
    return '/?' + b.toString();
  }

  /** 예약 카드·메뉴줄·아래·폰 하단 고정 「예약하기」를 모두 같은 날짜로 */
  function retargetBookLinks(href) {
    var prefix = '/?partner=' + encodeURIComponent(partnerId);
    var links = document.querySelectorAll('a[href]');
    for (var i = 0; i < links.length; i++) {
      var h = links[i].getAttribute('href') || '';
      var mine = links[i].getAttribute('data-book-link') === '1' || h.indexOf(prefix) === 0;
      if (!mine || links[i] === goLink) continue;
      // 한 번 바꾼 링크는 표시해 두고 다음 계산 때도 다시 바꾼다
      links[i].setAttribute('data-book-link', '1');
      links[i].setAttribute('href', href);
    }
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function setGo(label, href, alt) {
    if (!goLink) return;
    goLink.textContent = label;
    goLink.setAttribute('href', href);
    if (alt) goLink.classList.add('is-alt');
    else goLink.classList.remove('is-alt');
  }

  function setTabsTotal(prefix, amount) {
    if (!tabsTotal) return;
    tabsTotal.textContent = prefix || '';
    if (amount) tabsTotal.appendChild(el('strong', '', amount));
  }

  var LOT = { indoor: '실내', outdoor: '야외' };

  function render(data, q) {
    result.textContent = '';
    var picked = pickRow(data, partnerId, q.get('terminal'), q.get('parking'));
    var query = (data && data.query) || {};
    var stay = stayLabel(query.days);
    var period = shortLabel(q.get('in')) + ' → ' + shortLabel(q.get('out'));
    updateSummary();
    button.textContent = '요금 다시 계산';

    if (!picked.row) {
      result.appendChild(el('p', 'p-book-cond', stay ? stay + ' · ' + period : period));
      result.appendChild(
        el(
          'p',
          'p-book-empty',
          picked.soldOut
            ? '이 일정은 만차예요. 날짜·시각이나 보관을 바꿔 보시거나 다른 업체와 비교해 보세요.'
            : '이 일정·보관으로는 예약을 받지 않아요. 조건을 바꿔 보세요.'
        )
      );
      setGo('이 일정으로 다른 업체 비교', '/?' + q.toString(), true);
      setTabsTotal('', '');
      collapse(false);
      return;
    }

    var row = picked.row;
    var terminal = row.terminal || q.get('terminal');
    var cond = [terminal === 'T2' ? '2터미널' : '1터미널', LOT[row.parking] || '', stay].filter(Boolean).join(' · ');
    result.appendChild(el('p', 'p-book-cond', cond));
    result.appendChild(el('p', 'p-book-period', period));
    result.appendChild(el('p', 'p-book-total', won(row.total)));
    result.appendChild(el('p', 'p-book-sub', '총액 · 야간·터미널 추가요금 포함'));
    var cancel = freeCancelLine(q.get('in'), freeHours, kstNow());
    if (cancel) result.appendChild(el('p', 'p-book-cancel', cancel));
    var href = row.bookingUrl ? samePath(row.bookingUrl) : bookingHref(q);
    setGo('예약하기', href, false);
    setTabsTotal((stay ? stay + ' ' : '') + '총액 ', won(row.total));
    retargetBookLinks(href);
    collapse(true);

    // 주소를 지금 일정으로 — 새로고침·공유해도 같은 화면
    try {
      var next = new URLSearchParams(location.search);
      q.forEach(function (v, k) {
        next.set(k, v);
      });
      history.replaceState(null, '', location.pathname + '?' + next.toString() + location.hash);
    } catch (_) {}
  }

  var busy = false;
  function run(byUser) {
    if (busy) return;
    var msg = checkStay(inEl.value, outEl.value, kstNow());
    showError(msg);
    if (msg) return;
    var q = params();
    busy = true;
    button.setAttribute('aria-busy', 'true');
    var label = button.textContent;
    button.textContent = '요금 확인 중…';
    function done() {
      busy = false;
      button.removeAttribute('aria-busy');
      if (button.textContent === '요금 확인 중…') button.textContent = label;
    }
    var api = new URLSearchParams(q.toString());
    api.set('partner', partnerId);
    fetch('/api/quote?' + api.toString(), { headers: { Accept: 'application/json' }, credentials: 'omit' })
      .then(function (res) {
        return res.json().then(function (data) {
          return { ok: res.ok, data: data };
        });
      })
      .then(function (r) {
        if (!r.ok) {
          done();
          showError((r.data && r.data.message) || '요금을 불러오지 못했어요. 날짜를 다시 확인해 주세요.');
          return;
        }
        render(r.data, q);
        done();
      })
      .catch(function () {
        // 불러오기 실패 → 예약 화면으로 같은 칸을 넘긴다
        done();
        var href = bookingHref(q);
        setGo('예약하기', href, false);
        retargetBookLinks(href);
        if (byUser) form.submit();
        else showError('요금을 불러오지 못했어요. 「요금 계산」을 누르면 예약 화면에서 확인돼요.');
      });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    run(true);
  });

  if (fromUrl) {
    var first = bookingHref(params());
    setGo('예약하기', first, false);
    retargetBookLinks(first);
    run(false);
  }

  // ── 메뉴줄: 지금 보고 있는 칸에 밑줄
  var tabLinks = document.querySelectorAll('.p-tabs-links a[href^="#"]');
  if (tabLinks.length && 'IntersectionObserver' in window) {
    var seen = {};
    var watcher = new IntersectionObserver(
      function (entries) {
        for (var i = 0; i < entries.length; i++) seen[entries[i].target.id] = entries[i].isIntersecting;
        var current = '';
        for (var k = 0; k < tabLinks.length; k++) {
          var id = tabLinks[k].getAttribute('href').slice(1);
          if (seen[id] && !current) current = id;
        }
        for (var m = 0; m < tabLinks.length; m++) {
          var on = current && tabLinks[m].getAttribute('href') === '#' + current;
          if (on) tabLinks[m].setAttribute('aria-current', 'true');
          else tabLinks[m].removeAttribute('aria-current');
        }
      },
      { rootMargin: '-90px 0px -55% 0px' }
    );
    for (var n = 0; n < tabLinks.length; n++) {
      var target = document.getElementById(tabLinks[n].getAttribute('href').slice(1));
      if (target) watcher.observe(target);
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
