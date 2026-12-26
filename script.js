{
  const settings = window.WAITLIST || {};
  const $ = id => document.getElementById(id);
  const form = $('waitlist-form');
  const button = form.querySelector('button[type=submit]');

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
  // Once a field has been marked wrong, clear the message as soon as it is fixed.
  $('name').addEventListener('input', () => { if (!$('name-error').hidden) nameOk(); });
  $('email').addEventListener('input', () => { if (!$('email-error').hidden) emailOk(); });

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
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    $('status').textContent = '';
    const valid = [nameOk(), emailOk()];
    if (valid.includes(false)) { $(valid[0] ? 'email' : 'name').focus(); return; }

    const entry = {
      name: $('name').value.trim(),
      email: $('email').value.trim().toLowerCase(),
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
      if (!settings.preview) await save(entry);
      $('done-text').textContent = settings.preview
        ? 'This is a preview, so nothing was saved. On the live page we’ll write to ' + entry.email + ' when Cropedibles opens.'
        : 'We’ll write to ' + entry.email + ' when Cropedibles opens.';
      form.reset();
      showProducts();
      form.hidden = true;
      $('done').hidden = false;
      $('done').focus();
    } catch {
      $('status').textContent = 'We couldn’t save that. Check your connection and try again.';
    } finally {
      button.disabled = false;
      button.textContent = 'Join the waitlist';
    }
  });
}
