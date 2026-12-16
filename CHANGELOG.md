# Changelog

All notable changes to TeachWiz are recorded here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed
- Listing cards, listing pages and search results are now fully translated into Uzbek and Russian. Before, much of their text stayed in English: buttons, prices ("450 000 UZS/month"), review counts, levels and filter chips. Counts use each language's plural forms ("125 отзывов"), and switching language redraws the page in place, including loading and error messages, and keeps a half-written trial request. See [decision record 0001](docs/decisions/0001-translate-listing-cards.md) for how this approach was chosen.
- The password hint on the sign-in page states the 128-character maximum again and follows the language switch. Since 0.4.0 it gave only the minimum and stayed in English.

## [0.6.0] - 2026-12-05

### Added
- Forgotten passwords can be reset. **Forgot password?** on the sign-in page opens a new page that asks for the account's email and sends a link to choose a new password. The link works once and expires after 30 minutes. Saving the new password signs the account out on every device. The page answers the same way whether or not an account exists, so it can't be used to find out who has an account. New APIs: `POST /api/auth/forgot-password` and `POST /api/auth/reset-password`.
- The new pages are available in Uzbek, Russian and English.

### Changed
- The **Forgot password?** link is hidden while the sign-in page is in **Create account** mode, and now follows the language switch.
- The database schema moves to version 7 for reset links. It upgrades automatically on start; back up the database first, because earlier releases refuse a version 7 database.

### Known limitations
- TeachWiz has no email provider yet, so reset links are written to the server log. Connect one through `sendPasswordReset` in `src/server.js` before relying on this in production (see the README).

## [0.5.0] - 2026-12-04

### Added
- Owners can remove their own listing from the account page, after confirming in place. A listing with waiting trial requests can't be removed until those requests are answered, so no student request disappears unanswered. New API: `POST /api/listings/delete`.

## [0.4.0] - 2026-12-04

### Added
- **Forgot password?** link on the sign-in page.

## [0.3.1] - 2026-12-04

### Fixed
- The Saved page is now linked from the top menu on every page. Before, only the bottom bar on phone-sized screens linked to it, so desktop users could not find it.
- Screens between 641 and 1000 px wide (tablets, narrow windows) had no menu at all, because the top menu was hidden there and the bottom bar only appeared on phones. The bottom bar now shows there too.

## [0.3.0] - 2026-12-04

### Added
- Trial lesson requests: students ask a tutor or center for a trial lesson from its listing page, with a preferred time and a message. The provider accepts or declines with a reply from their account, and the student sees the answer in theirs.
- Saved listings: a Save button on every listing card and listing page, and a working Saved page that lists them, so students can shortlist and compare tutors and centers. The list is kept in the browser, so it works without an account.

### Changed
- The database schema moves to version 6 for trial requests. It upgrades automatically on start; back up the database first, because earlier releases refuse a version 6 database.

## [0.2.0] - 2026-12-04

### Added
- `GET /api/health` returns the running version and whether the database answers (200, or 503 when it does not), so a deployment can confirm which release is live.
- Issue templates for bug reports and feature requests.
- Code owners for each area of the code, so every pull request is reviewed by the people responsible for it (#38, #41).
- This changelog.

## [0.1.0] - 2026-10-31

First version, built by team PATRIOTS for the midterm.

### Added
- Email sign-up and sign-in with sessions, and role-based access for students, representatives and admins.
- Representative verification and listing management with admin review.
- Catalog search by subject and keyword, multi-criteria filters and sorting.
- Ratings and reviews, and one-tap call and Telegram buttons on listings.
- Uzbek, Russian and English interface, with responsive pages for phone, tablet and desktop.
- CI pipeline that runs the tests on pushes to main and on pull requests.

[Unreleased]: https://github.com/mahmudcoding/TeachWiz/compare/v0.6.0...HEAD
[0.6.0]: https://github.com/mahmudcoding/TeachWiz/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/mahmudcoding/TeachWiz/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/mahmudcoding/TeachWiz/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/mahmudcoding/TeachWiz/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/mahmudcoding/TeachWiz/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/mahmudcoding/TeachWiz/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/mahmudcoding/TeachWiz/releases/tag/v0.1.0
