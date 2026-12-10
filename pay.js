/*
 * Payment page. This form collects what the centre needs and the API saves it, then Stripe's embedded Checkout
 * takes the card or PayTo details inside this page, in Stripe's own secure frame. Only Stripe's webhook marks a
 * payment paid, so the thank-you shown here records nothing. A payment method that must redirect comes back
 * with ?paid=1.
 */
(function () {
  const form = document.querySelector('[data-pay]');
  if (!form) return;

  const isZh = document.documentElement.lang.startsWith('zh');
  const TEXT = isZh ? {
    required: '请填写此项。', email: '请输入有效的邮箱地址。', mobile: '请输入有效的手机号码。',
    offline: '在线缴费暂未开通。',
    humanCheck: '请先完成人机验证。', failed: '无法继续付款，请重试。', paid: '谢谢！您的付款正在确认中。',
  } : {
    required: 'Please fill in this field.', email: 'Please enter a valid email address.',
    mobile: 'Please enter a valid mobile number.',
    offline: 'Online payments aren’t available yet.', humanCheck: 'Please complete the check that you’re not a robot.',
    failed: 'We couldn’t continue to payment. Please try again.', paid: 'Thank you. Your payment is being confirmed.',
  };
  const money = new Intl.NumberFormat(isZh ? 'zh-CN' : 'en-AU', { style: 'currency', currency: 'AUD' });

  const item = form.querySelector('#pay-item');
  const email = form.querySelector('#pay-email');
  const studentFirst = form.querySelector('#pay-student-first');
  const studentLast = form.querySelector('#pay-student-last');
  const payer = form.querySelector('#pay-payer');
  const mobile = form.querySelector('#pay-mobile');
  const total = form.querySelector('[data-total]');
  const submit = form.querySelector('[type="submit"]');
  const formError = form.querySelector('[data-form-error]');
  const done = form.parentElement.querySelector('.pay-done');
  const status = form.parentElement.querySelector('[data-pay-status]');
  const checkoutPanel = form.parentElement.querySelector('[data-checkout]');

  if (new URLSearchParams(location.search).has('paid')) {
    showPaid();
    return;
  }

  removeEndedPackages();
  // The $1 test item is for checking live payments; only pay.html?test shows it.
  if (!new URLSearchParams(location.search).has('test')) item.querySelector('[data-test]').remove();
  item.addEventListener('change', update);
  update();

  if (!window.siteApi.isConfigured()) {
    submit.disabled = true;
    formError.textContent = TEXT.offline;
    return;
  }
  const humanCheck = window.siteApi.createHumanCheck(form.querySelector('[data-human-check]'));
  form.addEventListener('submit', handleSubmit);
  // A fresh submission makes a new Stripe session; the abandoned one expires and stays out of the CSV.
  checkoutPanel.querySelector('[data-change-details]').addEventListener('click', () => location.reload());

  // data-until is the last day a package is sold, in Melbourne time. en-CA writes dates as YYYY-MM-DD.
  function removeEndedPackages() {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Melbourne' }).format(new Date());
    item.querySelectorAll('[data-until]').forEach((option) => {
      if (option.dataset.until < today) option.remove();
    });
  }

  function update() {
    form.querySelectorAll('[data-package]').forEach((details) => {
      details.hidden = details.dataset.package !== item.value;
    });
    total.textContent = money.format(item.selectedOptions[0].dataset.price);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    formError.textContent = '';
    const errors = [
      [studentFirst, studentFirst.value.trim() ? '' : TEXT.required],
      [studentLast, studentLast.value.trim() ? '' : TEXT.required],
      [payer, payer.value.trim().length > 1 ? '' : TEXT.required],
      [email, getEmailError()],
      [mobile, getMobileError()],
    ];
    errors.forEach(([field, message]) => {
      field.setAttribute('aria-invalid', String(Boolean(message)));
      form.querySelector(`#${field.id}-error`).textContent = message;
    });
    const firstInvalid = errors.find(([, message]) => message);
    if (firstInvalid) {
      firstInvalid[0].focus();
      return;
    }
    if (!humanCheck.getToken()) {
      formError.textContent = TEXT.humanCheck;
      return;
    }

    submit.disabled = true;
    try {
      const payment = await window.siteApi.post('/payments', {
        // The server charges its own price for each item, so no amount is sent.
        item: item.value,
        // The API keeps one studentName, so the two boxes are joined here.
        studentName: `${studentFirst.value.trim()} ${studentLast.value.trim()}`,
        payerName: payer.value.trim(),
        payerEmail: email.value.trim(),
        payerMobile: mobile.value.trim(),
        turnstileToken: humanCheck.getToken(),
      });
      await showCheckout(payment);
    } catch {
      submit.disabled = false;
      humanCheck.reset();
      formError.textContent = TEXT.failed;
    }
  }

  async function showCheckout({ clientSecret, publishableKey, stripeAccountId }) {
    const stripe = window.Stripe(publishableKey, { stripeAccount: stripeAccountId });
    const checkout = await stripe.createEmbeddedCheckoutPage({
      fetchClientSecret: async () => clientSecret,
      onComplete: showPaid,
    });
    form.hidden = true;
    checkoutPanel.hidden = false;
    checkout.mount('#checkout');
    checkoutPanel.scrollIntoView();
  }

  function showPaid() {
    form.hidden = true;
    checkoutPanel.hidden = true;
    done.hidden = false;
    done.focus();
    status.textContent = TEXT.paid;
  }

  function getEmailError() {
    if (email.validity.valueMissing) return TEXT.required;
    return email.validity.typeMismatch ? TEXT.email : '';
  }

  function getMobileError() {
    if (mobile.validity.valueMissing) return TEXT.required;
    return mobile.validity.patternMismatch ? TEXT.mobile : '';
  }
})();
