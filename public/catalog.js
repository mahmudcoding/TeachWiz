import { node, listingCard, listingDetails, option, tf, tn, translated } from './catalog-view.js';
import { t } from './i18n.js';
import { trialPanel } from './trials.js';

const page = document.querySelector('[data-catalog]');
const mode = page.dataset.catalog;
const status = document.getElementById('catalog-status');
const list = document.getElementById('catalog-list');
const form = document.getElementById('catalog-form');
let pending;
let requestNumber = 0;
let shown = null; // the response on screen, drawn again when the language changes

// Text this script translates itself; i18n.js must not swap it for an earlier message's translation.
function setText(element, text) {
  element.removeAttribute('data-i18n-auto-key');
  translated(element).textContent = text;
}

function empty(title, description) {
  const box = translated(node('div', '', 'panel catalog-empty'));
  box.append(node('span', '⌕', 'empty-icon'), node('h3', title), node('p', description, 'muted'));
  const action = node('a', t('search_browse_all'), 'btn'); action.href = '/search'; box.append(action);
  return box;
}

function restoreControls() {
  const params = new URLSearchParams(location.search);
  for (const input of form.elements) {
    if (!input.name) continue;
    input.setCustomValidity('');
    if (input.type === 'checkbox') input.checked = params.getAll(input.name).includes(input.value);
    else {
      const value = params.get(input.name) || (input.name === 'sort' ? 'relevance' : '');
      // Preserve a valid share-link value even when it is not one of the UI presets.
      if (input.tagName === 'SELECT' && value && ![...input.options].some((option) => option.value === value)) {
        const option = node('option', value); option.value = value; input.append(option);
      }
      input.value = value;
    }
  }
  filterChips();
  document.getElementById('quick-rating').setAttribute('aria-pressed', String(params.get('minRating') === '4.5'));
  document.getElementById('quick-online').setAttribute('aria-pressed', String(params.getAll('mode').includes('online')));
}

// The removable chips for active filters, and the filter count on the toggle.
function filterChips() {
  const params = new URLSearchParams(location.search);
  const groups = { category: 'prep', level: 'level', language: 'language', mode: 'mode' };
  const types = { tutors: 'nav_tutors', centers: 'nav_centers', courses: 'nav_courses' };
  const active = translated(document.getElementById('active-filters')); active.replaceChildren();
  for (const [key, value] of params) {
    if (!value || key === 'page' || key === 'sort') continue;
    const title = groups[key] ? option(groups[key], value)
      : key === 'type' && types[value] ? t(types[value])
      : key === 'minFee' ? tf('search_chip_min_fee', { value })
      : key === 'maxFee' ? tf('search_chip_max_fee', { value })
      : key === 'minRating' ? `${value}+ ★` : value;
    const chip = node('button', `${title} ×`, 'chip');
    chip.type = 'button'; chip.setAttribute('aria-label', tf('search_chip_remove', { value: title }));
    chip.addEventListener('click', () => {
      const next = new URLSearchParams(location.search);
      next.delete(key, value); if (key === 'city') next.delete('district'); next.delete('page'); navigate(next);
    });
    active.append(chip);
  }
  const count = active.childElementCount;
  setText(document.getElementById('filter-toggle'), count ? tf('search_filters_count', { count }) : t('search_filters'));
}

function locations(available) {
  const params = new URLSearchParams(location.search);
  const folded = (value) => value.normalize('NFKC').toLowerCase().replace(/[‘’ʻʼ`]/gu, "'").replace(/\s+/gu, ' ').trim();
  for (const [name, placeholder, values] of [
    ['city', 'All cities', available.map((item) => item.city)],
    ['district', 'All districts', available.filter((item) => !params.get('city') || folded(item.city) === folded(params.get('city'))).map((item) => item.district)],
  ]) {
    const input = document.getElementById(`filter-${name}`);
    const selected = params.get(name) || '';
    const unique = new Map(values.filter(Boolean).map((value) => [folded(value), value]));
    if (selected) unique.set(folded(selected), selected);
    input.replaceChildren();
    for (const value of ['', ...[...unique.values()].sort((a, b) => a.localeCompare(b))]) {
      const option = node('option', value || placeholder); option.value = value; input.append(option);
    }
    input.value = selected;
  }
}

function navigate(params) {
  history.pushState(null, '', `/search${params.size ? `?${params}` : ''}`);
  restoreControls(); load();
}

function pagination(result) {
  const nav = translated(document.getElementById('catalog-pagination')); nav.replaceChildren();
  if (result.pages < 2 && result.page === 1) return;
  const addLink = (label, pageNumber) => {
    const params = new URLSearchParams(location.search); params.set('page', pageNumber);
    const link = node('a', label, 'btn'); link.href = `/search?${params}`;
    link.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault(); navigate(params); document.getElementById('results-title').focus();
    });
    nav.append(link);
  };
  if (result.page > 1) addLink(t('search_previous'), result.page - 1);
  nav.append(node('span', tf('search_page_of', { page: result.page, pages: Math.max(1, result.pages) }), 'muted'));
  if (result.page < result.pages) addLink(t('search_next'), result.page + 1);
}

// Draws a loaded response in the current language.
function render(result) {
  if (mode === 'listing') {
    const detail = document.getElementById('listing-detail');
    const panel = detail.querySelector('.trial-panel');
    detail.replaceChildren(listingDetails(result.listing));
    // A redraw keeps the trial request form and what the student typed, above the phone contact bar.
    if (panel) detail.insertBefore(panel, detail.querySelector('.listing-contact-bar'));
    document.title = `${result.listing.providerName} — TeachWiz`;
    setText(status, '');
    return;
  }
  list.replaceChildren(...(mode === 'home' ? result.listings.slice(0, 3) : result.listings).map(listingCard));
  if (!result.listings.length) list.append(empty(t('search_empty_title'), t(result.total ? 'search_empty_page' : 'search_empty_hint')));
  if (mode === 'search') {
    setText(document.getElementById('results-title'), tn('search_results', result.total));
    const from = (result.page - 1) * result.pageSize + 1;
    const to = Math.min(result.page * result.pageSize, result.total);
    setText(status, result.listings.length ? tn('search_showing', result.total, { from, to, total: result.total })
      : result.total ? tf('search_none_on_page', { total: result.total }) : t('search_none'));
    locations(result.locations);
    pagination(result);
  } else setText(status, '');
}

async function load() {
  pending?.abort(); pending = new AbortController(); shown = null;
  const current = ++requestNumber;
  const results = document.getElementById('catalog-results') || page;
  results.setAttribute('aria-busy', 'true'); setText(status, t(mode === 'listing' ? 'listing_loading' : 'search_loading'));
  list?.replaceChildren();
  document.getElementById('catalog-pagination')?.replaceChildren();
  let url = `/api/catalog${mode === 'search' ? location.search : '?sort=newest'}`;
  if (mode === 'listing') url = `/api/catalog/listing?id=${encodeURIComponent(new URLSearchParams(location.search).get('id') || '')}`;
  try {
    const response = await fetch(url, { signal: pending.signal });
    const result = await response.json();
    if (!response.ok) throw new Error(mode === 'listing' && response.status === 404 ? t('listing_not_found') : result.error || 'Could not load listings.');
    if (current !== requestNumber) return;
    shown = result;
    render(result);
    if (mode === 'listing') {
      const detail = document.getElementById('listing-detail');
      // Above the phone contact bar, which sticks to the bottom of the listing.
      trialPanel(result.listing).then((panel) => {
        if (current === requestNumber) detail.insertBefore(panel, detail.querySelector('.listing-contact-bar'));
      });
    }
  } catch (error) {
    if (error.name === 'AbortError' || current !== requestNumber) return;
    setText(status, error instanceof TypeError ? t('search_connection_error') : error.message);
    if (mode === 'search') setText(document.getElementById('results-title'), t('search_unavailable'));
    const retry = node('button', t('search_try_again'), 'btn'); retry.type = 'button'; retry.addEventListener('click', load);
    status.append(document.createTextNode(' '), retry);
  } finally {
    if (current === requestNumber) results.setAttribute('aria-busy', 'false');
  }
}

// i18n.js announces a language switch after loading the new dictionary; redraw what this page built.
// A page still loading or showing an error loads again, so its message comes back in the new language.
document.addEventListener('teachwiz:languagechange', () => {
  if (mode === 'search') filterChips();
  if (shown) render(shown); else load();
});

if (mode === 'search') {
  const submit = () => {
    const min = form.elements.minFee; const max = form.elements.maxFee;
    max.setCustomValidity(min.value !== '' && max.value !== '' && Number(min.value) > Number(max.value) ? 'Maximum monthly fee must be at least the minimum.' : '');
    if (!form.reportValidity()) return;
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(form)) if (String(value).trim() && !(key === 'sort' && value === 'relevance')) params.append(key, String(value).trim());
    navigate(params);
  };
  form.addEventListener('submit', (event) => { event.preventDefault(); submit(); });
  page.addEventListener('input', (event) => {
    if (['minFee', 'maxFee'].includes(event.target.name)) form.elements.maxFee.setCustomValidity('');
  });
  page.addEventListener('change', (event) => {
    if (event.target.form !== form || event.target.name === 'q') return;
    if (event.target.name === 'city') form.elements.district.value = '';
    submit();
  });
  const toggle = document.getElementById('filter-toggle');
  const filters = document.getElementById('catalog-filters');
  const setOpen = (open) => { filters.classList.toggle('is-open', open); toggle.setAttribute('aria-expanded', String(open)); };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  for (const [id, name] of [['quick-price', 'minFee'], ['quick-language', 'language']]) {
    document.getElementById(id).addEventListener('click', () => { setOpen(true); page.querySelector(`[name="${name}"]`).focus(); });
  }
  for (const [id, name, value] of [['quick-rating', 'minRating', '4.5'], ['quick-online', 'mode', 'online']]) {
    document.getElementById(id).addEventListener('click', () => {
      const params = new URLSearchParams(location.search);
      if (params.getAll(name).includes(value)) params.delete(name, value);
      else { if (name === 'minRating') params.delete(name); params.append(name, value); }
      params.delete('page'); navigate(params);
    });
  }
  document.getElementById('filter-close').addEventListener('click', () => { setOpen(false); toggle.focus(); });
  filters.addEventListener('keydown', (event) => { if (event.key === 'Escape') { setOpen(false); toggle.focus(); } });
  window.addEventListener('popstate', () => { restoreControls(); load(); });
  restoreControls();
}
load();
