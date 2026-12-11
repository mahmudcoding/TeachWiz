# 0001: Translate listing cards and listing pages

CS363 week 13 lab: the engineering decision-making process.
Status: **implemented and measured.** The predictions in sections 4–5 were committed before any code (commit ce78e6a); section 6 was added afterwards.
Branch: `fix/i18n-listing-cards`, started from `main` at 3b7728e (release 0.6.0).

## 1. Feature and weakness

**Feature:** the Uzbek / Russian / English interface (REQ-16, KAN-14).

**Weakness:** after switching language, most of the text that TeachWiz builds for listing cards and listing pages stays in English.

Measured on the demo app (`npm run demo`, 5 listings) in Russian on 2026-12-11 with [`measure-untranslated.js`](measure-untranslated.js), which counts interface strings and ignores text typed by providers and the exam names IELTS and SAT:

| Page | Interface strings | Still English | Share |
| --- | ---: | ---: | ---: |
| Search results (`/search`) | 61 | 37 | **61%** |
| Listing page (Bright Minds Center) | 32 | 17 | **53%** |

Examples: "View listing", "Learning center", "Intermediate", "450 000 UZS/month", "★ 4.8 (125 reviews)", "Uzbek · Russian", "5 results", "Monthly fee", "About these lessons".

**Cause:** `public/i18n.js` only translates a piece of text when it exactly matches an English entry in the dictionary. The cards use words that are not in the dictionary, and glue words to numbers and to each other ("450 000 UZS/month", "Uzbek · Russian"), which can never match. Russian also needs plural forms (1 отзыв, 2 отзыва, 5 отзывов) that exact matching cannot produce.

## 2. Selection criteria

| Criterion | Weight | 5 means |
| --- | ---: | --- |
| Cost (hours of work) | 30% | cheapest |
| Risk of new bugs | 25% | safest |
| Maintainability | 20% | easiest to keep correct as text is added |
| User impact (interface translated) | 25% | everything translated |

## 3. Alternatives

- **A. Do nothing.** Accept mixed-language pages.
- **B. Patch the dictionaries.** Add the missing words to `en/ru/uz.json` so exact matching finds them. Glued text (prices, ratings, language pairs, result counts) stays English.
- **C. Patch and split the text.** As B, and render every word and number in its own element so each can match. Russian plurals still come out wrong, and the markup gets noisy.
- **D. Refactor the listing views to use translation keys.** `catalog-view.js` and the search page build their text from keys through `t()`, with templates for numbers and plural rules for counts, and redraw when the language changes. No new dependency.
- **E. Rewrite the translation system.** Remove exact matching and use explicit keys on every page of the app.
- **F. Replace it with a library** such as i18next or FormatJS. This would be the project's first dependency, and it would have to be copied into `public/` because the content security policy only allows the site's own scripts.

## 4. Evaluation and predictions

Predictions are the estimate for a person doing the work. The implementation is done with an AI coding assistant (Claude Code), so the actual time is expected to be lower; the human estimate is kept as the prediction to compare against.

| Option | Hours | Lines changed | Existing tests likely to break | Untranslated after (search / listing) | Cost | Risk | Maint. | Impact | **Score** |
| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| A. Do nothing | 0 | 0 | 0 | 61% / 53% | 5 | 5 | 1 | 1 | 3.20 |
| B. Patch dictionaries | 1.5 | ~100 | 0 | ~39% / ~15% | 5 | 5 | 2 | 2 | 3.65 |
| C. Patch and split | 3 | ~180 | 1–2 | ~20% / ~10% | 3 | 3 | 2 | 3 | 2.80 |
| **D. Refactor to keys** | **4** | **~250** | **0** | **under 5% / under 5%** | 3 | 4 | 4 | 5 | **3.95** |
| E. Rewrite system | 12+ | 800+ | 5+ | under 5% everywhere | 1 | 2 | 5 | 5 | 3.05 |
| F. Library | 10–14 | 600+ | 3+ | under 5% everywhere | 1 | 1 | 4 | 5 | 2.60 |

Score = 0.30 × cost + 0.25 × risk + 0.20 × maintainability + 0.25 × impact.

## 5. Decision

**Option D.** It fixes almost everything users see on the listing pages at moderate cost, without a rewrite or a new dependency. B is the fallback if D runs over time.

Predictions for D, written before any code:

| What | Predicted |
| --- | --- |
| Time spent (first to last commit) | 4 hours |
| Lines changed (`git diff --stat`) | about 250 |
| Existing tests broken (98 pass today) | 0 |
| New tests | 3–5 |
| Untranslated interface text in Russian | under 5% on both pages |
| Main risks | the automatic translator rewriting text that is already translated; redrawing on language change |

## 6. Monitoring: predicted vs actual

| What | Predicted | Actual |
| --- | --- | --- |
| Time spent (predictions commit to last code commit) | 4 hours | **13 min 58 s** (14:13:25 → 14:27:23) |
| Lines changed, code + tests + translations | about 250 | **493** (413 added, 80 removed) |
| … of which application code | | 248 |
| … of which translation files (59 keys × 3 languages) | | 183 |
| … of which tests | | 62 |
| Existing tests broken (98 before) | 0 | **0** |
| New tests | 3–5 | **6** (104 pass in total) |
| Untranslated interface text in Russian, `/search` | under 5% | **0%** (0 of 61; was 37 of 61) |
| Untranslated interface text in Russian, listing page | under 5% | **3%** (1 of 32; was 17 of 32) |

The one string still counted on the listing page is "60 000 UZS". "UZS" is the currency code, which the Russian interface also keeps elsewhere ("Цена в месяц (UZS)"), so it is not missing text. English pages look exactly as before, and switching language now redraws the cards, listing pages and their loading or error messages in place, including on the Saved page, without losing the trial request form.

Commits on `fix/i18n-listing-cards`:

| Time | Commit | What |
| --- | --- | --- |
| 14:13:25 | ce78e6a | Predictions (this record, sections 1–5) |
| 14:16:28 | c784a51 | Translation keys and formatting helpers |
| 14:20:01 | 5062ab7 | Cards, listing pages and search text built from keys |
| 14:20:34 | 9a30297 | Tests |
| 14:21:10 | 7c1dc32 | Results (this section, first version) |
| 14:26:18 | e6c9710 | Stricter key test |
| 14:27:23 | e5094bb | Loading and error messages redrawn on a language switch |

The last two commits came after the pull request was opened, from checking my own work: one test missed 5 keys passed through a ternary or a lookup table (all 5 were present; deleting one now makes the test fail), and a page still loading or showing an error kept its old language after a switch. Both fixes are counted in the numbers above.

How the numbers were taken: `git log` and `git diff --shortstat 3b7728e..HEAD -- . ':(exclude)docs'` for time and lines; `npm test` before and after; [`measure-untranslated.js`](measure-untranslated.js) in the demo app in Russian for the effect.

### Would I make the same choice again?

**Yes.** Option D reached the goal (0% and 3% untranslated) without breaking a test, and the application code (248 lines) was close to the 250-line estimate.

What the predictions got wrong, and why:

- **Lines changed were double the estimate.** The estimate covered code but not the data: 59 new keys in three languages added 183 lines, and the tests added 62. Next time, estimate per-language data separately.
- **Time was far below the 4-hour estimate** because an AI coding assistant wrote the code. The estimate was for a person, so this comparison shows the tool's effect more than the estimate's accuracy. Planning and measuring the baseline before the first commit are not included in the 14 minutes.
- **The main predicted risk was real.** The automatic translator replaces text it has seen before with its old translation, which would have overwritten the new translated text. Marking generated text so the translator leaves it alone, and redrawing on language change, handled it.

Option B would have been faster but would have left about 40% of the cards in English. A rewrite (E) was not needed to fix what users see. Other pages (the account workspace, the verification forms) still depend on exact-match translation; the same approach can be applied to them page by page.
