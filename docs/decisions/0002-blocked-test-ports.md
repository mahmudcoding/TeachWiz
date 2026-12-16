# 0002: Stop tests failing on ports that fetch refuses

CS363 week 13 lab · branch `lab13/blocked-test-ports` · done on 16 December 2026, after the 11 December session

Sections 1–5 were committed before any code. The cause in section 1 was investigated before the predictions were made. Drafted with an AI assistant (Claude); Bekmurod approved the scores and the choice before the commit.

## 1. Feature and weakness

**Feature:** the automated test suite (REQ-18).

**Weakness:** a test can fail at random when the code is fine. In the [proxy rate limit lab](../lab13-decision.md), the first baseline run had 1 failure in 98 tests (`fetch failed`, cause `bad port`). The second run passed with the same code, and the cause was left open.

**Why:** each test starts its own server with `listen(0)`, so the operating system picks the port. Node's `fetch` refuses 82 ports that are reserved for other services, and 19 of them are above 1023 (for example 6000, 6666 and 10080). If the system picks one of those, every request in that test fails.

| Measured on `main` (db85b2b) | Result |
| --- | --- |
| Normal run | 108 of 108 pass |
| Test servers started per run | 102 |
| First server in `listings.test.js` forced onto port 10080 | The same test fails with the same error |

**How likely it is** depends on the ports the system hands out:

| Port range | Refused ports in it | Chance that a run fails |
| --- | ---: | ---: |
| 49152–65535 (the Windows computer used for this lab) | 0 | 0% |
| 32768–60999 (Linux default, used by CI) | 0 | 0% |
| 1024–65535 (if a computer is set up this way) | 19 | about 3% |

The last row assumes every port is equally likely.

**Not proven:** that this is what happened in the original failure. The port range of that computer is not known.

## 2. Criteria

Each option is rated 1–5 (5 = best):

| Criterion | Weight |
| --- | ---: |
| Cost (hours) | 25% |
| Risk of new bugs or hidden failures | 25% |
| Maintainability | 20% |
| Removes the random failure | 30% |

## 3. Alternatives

- **A. Do nothing:** run the tests again when it happens.
- **B. Retry failed tests** automatically. This could also hide real bugs that only fail sometimes.
- **C. Listen helper:** one shared function starts the server, and tries another port if `fetch` would refuse the one it got. It needs a list of refused ports.
- **D. Replace `fetch`** with `node:http`, which has no refused ports, in all the tests.
- **E. Fixed port range:** choose ports ourselves from a safe range. Test files run in parallel, so it must handle ports already in use.
- **F. Library:** use supertest, the project's first dependency.

## 4. Predictions and scores

| Option | Hours by hand | Lines changed | Tests broken | Random failure left |
| --- | ---: | ---: | ---: | --- |
| A. Do nothing | 0 | 0 | 0 | Yes |
| B. Retry | 0.5 | ~5 | 0 | Hidden, not removed |
| **C. Listen helper** | **1** | **~45** | **0** | **No** |
| D. Replace `fetch` | 4 | ~200 | 3–5 | No |
| E. Fixed range | 1.5 | ~40 | 0–1 | No, but port clashes are possible |
| F. Library | 6 | 300+ | 5+ | No |

For C, the prediction with an AI assistant is about 5 minutes from this commit to the last code commit, with 1–2 new tests.

| Option | Cost | Risk | Maint. | Removes it | **Score** |
| --- | ---: | ---: | ---: | ---: | ---: |
| A. Do nothing | 5 | 5 | 3 | 1 | 3.40 |
| B. Retry | 4 | 3 | 2 | 3 | 3.05 |
| **C. Listen helper** | 4 | 4 | 4 | 5 | **4.30** |
| D. Replace `fetch` | 2 | 2 | 2 | 5 | 2.90 |
| E. Fixed range | 3 | 3 | 3 | 4 | 3.30 |
| F. Library | 2 | 2 | 3 | 5 | 3.10 |

## 5. Decision: C

C has the best score. It removes the failure in one place, and the tests themselves stay as they are. Its weak point is the list of refused ports: if Node adds a port to its own list, ours must be updated. Fallback: E.

## 6. Predicted vs actual

| | Predicted | Actual |
| --- | --- | --- |
| Time, with an AI assistant | about 5 min | **1 min 49 s** |
| Lines changed | ~45 | **61** (50 added, 11 removed) |
| Existing tests broken | 0 | **0** |
| New tests | 1–2 | **3** (111 pass, three runs in a row) |
| Random failure left | No | **No**, for the 19 ports on the list |

Time runs from the decision commit (8c482e0, 10:41:23) to the fix commit (4dc9532, 10:43:12). Lines come from `git diff`, not counting this document.

The check from section 1, with the first server in `listings.test.js` forced onto port 10080, now passes 5 of 5. The two tests that force a refused port were committed first (cff7392) and failed with `bad port` before the fix.

**Why the estimates missed:**

- **More lines.** The third test was not planned. It checks that `fetch` really refuses every port on our list.
- **Less time.** Finding the cause was the slow part, and it was done before the decision commit, so the commit times don't include it.

**What is still open:**

- The cause of the original failure on the other computer is still not confirmed.
- If Node starts refusing another port above 1023, our tests will not notice that it is missing from the list.

**Same choice again? Yes.** C removed the failure without changing how the tests are written. One idea came up too late to be compared: ask `fetch` itself whether it accepts the port, which would need no list but adds a request for every test server.
