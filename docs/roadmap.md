# Roadmap

The order follows the biggest unknowns, not the stage numbers. Every step ends with a test that can be repeated.

The reference application is BookNow from [agentic-manual-testing-roadmap](https://github.com/stat-tom/agentic-manual-testing-roadmap). Its [Sprint 1 report](https://github.com/stat-tom/agentic-manual-testing-roadmap/blob/main/resources/test-report-sprint-1.md) lists 14 bugs (BOOK-53 to BOOK-66), which makes it possible to measure what the agents find and what they miss.

## Build steps

| Step | Scope | Done when |
|---|---|---|
| 1. Foundation | Data tables, orchestrator, rules, error handler, watchdog, three trial stages | Each of the five decisions works on a prepared result. The same result sent twice starts the next stage once. A missing result ends with `stop` |
| 2. Reference application | A build of BookNow with its 14 bugs put back | Each bug is confirmed by hand, once |
| 3. Exploration, one area | Executor router, prompt log, stage 4 for the login area | On the buggy build, the login bugs (BOOK-54, 55 and 56) get through. On the fixed build, no false bug does |
| 4. Exploration, complete | The remaining areas | Finds all 7 Critical and High bugs, and at least 12 of 14 overall |
| 5. Stages 1–3 | Requirements, test design, Jira writer | The rules reject a deliberately broken set: no negative scenarios, a repeated ID, a quote that is not in the specification |
| 6. Stages 5 and 7 | Bug reports, verification plan | Every code quote passes validation. The planner groups bugs fixed in one function |
| 7. Stages 6 and 8 | Fixes by Copilot, retest by Playwright, code check by Antigravity | For a pull request that fixes 13 of 14 bugs, the run goes back to stage 6 with the remaining one. Without browser permission, nothing is marked as passed |
| 8. Stage 9 | Report | On Sprint 1 data: 52 cases, 43 completed, 14 bugs, a No-Go recommendation |
| 9. Full automation | Stages 1–9 on the buggy build | Three runs in a row end with a report, without a person, and meet the thresholds from steps 4 and 7 |
| 10. Second project | A new profile for another application | Stages 1–5 and 9 work with no change in any workflow |

**Current state:** the files for step 1 are ready and pass all 12 scenarios on an emulator. The step closes when the self-test passes on a real n8n instance.

Until step 9 is done, write to a separate test project in Jira. The thresholds in steps 3 and 4 are proposals to adjust after the first measurement.

## Risks

| Risk | Effect | Safeguard |
|---|---|---|
| The browser session is lost between agent steps | The agent lands on the login page and reports false bugs | MCP Client Tool 1.4 or later, one execution per area |
| Page snapshots fill the model context | The agent loses track, or the session gets expensive | Separate run per area, iteration limit, only the tools it needs |
| The agent reports bugs that do not exist | Noise in Jira | Two reproductions in clean sessions, `max_new_bugs`, the `qa-auto` label |
| The agent quotes the wrong line of code | Developers lose time | A validator compares the quote with the file at the given commit |
| A page or comment contains instructions for the agent | Unwanted actions | No write access to Jira for agents, separate networks |
| The Copilot task API is in preview | Stage 6 may stop working after an API change | Fixes by a developer, with a link to the pull request |
| The application needs SSO or a 2FA code | The agent cannot get past the login page | Test account without 2FA, or a saved session passed to Playwright MCP with `--storage-state` |
| The agent changes data in a shared environment | Other people's tests break | Separate account and test data, a reset method in the profile, production blocked |
| The rules accept a wrong result | The mistake travels through later stages unseen | Measure on the reference application before every change of rules, model or prompt. The report always shows unconfirmed items and the number of retries |

## Open decisions

| Decision | Proposal | Consequence |
|---|---|---|
| Who makes the fixes | Copilot, retested by Playwright, code checked by Antigravity | Needs a paid Copilot plan and a GitHub user token. With manual fixes, the run waits for the pull request |
| How Antigravity signs in | Gemini API key | Works without a person. A Google account needs an earlier sign-in on that machine |
| Rule thresholds | 2 reproductions, 25 new bugs, 3 retries, 3 fix rounds | Stricter thresholds mean fewer mistakes but more stopped runs |
| Notification channel | Telegram or e-mail | Decides which credential is needed |
| Jira labels | `result-passed`, `result-failed`, `result-blocked` and `qa-auto` in every project | Without them, Jira shows neither test results nor what was created automatically |
