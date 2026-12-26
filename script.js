{
  const settings = window.WAITLIST || {};
  const $ = id => document.getElementById(id);
  const form = $('waitlist-form');
  const button = form.querySelector('button[type=submit]');

  $('year').textContent = new Date().getFullYear();

  const role = () => form.elements.role.value;
  const showProducts = () => { $('products-field').hidden = role() === 'buy'; };
  form.addEventListener('change', showProducts);
  showProducts();

  // "Join as a buyer / seller" picks the matching option in the form.
  for (const link of document.querySelectorAll('[data-role]')) {
    link.addEventListener('click', () => {
      reset();
      $('role-' + link.dataset.role).checked = true;
      showProducts();
      $('name').focus({ preventScroll: true });
    });
  }

  for (const link of document.querySelectorAll('[data-focus]')) {
    link.addEventListener('click', () => { reset(); $('name').focus({ preventScroll: true }); });
  }

  const check = (id, ok) => {
    $(id).setAttribute('aria-invalid', String(!ok));
    $(id + '-error').hidden = ok;
    return ok;
  };
  const nameOk = () => check('name', $('name').value.trim() !== '');
  const emailOk = () => check('email', /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($('email').value.trim()));
  const phoneOk = () => {
    const phone = $('phone').value.trim();
    const digits = phone.replace(/\D/g, '').length;
    return check('phone', phone === '' || (/^\+?[\d\s().-]+$/.test(phone) && digits >= 7 && digits <= 15));
  };
  // Once a field has been marked wrong, clear the message as soon as it is fixed.
  $('name').addEventListener('input', () => { if (!$('name-error').hidden) nameOk(); });
  $('email').addEventListener('input', () => { if (!$('email-error').hidden) emailOk(); });

  $('phone').addEventListener('input', () => { if (!$('phone-error').hidden) phoneOk(); });

  function reset() {
    $('done').hidden = true;
    form.hidden = false;
    $('status').textContent = '';
  }
  $('again').addEventListener('click', () => { reset(); $('name').focus(); });

  async function save(entry) {
    // Sent as text/plain because Apps Script cannot answer a CORS preflight.
    const response = await fetch(settings.endpoint, {
      method: 'POST',
      body: JSON.stringify(entry),
      signal: AbortSignal.timeout(20000),
    });
    const result = await response.json();
    if (!result.ok) throw new Error(result.error || 'Not saved');
    return Boolean(result.emailed);
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    $('status').textContent = '';
    const valid = [nameOk(), emailOk(), phoneOk()];
    if (valid.includes(false)) { $(['name', 'email', 'phone'][valid.indexOf(false)]).focus(); return; }

    const entry = {
      name: $('name').value.trim(),
      email: $('email').value.trim().toLowerCase(),
      phone: $('phone').value.trim(),
      role: role(),
      products: role() === 'buy' ? '' : $('products').value.trim(),
      website: $('website').value,
    };
    if (!settings.endpoint && !settings.preview) {
      $('status').textContent = 'Sign-ups aren’t open just yet. Please check back soon.';
      return;
    }

    button.disabled = true;
    button.textContent = 'Joining…';
    try {
      const emailed = settings.preview ? false : await save(entry);
      const first = entry.role === 'sell' ? 'open a store' : entry.role === 'both' ? 'shop and sell' : 'shop';
      $('done-title').textContent = 'You’re on the list, ' + entry.name.split(/\s+/)[0] + '.';
      $('done-text').textContent = (settings.preview ? 'This is a preview, so nothing was saved. On the live page, we’ll' : 'We’ll')
        + ' email ' + entry.email + ' when The Edible Shop opens, so you can be among the first to ' + first + '.'
        + (emailed ? ' We’ve sent you a welcome email too. If you can’t see it, check your spam folder.' : '');
      form.reset();
      showProducts();
      form.hidden = true;
      $('done').hidden = false;
      $('done').focus({ preventScroll: true });
      $('done').scrollIntoView({ block: 'center' });
    } catch {
      $('status').textContent = 'We couldn’t save that. Check your connection and try again.';
    } finally {
      button.disabled = false;
      button.textContent = 'Join the waitlist';
    }
  });

  // Ease sections in on scroll. Anything already on screen stays put, and nothing is hidden without this script.
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const arrivals = new IntersectionObserver(entries => {
      entries.filter(entry => entry.isIntersecting).forEach((entry, i) => {
        const el = entry.target;
        arrivals.unobserve(el);
        el.style.setProperty('--delay', i * 0.09 + 's');
        el.classList.add('arriving');
        el.classList.remove('waiting');
        // Hand the element back to its own hover styles once it has arrived.
        setTimeout(() => el.classList.remove('arriving'), 1000 + i * 90);
      });
    }, { rootMargin: '0px 0px -4% 0px' });
    const parts = '.why h2, .reasons article, .shelves h2, .tiles article, .sides article, .table > div, .signup, .privacy > *';
    for (const el of document.querySelectorAll(parts)) {
      if (el.getBoundingClientRect().top < innerHeight) continue;
      el.classList.add('waiting');
      arrivals.observe(el);
    }
  }
}
