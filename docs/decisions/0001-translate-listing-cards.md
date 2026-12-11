# 0001: Translate listing cards and listing pages

CS363 week 13 lab · branch `fix/i18n-listing-cards` · [PR #49](https://github.com/mahmudcoding/TeachWiz/pull/49), merged

Sections 1–5 were committed before any code (commit ce78e6a). This version is shorter, but every number is unchanged.

## 1. Feature and weakness

**Feature:** the Uzbek / Russian / English interface (REQ-16).

**Weakness:** in Russian or Uzbek, most text on listing cards and listing pages stays in English.

| Page, in Russian | Still in English |
| --- | --- |
| Search results | 37 of 61 strings (**61%**) |
| Listing page | 17 of 32 strings (**53%**) |

**Why:** the translator only replaces text that exactly matches a known English phrase. Text with numbers ("450 000 UZS/month", "125 reviews") never matches, and Russian plural forms can't be produced.

Measured in the demo app with [measure-untranslated.js](measure-untranslated.js). Text typed by providers is not counted.

## 2. Criteria

Each option is rated 1–5 (5 = best):

| Criterion | Weight |
| --- | ---: |
| Cost (hours) | 30% |
| Risk of new bugs | 25% |
| Maintainability | 20% |
| User impact | 25% |

## 3. Alternatives

- **A. Do nothing.**
- **B. Patch dictionaries:** add the missing words. Text with numbers still can't match.
- **C. Patch and split:** B, plus every word and number in its own element. Plurals are still wrong.
- **D. Refactor to keys:** build the text from translation keys, with number templates and plural rules.
- **E. Rewrite:** replace exact matching with keys across the whole app.
- **F. Library:** use i18next, the project's first dependency.

## 4. Predictions and scores

| Option | Hours | Lines changed | Tests broken | English left (search / listing) |
| --- | ---: | ---: | ---: | --- |
| A. Do nothing | 0 | 0 | 0 | 61% / 53% |
| B. Patch dictionaries | 1.5 | ~100 | 0 | ~39% / ~15% |
| C. Patch and split | 3 | ~180 | 1–2 | ~20% / ~10% |
| **D. Refactor to keys** | **4** | **~250** | **0** | **under 5%** |
| E. Rewrite | 12+ | 800+ | 5+ | under 5% |
| F. Library | 10–14 | 600+ | 3+ | under 5% |

| Option | Cost | Risk | Maint. | Impact | **Score** |
| --- | ---: | ---: | ---: | ---: | ---: |
| A. Do nothing | 5 | 5 | 1 | 1 | 3.20 |
| B. Patch dictionaries | 5 | 5 | 2 | 2 | 3.65 |
| C. Patch and split | 3 | 3 | 2 | 3 | 2.80 |
| **D. Refactor to keys** | 3 | 4 | 4 | 5 | **3.95** |
| E. Rewrite | 1 | 2 | 5 | 5 | 3.05 |
| F. Library | 1 | 1 | 4 | 5 | 2.60 |

## 5. Decision: D

D has the best score. It fixes what users see without a rewrite or a new dependency. Fallback: B.

Built on branch `fix/i18n-listing-cards`:

- Listing text comes from translation keys (59 new keys in each language).
- Prices use number templates, and counts use plural rules ("125 отзывов").
- Pages redraw when the language changes.

## 6. Predicted vs actual

| | Predicted | Actual |
| --- | --- | --- |
| Time | 4 h | **14 min** |
| Lines changed | ~250 | **493** |
| Existing tests broken | 0 | **0** |
| New tests | 3–5 | **6** (104 pass) |
| English left, search | under 5% | **0%** |
| English left, listing page | under 5% | **3%** (only the currency code "UZS") |

Time runs from the first commit (ce78e6a, 14:13) to the last code commit (e5094bb, 14:27). Lines come from `git diff`, not counting docs.

**Why the estimates missed:**

- **Lines doubled.** The code estimate was close (248 lines), but I forgot the translation files (183) and tests (62).
- **Time was far lower.** 4 h was an estimate for a person, but an AI assistant wrote the code.

**Same choice again? Yes.** D met the goal and broke no tests. B was cheaper but would have left ~39% of the search page in English.
