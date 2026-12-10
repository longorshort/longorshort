// "Make the call" widget on the static SEO pages.
document.querySelectorAll('.try').forEach(t => {
  t.addEventListener('click', e => {
    const b = e.target.closest('[data-call]'); if (!b || t.classList.contains('done')) return;
    const ok = b.dataset.call === t.dataset.ans; t.classList.add('done', ok ? 'ok' : 'no');
    t.querySelector('.pre').hidden = true; t.querySelector('.post').hidden = false;
    const v = t.querySelector('.verdict'); v.hidden = false;
    v.querySelector('.v').textContent = ok ? 'You called it.' : 'The market went the other way.';
    b.classList.add('picked');
    try { window.va && window.va('event', { name: 'seo_call', data: { ok } }) } catch (_) {}
  });
});
