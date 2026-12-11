// Untranslated interface text on the current page (run in the browser console after switching language).
// Counts strings that TeachWiz itself generates; text typed by providers (names, titles, subjects,
// city, schedule) and the exam names IELTS and SAT are not counted.
(() => {
  const cyrillic = /[Ѐ-ӿ]/, latin = /[A-Za-z]{2,}/;
  const allowed = /^(IELTS|SAT|Telegram|Math|Physics|Programming|Python|Математика)$/;
  const visible = (el) => el.offsetParent !== null || getComputedStyle(el).position === 'fixed';
  const ui = [];
  const take = (el) => { const text = el.textContent.trim(); if (text && visible(el)) ui.push(text); };
  for (const card of document.querySelectorAll('.catalog-card')) {
    card.querySelectorAll('.tag, .price, .price-note, .catalog-rating, .verified, .card-price .btn').forEach(take);
    card.querySelectorAll('.muted').forEach((el) => { if (/review|отзыв|sharh/i.test(el.textContent)) take(el); });
    const level = card.querySelector('.card-subject')?.textContent.split(' · ').at(-1);
    if (level) ui.push(level);
  }
  const detail = document.getElementById('listing-detail');
  if (detail) detail.querySelectorAll(':scope > .eyebrow, :scope > .tags .tag, :scope > .catalog-rating, :scope > .muted, section.panel:not(.trial-panel) h2, dt, dd, .listing-contact-actions .btn, section.panel:not(.trial-panel) > p:not(.listing-description)').forEach(take);
  for (const id of ['results-title', 'catalog-status']) { const el = document.getElementById(id); if (el) take(el); }
  const english = ui.filter((text) => latin.test(text) && !cyrillic.test(text) && !allowed.test(text)
    && !/^\+?\d[\d ]*$/.test(text) && !/^@/.test(text) && !/Avenue|Yunusabad|Tashkent|Amir Temur|floor|Mon ·/.test(text));
  return { page: location.pathname, lang: document.documentElement.lang, uiStrings: ui.length, english: english.length,
    share: `${Math.round(100 * english.length / Math.max(1, ui.length))}%`, examples: [...new Set(english)] };
})();
