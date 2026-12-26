// The same email and phone rules are in scripts/google-sheets.gs. Change them in both places.
const EMAIL = /^(?=[^@]{1,64}@)[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;

// Returns the number in international form, or '' if it isn't a valid phone number.
function phoneNumber(value) {
  const number = value.replace(/[\s().-]/g, '').replace(/^00/, '+');
  if (/(\d)\1{7}/.test(number)) return '';
  const nigerian = number.match(/^(?:\+?234)?0?([789][01]\d{8})$/);
  if (nigerian) return '+234' + nigerian[1];
  return /^\+(?!234)[1-9]\d{7,14}$/.test(number) ? number : '';
}

// Common slips in email domains, and what the person most likely meant.
const TYPOS = {
  'gmail.com': ['gmial.com', 'gmai.com', 'gmal.com', 'gmil.com', 'gamil.com', 'gnail.com', 'gmaill.com', 'gmail.con', 'gmail.co', 'gmail.cm', 'gmail.om', 'gmail.comm', 'gmail.ng'],
  'yahoo.com': ['yaho.com', 'yahooo.com', 'yhaoo.com', 'yahoo.con', 'yahoo.co', 'yahoo.cm'],
  'hotmail.com': ['hotmial.com', 'hotmal.com', 'hotmai.com', 'hotmail.con', 'hotmail.co'],
  'outlook.com': ['outlok.com', 'outllok.com', 'outlook.con', 'outlook.co'],
  'icloud.com': ['iclod.com', 'icloud.con', 'icloud.co'],
};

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

  const messages = { email: $('email-error').textContent, phone: $('phone-error').textContent };
  const check = (id, ok, message = messages[id]) => {
    $(id).setAttribute('aria-invalid', String(!ok));
    if (message) $(id + '-error').textContent = message;
    $(id + '-error').hidden = ok;
    return ok;
  };
  const nameOk = () => check('name', $('name').value.trim() !== '');
  const emailOk = () => {
    const email = $('email').value.trim().toLowerCase();
    const [user, domain] = email.split('@');
    const meant = Object.keys(TYPOS).find(right => TYPOS[right].includes(domain));
    if (meant) return check('email', false, 'Did you mean ' + user + '@' + meant + '?');
    return check('email', EMAIL.test(email));
  };
  const phoneOk = () => {
    const phone = $('phone').value.trim();
    return check('phone', phone === '' || phoneNumber(phone) !== '');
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
    if (!result.ok) throw Object.assign(new Error(result.error || 'Not saved'), { field: result.field });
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
      phone: phoneNumber($('phone').value),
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
    } catch (error) {
      if (error.field === 'email' || error.field === 'phone') {
        check(error.field, false, error.field === 'email' ? 'We couldn’t find ' + entry.email.split('@')[1] + '. Check the part after the @.' : undefined);
        $(error.field).focus();
      } else {
        $('status').textContent = 'We couldn’t save that. Check your connection and try again.';
      }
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
