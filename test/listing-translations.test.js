import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fill, pluralForm, amount } from '../public/i18n-format.js';
import { optionKeys } from '../public/catalog-labels.js';
import * as options from '../public/catalog-options.js';

// Decision record 0001: listing cards, listing pages and search text are built from locale keys.
const languages = ['en', 'ru', 'uz'];
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const dictionaries = Object.fromEntries(await Promise.all(languages.map(async (lang) => [lang, JSON.parse(await read(`../public/locales/${lang}.json`))])));
const sources = (await Promise.all(['../public/catalog-view.js', '../public/catalog.js'].map(read))).join('\n');
// tn('card_reviews', n) names a counted text: its keys are the name plus a plural form.
const countedTexts = new Set([...sources.matchAll(/\btn\('([a-z0-9_]+)'/g)].map((match) => match[1]));

test('templates are filled and unknown placeholders stay as written', () => {
  assert.equal(fill('{count} reviews', { count: 5 }), '5 reviews');
  assert.equal(fill('from {amount} UZS/lesson', { amount: '60 000' }), 'from 60 000 UZS/lesson');
  assert.equal(fill('Page {page} of {pages}', { page: 2 }), 'Page 2 of {pages}');
  assert.equal(fill('{name}', { name: '$& {x}' }), '$& {x}');
});

test('counts take the plural form each language uses', () => {
  const forms = (lang) => [1, 2, 5, 11, 21, 22, 125].map((count) => pluralForm(lang, count));
  assert.deepEqual(forms('ru'), ['one', 'few', 'many', 'many', 'one', 'few', 'many']);
  assert.deepEqual(forms('en'), ['one', 'other', 'other', 'other', 'other', 'other', 'other']);
  assert.deepEqual(forms('uz'), ['one', 'other', 'other', 'other', 'other', 'other', 'other']);
});

test('amounts are grouped with spaces in every language', () => {
  assert.equal(amount(450000), '450 000');
  assert.equal(amount(60000), '60 000');
  assert.equal(amount(125), '125');
  assert.equal(amount(1250000), '1 250 000');
});

test('every key the listing and search code uses exists in all three languages', () => {
  // Every 'word_word' string in this code is a locale key, however it reaches t(): directly, through a
  // ternary or from a lookup table.
  const keys = new Set([...sources.matchAll(/'([a-z]+(?:_[a-z0-9]+)+)'/g)].map((match) => match[1]).filter((key) => !countedTexts.has(key)));
  assert.ok(keys.size > 30, `found ${keys.size} keys`);
  for (const lang of languages) for (const key of keys) assert.ok(dictionaries[lang][key], `${lang}.${key}`);
});

test('every counted text has all four plural forms in all three languages', () => {
  assert.deepEqual([...countedTexts].sort(), ['card_reviews', 'search_results', 'search_showing']);
  for (const lang of languages) {
    for (const prefix of countedTexts) for (const form of ['one', 'few', 'many', 'other']) assert.ok(dictionaries[lang][`${prefix}_${form}`], `${lang}.${prefix}_${form}`);
  }
});

test('every catalog option has a translation in all three languages', () => {
  const groups = { provider: options.providerTypes, level: options.skillLevels, language: options.instructionLanguages, mode: options.deliveryModes, prep: options.preparationCategories };
  for (const [group, values] of Object.entries(groups)) {
    assert.deepEqual(Object.keys(optionKeys[group]).sort(), Object.keys(values).sort(), group);
    for (const [value, english] of Object.entries(values)) {
      const key = optionKeys[group][value];
      assert.equal(dictionaries.en[key], english, `${group}.${value} keeps its English label`);
      for (const lang of languages) assert.ok(dictionaries[lang][key], `${lang}.${key}`);
    }
  }
});
