/**
 * /partnership/ 제휴 문의 폼 2개 (광고 제휴 · 홍보 파트너 사전 신청)
 * → /api/partner-application (B2B submitPartnerApplication) 에 type: 'ad' | 'affiliate' 로 보낸다.
 * type 이 없으면 기존 입점 상담 신청(/join)으로 처리된다.
 */
(function () {
  function digits(s) {
    return String(s || '').replace(/\D/g, '');
  }
  function val(form, name) {
    var el = form.elements[name];
    return el && 'value' in el ? String(el.value || '').trim() : '';
  }
  function setMsg(el, text, kind) {
    el.textContent = text;
    el.className = 'pt-msg' + (kind ? ' ' + kind : '');
  }
  var forms = document.querySelectorAll('form.pt-form');
  Array.prototype.forEach.call(forms, function (form) {
    var msg = form.querySelector('.pt-msg');
    var btn = form.querySelector('button[type=submit]');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var type = form.getAttribute('data-type');
      var phone = digits(val(form, 'phone'));
      var payload = {
        type: type,
        companyName: val(form, 'companyName'),
        contactName: val(form, 'contactName'),
        phone: phone,
        email: val(form, 'email'),
        period: val(form, 'period'),
        channels: val(form, 'channels'),
        memo: val(form, 'memo'),
        slots: Array.prototype.map.call(form.querySelectorAll('input[name=slots]:checked'), function (c) {
          return c.value;
        }),
        consent: !!(form.elements.consent && form.elements.consent.checked),
      };
      if (!payload.contactName || !phone || (type === 'ad' && !payload.companyName) || (type === 'affiliate' && !payload.channels)) {
        setMsg(msg, '필수 항목(*)을 모두 입력해 주세요.', 'err');
        return;
      }
      if (phone.length < 9 || phone.length > 11) {
        setMsg(msg, '연락처를 확인해 주세요.', 'err');
        return;
      }
      if (!payload.consent) {
        setMsg(msg, '개인정보 수집·이용에 동의해 주세요.', 'err');
        return;
      }
      btn.disabled = true;
      setMsg(msg, '보내는 중…', '');
      fetch('/api/partner-application', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            if (!res.ok) throw new Error(data && data.error ? data.error : 'server_error');
          });
        })
        .then(function () {
          form.reset();
          setMsg(msg, '신청이 접수됐어요. 영업일 기준으로 순서대로 연락드릴게요.', 'ok');
        })
        .catch(function (err) {
          var code = err && err.message;
          setMsg(
            msg,
            code === 'invalid_phone'
              ? '연락처를 확인해 주세요.'
              : code === 'missing_fields' || code === 'consent_required'
                ? '필수 항목을 모두 입력해 주세요.'
                : '잠시 후 다시 시도해 주세요. 카카오 채널로도 문의할 수 있어요.',
            'err'
          );
        })
        .then(function () {
          btn.disabled = false;
        });
    });
  });
})();
