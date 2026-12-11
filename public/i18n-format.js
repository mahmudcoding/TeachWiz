// Helpers for translated text built from templates. No DOM here, so the tests can import this module.

// Fills {name} placeholders: fill('{count} reviews', { count: 5 }) gives '5 reviews'. Unknown names stay as written.
export function fill(template, values = {}) {
  return template.replace(/\{(\w+)\}/g, (match, name) => (Object.hasOwn(values, name) ? String(values[name]) : match));
}

// The plural form a count takes in a language: 'one', 'few', 'many' or 'other'.
// Russian uses all four (1 отзыв, 2 отзыва, 5 отзывов); English and Uzbek use 'one' and 'other'.
export function pluralForm(lang, count) {
  try { return new Intl.PluralRules(lang).select(count); } catch { return count === 1 ? 'one' : 'other'; }
}

// Whole numbers with spaces between thousands in every language, as the design shows prices: 450 000.
export const amount = (value) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value).replaceAll(',', ' ');
