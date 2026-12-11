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

Approved by the user, then implemented in the commits listed in section 5.

## 5. Implementation (step 5)

Commits on `lab13/proxy-rate-limit`, all after the report commit `60355ab`:

| Commit | Time (from git) | Message |
|---|---|---|
| `f700de7` | 14:19:54 | test: TRUST_PROXY limits per forwarded client and ignores spoofed entries |
| `3d2ef2d` | 14:20:54 | feat: optional TRUST_PROXY hop count for the auth IP limit |
| `aa7c965` | 14:21:01 | docs: explain TRUST_PROXY and the auth IP limit behind a proxy |

What changed:
- `src/server.js`: a `clientIp(req, hops)` helper. With `hops = 0` it returns the socket address (today's behaviour). With `hops = N` it returns the entry N places from the right of `X-Forwarded-For`, and falls back to the socket address when that entry is not a valid IP. `createApp` takes `trustProxyHops` (default 0). `parseTrustProxy` accepts `TRUST_PROXY` as a whole number from 0 to 5. The limiter key uses `clientIp`.
- `test/trust-proxy.test.js`: 4 new tests (listed in section 6). They were committed first and failed before the change, because `parseTrustProxy` did not exist yet (import error).
- `README.md`: the security section now explains `TRUST_PROXY`, when it is safe to set, and the environment list includes it.
- No existing test was changed, weakened or deleted. `auth.test.js:167` (forwarded headers untrusted by default) still passes.

## 6. Predicted vs actual (step 6)

**Time.** Measured from git commit timestamps only: the report commit `60355ab` (14:13:35) to the last commit `aa7c965` (14:21:01) is **7 min 26 s**. The test commit took 6 min 19 s from the report commit, the implementation commit took 1 min, and the README commit took 7 s. Work before the report commit (installing git and Node, cloning, the baseline runs) is not in the commit timestamps and is not counted here.

**Lines changed** (from `git diff --numstat main`):

| Part | Predicted | Actual (added / removed) | Note |
|---|---|---|---|
| Code (`src/server.js`) | about 30 | 21 / 3 (24 changed) | Close. |
| Tests (`test/trust-proxy.test.js`) | about 60 | 34 / 0 | Fewer lines than planned: 4 compact tests instead of about 3 plus a larger parse test. |
| Docs (`README.md`) | about 12 | 2 / 2 (4 changed) | Fewer, because the paragraph replaced an existing sentence in place. |
| Decision report (`docs/lab13-decision.md`) | not predicted | 101 / 0 | Not part of the feature, so it is listed separately. |

**Tests.**

| Run | Result |
|---|---|
| Baseline on `main`, run 1 | 97 pass, 1 fail (`listings carry pricing…`, `bad port`) |
| Baseline on `main`, run 2 | 98 pass, 0 fail |
| New tests before the change | 4 fail (import error: `parseTrustProxy` missing) |
| Full suite after the change (`npm test`, after `aa7c965`) | 102 pass, 0 fail |

No existing test broke, which matches the prediction. The flaky `listings carry pricing…` test passed in the two full runs after the change. Two passes do not prove the flakiness is gone, and its cause is still unknown.

**Big differences and why**
- **Time: predicted 3 hours, actual 7.5 minutes.** The prediction was a human estimate. An AI wrote the code and tests, so the implementation took minutes. The commit timestamps cannot show time spent on reading, planning and setup before the report commit, so the real total is larger than 7.5 minutes. The gap is mostly because of AI speed, not because the task was easier than expected.
- **Test lines: 34 against about 60.** The tests were written more compactly than planned.
- **Predicted risk did not occur.** The main risk was that a wrong `TRUST_PROXY` setting would let clients fake their IP. The tests cover the spoofed-left-entry case and the invalid-entry case. They cannot test a real proxy setup, so that risk is handled by the README warning, not by code.

**Would we make the same choice again?** Yes, with conditions.
- Yes, because the change is small, the default is unchanged, no package was added, and the existing spoofing test still passes. It solves the shared-IP problem for proxy deployments.
- Conditions: `TRUST_PROXY` must be set only behind a proxy that overwrites or appends `X-Forwarded-For`. The flaky test should be investigated separately. If the team weights cost much more than security, "do nothing" (4.00 against 4.15) is a reasonable choice, because the gap between the two is small.
- Caveat on the scores: they are my judgment, and the 0.15 gap between the top two options depends on the weights in section 2.
