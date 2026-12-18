/**
 * 가이드 「내 일정으로 요금 보기」 상자 (2026-12-18, docs/work/guide-redesign-plan.md)
 *
 * - 날짜를 넣고 「요금 보기」 → 같은 사이트의 /api/quote 를 불러 상자 아래에 결과를 그린다.
 * - 이 파일이 안 돌거나 불러오기가 실패하면 보통 양식처럼 /quote 페이지로 넘어간다(같은 결과).
 * - 화면에 넣는 글자는 모두 textContent — 업체 이름 등을 HTML 로 해석하지 않는다.
 * - 이름·연락처·차량번호는 받지 않는다. 주소에 넣는 것은 터미널·주차장·날짜·유입 표시뿐.
 */
(function () {
  'use strict';

  var form = document.querySelector('form[data-quote-box]');
  if (!form || !window.fetch || !window.URLSearchParams) return;

  var box = document.getElementById('quote-box');
  var results = box ? box.querySelector('.quote-results') : null;
  var errorEl = form.querySelector('.quote-error');
  var button = form.querySelector('.quote-submit');
  var inEl = form.elements['in'];
  var outEl = form.elements['out'];
  if (!results || !inEl || !outEl || !button) return;

  var HOUR = 3600000;
  var DAY = 24 * HOUR;
  var KST = 9 * HOUR;
  var MAX_AHEAD_DAYS = 184;
  var MAX_STAY_DAYS = 90;
  var SHOW_MAX = 3;
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];

  function pad(n) {
    return (n < 10 ? '0' : '') + n;
  }
  /** 한국 시각 'YYYY-MM-DDTHH:mm' ↔ 계산용 숫자 (기기 시간대와 관계없이) */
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
  function kstNow() {
    return Date.now() + KST;
  }
  function label(v) {
    var ms = fromValue(v);
    if (isNaN(ms)) return v;
    var d = new Date(ms);
    return (
      (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + '(' + WEEK[d.getUTCDay()] + ') ' +
      pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes())
    );
  }
  function won(n) {
    return Number(n).toLocaleString('ko-KR') + '원';
  }

  // ── 처음 값: 내일 오전 10시에 맡기고 3일 뒤 같은 시각에 찾기 (바로 눌러 볼 수 있게)
  var now = kstNow();
  var today0 = now - (now % DAY);
  inEl.min = toValue(now - (now % (10 * 60000)));
  inEl.max = toValue(today0 + MAX_AHEAD_DAYS * DAY);
  outEl.max = toValue(today0 + (MAX_AHEAD_DAYS + MAX_STAY_DAYS) * DAY);
  if (!inEl.value) inEl.value = toValue(today0 + DAY + 10 * HOUR);
  if (!outEl.value) outEl.value = toValue(fromValue(inEl.value) + 3 * DAY);
  outEl.min = inEl.value;

  // 맡기는 때를 바꾸면 찾는 때도 같은 기간만큼 따라 움직인다 (직접 고친 뒤에는 그대로 둔다)
  var outTouched = false;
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

  function showError(msg) {
    errorEl.textContent = msg;
    errorEl.hidden = !msg;
  }

  function check() {
    var a = fromValue(inEl.value);
    var b = fromValue(outEl.value);
    if (isNaN(a) || isNaN(b)) return '맡기는 때와 찾는 때를 모두 골라 주세요.';
    if (a < kstNow() - 30 * 60000) return '맡기는 때가 이미 지났어요. 다시 골라 주세요.';
    if (b <= a) return '찾는 때는 맡기는 때보다 뒤여야 해요.';
    if (b - a > MAX_STAY_DAYS * DAY) return '한 번에 ' + MAX_STAY_DAYS + '일까지 볼 수 있어요.';
    if (a > today0 + MAX_AHEAD_DAYS * DAY) return '6개월 안의 일정만 볼 수 있어요.';
    return '';
  }

  function params() {
    var q = new URLSearchParams();
    var fields = ['terminal', 'parking', 'in', 'out', 'src'];
    for (var i = 0; i < fields.length; i++) {
      var el = form.elements[fields[i]];
      if (el && el.value) q.set(fields[i], el.value);
    }
    return q;
  }

  /**
   * 같은 사이트 주소는 앞부분을 떼어 지금 보고 있는 주소 그대로 이동.
   * 유입 표시(src)는 이 가이드 이름으로 다시 적는다 (가이드 → 예약 숫자가 맞게).
   */
  function samePath(url, src) {
    try {
      var u = new URL(url, location.href);
      if (src) u.searchParams.set('src', src);
      return u.pathname + u.search + u.hash;
    } catch (_) {
      return url;
    }
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function lotLabel(p) {
    var t = p.terminal === 'T2' ? '2터미널' : '1터미널';
    var l = p.parking === 'indoor' ? '실내' : p.parking === 'outdoor' ? '야외' : '';
    return l ? t + ' ' + l : t;
  }

  function render(data, q) {
    results.textContent = '';
    var open = Array.isArray(data.partners) ? data.partners : [];
    var full = Array.isArray(data.soldOut) ? data.soldOut : [];
    var query = data.query || {};
    var days = query.days ? ' · ' + query.days + '일 요금' : '';
    results.appendChild(
      el('p', 'quote-period', label(query['in'] || q.get('in')) + ' 맡김 → ' + label(query.out || q.get('out')) + ' 찾음' + days)
    );

    if (!open.length) {
      results.appendChild(
        el('p', 'q-note', '이 일정에 예약할 수 있는 업체가 없어요. 날짜·시각이나 주차장을 바꿔 보시거나 고객센터(0507-1328-5746, 09:00~18:00)에 물어 보세요.')
      );
    }

    for (var i = 0; i < open.length && i < SHOW_MAX; i++) {
      var p = open[i];
      var item = el('div', 'quote-item');
      var left = el('div');
      left.appendChild(el('p', 'q-name', p.name));
      left.appendChild(el('p', 'q-meta', lotLabel(p) + (p.handoffText ? ' · ' + p.handoffText : '')));
      var right = el('div', 'q-right');
      right.appendChild(el('p', 'q-price', won(p.total)));
      var book = el('a', 'q-book', '예약하기 ›');
      book.href = samePath(p.bookingUrl, q.get('src'));
      right.appendChild(book);
      item.appendChild(left);
      item.appendChild(right);
      results.appendChild(item);
    }

    if (full.length) {
      var names = [];
      // 같은 업체가 다른 주차장은 비어 있을 수 있어 「야외」「실내」를 같이 적는다
      for (var j = 0; j < full.length; j++) {
        var lot = full[j].parking === 'indoor' ? '실내' : full[j].parking === 'outdoor' ? '야외' : '';
        names.push(full[j].name + (lot ? '(' + lot + ')' : ''));
      }
      results.appendChild(el('p', 'q-note', '만차: ' + names.join(', ')));
    }

    if (open.length) {
      results.appendChild(el('p', 'q-note', '금액은 현장 결제 기준이에요. 남은 자리와 금액은 예약 화면에서 마지막으로 확인돼요.'));
    }

    // 같은 업체가 실내·야외 두 줄로 나올 수 있어 업체 수는 따로 센다
    var ids = {};
    var companies = 0;
    for (var k = 0; k < open.length; k++) {
      if (!ids[open[k].id]) {
        ids[open[k].id] = true;
        companies++;
      }
    }
    var all = el('a', 'cta', open.length > SHOW_MAX ? '업체 ' + companies + '곳 전부 비교하기' : '이 일정으로 업체 비교하기');
    all.href = '/?' + q.toString();
    results.appendChild(all);
  }

  var busy = false;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (busy) return;
    var msg = check();
    showError(msg);
    if (msg) return;
    var q = params();
    busy = true;
    button.setAttribute('aria-busy', 'true');
    var buttonText = button.textContent;
    button.textContent = '요금 확인 중…';

    function done() {
      busy = false;
      button.removeAttribute('aria-busy');
      button.textContent = buttonText;
    }

    fetch('/api/quote?' + q.toString(), { headers: { Accept: 'application/json' }, credentials: 'omit' })
      .then(function (res) {
        return res.json().then(function (data) {
          return { ok: res.ok, data: data };
        });
      })
      .then(function (r) {
        done();
        if (!r.ok) {
          showError((r.data && r.data.message) || '요금을 불러오지 못했어요. 날짜를 다시 확인해 주세요.');
          return;
        }
        render(r.data, q);
        try {
          results.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } catch (_) {}
      })
      .catch(function () {
        // 불러오기 실패 → 견적 페이지로 넘어가 같은 내용을 보여 준다
        done();
        form.submit();
      });
  });
})();
