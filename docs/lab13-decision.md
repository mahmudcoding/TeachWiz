# Lab 13: Engineering Decision — Rate limit behind a reverse proxy

Individual submission. Branch: `lab13/proxy-rate-limit`, created from `main` at commit `3b7728e`.

This file is committed before any code is changed. The predictions in section 4 are the ones we will compare against in section 6.

## 0. Setup and baseline

- Repo: cloned from `https://github.com/mahmudcoding/TeachWiz.git` into `C:\Users\hasan.soliyev\TeachWiz-lab13`.
- The folder `C:\Users\hasan.soliyev\TeachWiz` was **not** used. It is an older copy (`package.json` version `0.3.0-beta.1`, no `.git` folder). It was not changed.
- Tools: git 2.56.1, Node v24.24.0 (the project needs `>=24.19.0`), npm 11.21.3. Node and git were not installed on this machine before this lab.
- `npm ci`: installed with 0 vulnerabilities.

**Baseline `npm test` on `main`:**

| Run | Result | Notes |
|---|---|---|
| 1 | 97 pass, **1 fail** (98 total) | Failing test: `listings carry pricing, schedule, contact details and address through creation, review and publication` (`test/listings.test.js:51`). Error: `TypeError: fetch failed`, cause `bad port`. |
| 2 | **98 pass, 0 fail** | Same code, same machine, no changes. |

The same test passed on the second run, so it is **flaky**. The cause is not yet known. This flaky test is a separate finding; this lab does not fix it.

## 1. Chosen weakness (step 1)

**Feature:** the per-IP limit on the sign-in, sign-up and password-reset API.

**Claim (README.md line 125):** "Behind a reverse proxy, all requests share its IP limit."

**Check in the code: the claim is true.**

- `src/server.js:235`: `store.allowAttempt(\`ip:${req.socket.remoteAddress}\`, 30, now())`. The key is the TCP socket address. Behind a proxy, that address is the proxy's address, so every user shares one bucket of 30 attempts per 10 minutes.
- Forwarded headers (`X-Forwarded-For`) are never read. `test/auth.test.js:167` asserts this on purpose.
- Effect: when 30 attempts come from anyone, all sign-ins are blocked for 10 minutes, for every student behind that proxy.

**Caveat:** the README already documents this limit and says to use a trusted edge limiter before internet deployment. So it is a known design limit, not a hidden bug. It is still a real weakness for any deployment behind a proxy.

## 2. Selection criteria and scoring scale (step 2)

Each alternative gets a score from 1 (worst) to 5 (best) on each criterion. Weighted score = sum of (score × weight) ÷ 100, so the maximum is 5.00.

| Criterion | Weight | What it measures | 1 | 3 | 5 |
|---|---|---|---|---|---|
| Cost in hours | 25 | Human hours to build and test | more than 16 h | 4–8 h | under 2 h |
| Risk of new bugs | 20 | Chance the change breaks sign-in or the limits | auth likely broken | some risk, covered by tests | none expected |
| Maintainability | 15 | How easy the code is to change later | hard to follow | ok | simple, in one place |
| Security | 25 | Closes the shared-IP problem without making spoofing easier | known exposure left open | partly closed | closed, no new exposure |
| No third-party dependencies | 15 | `package.json` stays the same | a new large package | a new small package | nothing added |

## 3. Alternatives (step 3)

1. **Do nothing.** Keep the current code and the documented limit. Pro: no work, no risk. Con: one busy or abusive client can block sign-in for all students behind a proxy.

2. **Patch: opt-in trusted proxy setting.** Add an environment setting `TRUST_PROXY` (a number of hops, default `0`). When it is above 0, the IP key uses the client address from `X-Forwarded-For`, counted from the right, so client-supplied entries at the far left are ignored. Default `0` keeps today's behaviour exactly. Pro: small, fixes the problem for proxy deployments, no new package. Con: if set wrong, clients can fake the header and get around the limit; needs clear docs.

3. **Refactor, then patch.** Move the auth rate-limit code out of `src/server.js` into its own module, get the client IP from one function, then add the change from alternative 2. Pro: cleaner and easier to test later. Con: more files move, more test changes, more time.

4. **Rewrite the limiter.** New design with sliding windows and separate per-IP and per-account keys, stored in a new table added by a new schema version (v8) with a migration. Pro: most flexible. Con: largest change, migration risk, longest time.

5. **Replace with a library.** Use an npm rate-limiting package. Pro: less code of our own. Con: adds a dependency; the app uses plain Node `http`, so an adapter is needed; behaviour changes and the auth tests must be rewritten.

6. **Replace with an external edge limiter** (for example an nginx `limit_req` rule or a CDN rule) that limits per real client IP before the request reaches the app. Pro: no app code change; strong limits. Con: infrastructure outside this repo that we must run; the app's own limit still sees only the proxy IP, so this is not a code fix.

## 4. Scores and predictions (step 4)

### 4a. Scores

| # | Alternative | Cost (25) | Bugs (20) | Maint. (15) | Security (25) | No deps (15) | **Weighted** |
|---|---|---|---|---|---|---|---|
| 1 | Do nothing | 5 | 5 | 5 | 1 | 5 | **4.00** |
| 2 | Patch: opt-in `TRUST_PROXY` | 4 | 4 | 4 | 4 | 5 | **4.15** |
| 3 | Refactor, then patch | 3 | 3 | 5 | 4 | 5 | **3.85** |
| 4 | Rewrite the limiter | 1 | 2 | 3 | 4 | 5 | **2.85** |
| 5 | Replace with a library | 4 | 3 | 3 | 4 | 1 | **3.20** |
| 6 | External edge limiter | 4 | 5 | 2 | 3 | 4 | **3.65** |

Worked example for alternative 2: (4×25) + (4×20) + (4×15) + (4×25) + (5×15) = 100 + 80 + 60 + 100 + 75 = 415, so 415 ÷ 100 = 4.15.

Security scores for alternative 1 (1) and alternative 6 (3) come from the scale in section 2. Alternative 1 leaves a known exposure open. Alternative 6 closes it only outside the app, so the app-level limit still groups all clients behind the proxy.

### 4b. Predictions

Hours are **human** estimates. The AI assistant may write the code faster, and the actual time will be taken from git commit timestamps in section 6.

| # | Predicted hours | Code lines | Test lines | Doc lines | Tests likely to break |
|---|---|---|---|---|---|
| 1 | 0 | 0 | 0 | 0 | None |
| 2 | 3 | about 30 (`src/server.js`, start-up config) | about 60 (new file `test/trust-proxy.test.js`) | about 12 (`README.md`) | None expected. `auth.test.js` "IP limits also block attempts with changing emails; forwarded headers are untrusted" must still pass, because the default stays off. |
| 3 | 6 | about 120 moved, about 30 new | about 80 | about 12 | Possibly `auth.test.js` "per-account limits survive server restart and expire" and "IP limits also block attempts with changing emails…" if imports change. Predicted 0–2 breaks. |
| 4 | 16 | about 350 | about 200 | about 30 | `verification.test.js` "schema v1 migrates without altering accounts, sessions or rate limits…", `password-reset.test.js` "schema v6 databases migrate to v7…", `trials.test.js` "schema v5 databases migrate forward… newer schemas are refused", plus `auth.test.js` lockout tests |
| 5 | 4 | about 25, plus a `package-lock.json` change | about 40 | about 8 | `auth.test.js` "per-account limits survive server restart and expire", `auth.test.js` "IP limits also block attempts…", `password-reset.test.js` "reset emails are limited per address…", `password-reset.test.js` "a successful reset lifts the sign-in lockout…" |
| 6 | 2 (outside the repo) | 0 | 0 | about 10 (deployment note) | None in the repo. The edge rule is not covered by the test suite. |

### 4c. Recommendation

**Choose alternative 2: the opt-in `TRUST_PROXY` patch.** It has the highest weighted score (4.15), closes the shared-IP problem for proxy deployments, keeps the default behaviour unchanged, and adds no package.

**Condition:** the README must say to set `TRUST_PROXY` only when the proxy overwrites or appends `X-Forwarded-For` itself and the app is not reachable directly.

**Not recommended:** doing nothing (4.00), because the weakness is real and unaddressed. A refactor first (3.85) costs more time for a change that is not needed yet.

**Waiting for approval before any code change.**
