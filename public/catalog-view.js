import { preparationCategories, providerTypes, skillLevels, instructionLanguages, deliveryModes } from './catalog-options.js';
import { optionKeys } from './catalog-labels.js';
import { t, currentLanguage } from './i18n.js';
import { fill, pluralForm, amount } from './i18n-format.js';
import { isSaved, setSaved } from './saved-listings.js';

// Listing text is built from locale keys (docs/decisions/0001). The automatic translator in i18n.js only
// replaces whole English strings, which never matches text glued to numbers ("450 000 UZS/month").
export const tf = (key, values) => fill(t(key), values);
// Counted text in the right plural form: tn('card_reviews', 5) is "5 отзывов" in Russian.
export const tn = (prefix, count, values = {}) => tf(`${prefix}_${pluralForm(currentLanguage(), count)}`, { count: amount(count), ...values });
const english = { provider: providerTypes, level: skillLevels, language: instructionLanguages, mode: deliveryModes, prep: preparationCategories };
// A catalog option in the chosen language; unknown values from old data show as stored.
export const option = (group, key) => (optionKeys[group]?.[key] ? t(optionKeys[group][key]) : english[group]?.[key] ?? key);

const feeText = (fee) => fee == null ? t('card_fee_not_listed') : tf('card_fee_month', { amount: amount(fee) });
const lessonFeeText = (fee) => fee == null ? '' : tf('card_fee_lesson_from', { amount: amount(fee) });
const ratingText = (item) => item.reviewCount ? `★ ${Number(item.rating.toFixed(2))} (${tn('card_reviews', item.reviewCount)})` : t('card_no_reviews');

export function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

// Marks markup that is already in the chosen language, so the automatic translator leaves it alone.
// Pages that use it draw it again on 'teachwiz:languagechange'.
export function translated(element) {
  element.dataset.noI18n = '';
  return element;
}

// MVP-08 / REQ-11: one-tap lead actions that work for signed-out visitors. The server stores
// contact values normalized (digits with an optional +, bare Telegram username), so the hrefs are safe.
export function contactActions(item, className = 'contact') {
  const actions = node('div', '', className);
  if (item.contactTelegram) {
    const telegram = node('a', t('btn_telegram'), 'btn btn-primary');
    telegram.href = `https://t.me/${encodeURIComponent(item.contactTelegram)}`;
    telegram.target = '_blank'; telegram.rel = 'noopener noreferrer';
    telegram.setAttribute('aria-label', tf('card_telegram_label', { name: item.providerName }));
    actions.append(telegram);
  }
  if (item.contactPhone) {
    const call = node('a', t('btn_call'), 'btn');
    call.href = `tel:${item.contactPhone}`;
    call.setAttribute('aria-label', tf('card_call_label', { name: item.providerName, phone: item.contactPhone }));
    actions.append(call);
  }
  return actions.childElementCount ? actions : null;
}

// Adds or removes the listing from the shortlist shown on /saved. Both labels stay in the button and
// CSS shows the one matching aria-pressed.
export function saveButton(item) {
  const button = translated(node('button', '', 'btn save-toggle'));
  button.type = 'button';
  const icon = node('span', '', 'save-icon'); icon.setAttribute('aria-hidden', 'true');
  button.append(icon, node('span', t('listing_save'), 'save-off'), node('span', t('listing_saved'), 'save-on'));
  button.setAttribute('aria-pressed', String(isSaved(item.id)));
  button.addEventListener('click', () => {
    const saved = button.getAttribute('aria-pressed') !== 'true';
    const stored = setSaved(item.id, saved).includes(item.id);
    button.setAttribute('aria-pressed', String(stored));
    button.dispatchEvent(new CustomEvent('teachwiz:saved', { bubbles: true, detail: { id: item.id, saved: stored } }));
  });
  return button;
}

export function listingCard(item) {
  const card = translated(node('article', '', 'panel card catalog-card'));
  const main = node('div', '', 'card-main');
  const initials = item.providerName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  const avatar = node('div', initials, 'avatar'); avatar.setAttribute('aria-hidden', 'true');
  const info = node('div', '', 'card-info');
  const heading = node('h3');
  const link = node('a', item.providerName); link.href = `/listing?id=${encodeURIComponent(item.id)}`;
  heading.append(link, node('span', t('center_verified'), 'verified'));
  info.append(heading, node('p', item.title, 'listing-title'));
  if (item.subjects.length || item.skillLevel) info.append(node('div', [item.subjects.join(', '), item.skillLevel && option('level', item.skillLevel)].filter(Boolean).join(' · '), 'card-subject'));
  const rating = node('div', ratingText(item), item.reviewCount ? 'rating catalog-rating' : 'muted'); info.append(rating);
  if (item.city) info.append(node('div', [item.city, item.district].filter(Boolean).join(' · '), 'muted'));
  if (item.scheduleSummary) info.append(node('div', item.scheduleSummary, 'muted'));
  const tags = node('div', '', 'tags');
  tags.append(node('span', option('provider', item.providerType), 'tag'));
  for (const category of item.preparationCategories) tags.append(node('span', option('prep', category), 'tag'));
  if (item.instructionLanguages.length) tags.append(node('span', item.instructionLanguages.map((key) => option('language', key)).join(' · '), 'tag'));
  if (item.deliveryModes.length) tags.append(node('span', item.deliveryModes.map((key) => option('mode', key)).join(' + '), 'tag'));
  info.append(tags);
  main.append(avatar, info); card.append(main);
  const leads = contactActions(item);
  const action = node('a', t('card_view_listing'), leads ? 'btn' : 'btn btn-primary'); action.href = link.href;
  const price = node('div', '', 'card-price'); price.append(node('div', feeText(item.monthlyFee), item.monthlyFee == null ? 'price-note' : 'price'));
  if (item.lessonFee != null) price.append(node('div', lessonFeeText(item.lessonFee), 'price-note'));
  if (leads) price.append(leads);
  price.append(action, saveButton(item));
  card.append(price);
  return card;
}

export function listingDetails(item) {
  const fragment = document.createDocumentFragment();
  const none = t('listing_not_provided');
  fragment.append(node('p', t('listing_verified_rep'), 'eyebrow'), node('h1', item.providerName), node('p', item.title, 'lead'));
  const tags = node('div', '', 'tags');
  for (const value of [option('provider', item.providerType), ...item.subjects, ...item.preparationCategories.map((key) => option('prep', key))]) tags.append(node('span', value, 'tag'));
  fragment.append(tags);
  const save = node('div', '', 'listing-save'); save.append(saveButton(item));
  fragment.append(save);
  fragment.append(node('p', ratingText(item), item.reviewCount ? 'rating catalog-rating' : 'muted'));
  const about = node('section', '', 'panel');
  about.append(node('h2', t('listing_about')), node('p', item.description, 'listing-description'));
  fragment.append(about);
  const facts = (title, rows) => {
    const section = node('section', '', 'panel'); section.append(node('h2', title));
    const list = node('dl', '', 'listing-facts');
    for (const [label, value] of rows) { const row = node('div'); row.append(node('dt', label), node('dd', value)); list.append(row); }
    section.append(list); fragment.append(section);
    return section;
  };
  facts(t('center_pricing'), [
    [t('listing_monthly_fee'), feeText(item.monthlyFee)],
    [t('listing_per_lesson'), item.lessonFee == null ? none : tf('listing_amount', { amount: amount(item.lessonFee) })],
  ]);
  facts(t('listing_schedule_location'), [
    [t('center_schedule'), item.scheduleSummary || t('listing_schedule_missing')],
    [t('listing_address'), [item.address, item.city, item.district].filter(Boolean).join(', ') || none],
    [t('listing_delivery_modes'), item.deliveryModes.map((key) => option('mode', key)).join(', ') || none],
  ]);
  facts(t('listing_learning_details'), [
    [t('filter_skill_level'), item.skillLevel ? option('level', item.skillLevel) : none],
    [t('listing_instruction_languages'), item.instructionLanguages.map((key) => option('language', key)).join(', ') || none],
  ]);
  const contact = facts(t('listing_contact'), [
    [t('listing_phone'), item.contactPhone || none],
    [t('btn_telegram'), item.contactTelegram ? `@${item.contactTelegram}` : none],
  ]);
  const leads = contactActions(item, 'contact listing-contact-actions');
  if (leads) {
    contact.append(node('p', t('listing_contact_note'), 'muted'), leads);
    // A second copy stays reachable at the bottom of the screen on phones, matching the design boards' contact bar.
    const bar = contactActions(item, 'contact listing-contact-bar');
    bar.setAttribute('aria-label', tf('listing_contact_bar_label', { name: item.providerName }));
    fragment.append(bar);
  } else contact.append(node('p', t('listing_no_contact'), 'muted'));
  for (const element of fragment.children) translated(element);
  return fragment;
}
