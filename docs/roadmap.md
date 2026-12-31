# Roadmap

The order follows the biggest unknowns, not the stage numbers. Every step ends with a test that can be repeated.

The reference application is [TestShop](../resources/TestShop_buggy/), a small web shop in this repository. Adding `?fixed` to its address turns all planted bugs off. The list below makes it possible to measure what the agents find and what they miss. Do not give it to an agent.

| ID | Area | Planted bug |
|---|---|---|
| TS-01 | Login | An empty username signs in instead of showing "Username is required" |
| TS-02 | Login | An empty password signs in |
| TS-03 | Login | A wrong username or password is accepted |
| TS-04 | Login | `locked_user` can sign in |
| TS-05 | Login | The password is not masked |
| TS-06 | Login | Protected pages open without signing in |
| TS-07 | Login | The login page shows the menu and the cart |
| TS-08 | All pages | The browser tab title is "Untitled" |
| TS-09 | Products | The Bike Light picture is broken |
| TS-10 | Products | Pictures have no alternative text |
| TS-11 | Products | Sorting by name Z to A does not reverse the list |
| TS-12 | Products | Sorting by price compares text, not numbers |
| TS-13 | Cart | The cart badge does not go down when an item is removed |
| TS-14 | Cart | **Remove** in the cart removes the first item, not the chosen one |
| TS-15 | Checkout | The information form accepts empty fields |
| TS-16 | Checkout | The total leaves out the tax |
| TS-17 | Checkout | The cart is not emptied after the order is finished |

The specification that stages 1 to 3 need is in [TestShop requirements](../resources/testshop-requirements.md).

## Build steps

| Step | Scope | Done when |
|---|---|---|
| 1. Foundation | Data tables, orchestrator, rules, error handler, watchdog, self-test with prepared results | Each of the five decisions works on a prepared result. The same result sent twice starts the next stage once. A missing result ends with `stop` |
| 2. Reference application | TestShop with its 17 planted bugs | Each bug is confirmed by hand, once |
| 3. Exploration, one area | Executor router, prompt log, stage 4 for the login area | On the buggy build, the login bugs (TS-01 to TS-08) get through. On the fixed build, no false bug does |
| 4. Exploration, complete | The remaining areas | Finds at least 15 of 17, including TS-01 to TS-07, TS-14 and TS-16 |
| 5. Stages 1–3 | Requirements, test design, Jira writer | The rules reject a deliberately broken set: no negative scenarios, a repeated ID, a quote that is not in the specification |
| 6. Stages 5 and 7 | Bug reports, verification plan | Every code quote passes validation. The planner groups bugs fixed in one function |
| 7. Stages 6 and 8 | Fixes by Copilot, retest by Playwright, code check by Antigravity | For a pull request that fixes 16 of 17 bugs, the run goes back to stage 6 with the remaining one. Without browser permission, nothing is marked as passed |
| 8. Stage 9 | Report | On the results of one full TestShop run, the numbers match a count by hand, and an open login bug leads to a No-Go recommendation |
| 9. Full automation | Stages 1–9 on the buggy build | Three runs in a row end with a report, without a person, and meet the thresholds from steps 4 and 7 |
| 10. Second project | A new profile for another application | Stages 1–5 and 9 work with no change in any workflow |

**Current state:** step 1 is closed, as the self-test passes on n8n 2.45.4. Exploration has started without the executor router and the prompt log. In a trial on the login area, Antigravity found TS-01 to TS-08 and a Playwright replay reproduced them. The profile now covers every area, with one session per area, but a full exploration has not been run. An exploration of the fixed build has not been tried either, so steps 3 and 4 are open.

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
| How Antigravity signs in | Gemini API key | Works without a person. A Google account needs an earlier sign-in on that machine, which is what the built exploration stage uses |
| Rule thresholds | 2 reproductions, 25 new bugs, 3 retries, 3 fix rounds | Stricter thresholds mean fewer mistakes but more stopped runs |
| Notification channel | Telegram or e-mail | Decides which credential is needed |
| Jira labels | `result-passed`, `result-failed`, `result-blocked` and `qa-auto` in every project | Without them, Jira shows neither test results nor what was created automatically |
