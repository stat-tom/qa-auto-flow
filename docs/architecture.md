# Architecture

This page describes the full design: nine testing stages run by one orchestrator. The orchestration core exists and is documented in the [Orchestrator reference](orchestrator.md). Everything marked "planned" below does not exist yet.

## Goal

A person starts a run and later gets a report, or a message that the run stopped and why. In between, the orchestrator moves the work forward by rules. The same workflows serve any web application, and a profile describes the differences.

## Main decisions

| Decision | Reason |
|---|---|
| The orchestrator and the rules are code, not a language model | A model in this role could skip a step or accept an incomplete result |
| Agents return JSON and never write to Jira themselves | Only one workflow with its own token writes to Jira, and only after the rules are met |
| Numbers are calculated in code | Coverage, pass rate and exit criteria must not depend on a model |
| The executor of a stage is replaceable | An n8n agent, Antigravity, GitHub Copilot or a person returns the same JSON format |
| The author of a fix never verifies it | With no human check between stages, this is the most important safeguard |

## Components

```mermaid
flowchart TB
    form([Start form]) --> orch
    subgraph core [Orchestration core, built]
        orch[Orchestrator] <--> rules[Rules]
        guard[Watchdog] --> orch
        errors[Error handler] --> orch
        orch <--> tables[(Data tables)]
    end
    subgraph planned [Stages and integrations, planned]
        stages[Stages 1 to 9] --> exec[Executor router]
        exec --> agents[n8n agents, Antigravity, Copilot]
        writer[Jira writer]
        prompts[Prompt log]
    end
    orch -->|launch| stages
    stages -->|result| orch
    orch -->|accepted result only| writer
    exec --> prompts
    agents -->|read only| jira[(Jira)]
    writer -->|write| jira
    agents --> browser[Browser via Playwright MCP] --> app[Application under test]
```

The planned shared workflows are:

- **Executor router.** Sends a task to an n8n agent, Antigravity or Copilot and checks that the answer follows the schema.
- **Jira writer.** Runs only on request from the orchestrator and accepts only results that passed the rules and match their checksum.
- **Prompt log.** Stores every prompt with its model and version.

## Stages

All nine stages are planned. Only first versions of stage 4 and of the replay in stage 8 exist. The self-test imitates findings, fixes and retest with prepared results.

```mermaid
flowchart LR
    s13[1-3 Preparation] --> s4[4 Exploration] --> s5[5 Bug reports] --> s6[6 Fixes] --> s7[7 Plan] --> s8[8 Retest] --> s9[9 Report]
    s4 -.->|nothing confirmed| s8
    s8 -.->|bug still present| s6
```

| Stage | Agent | Plain code | Result |
|---|---|---|---|
| 1. Requirements analysis | Analyst, no tools | Downloads the specification and code, records the commit SHA | Feature list by specification section, test plan with measurable exit criteria |
| 2. Test case design | Designer, two passes: scenarios, then full cases | Checks that each requirement has a positive, a negative and a boundary scenario, or a reason why not | Scenarios and full test cases |
| 3. Test cases in Jira | None | Creates issues in batches, adds them to the sprint, compares them with stage 2 | Created keys and differences |
| 4. Exploration | Antigravity with a browser | Playwright replays the steps of each finding in two clean sessions | Findings with replayable steps, a proof and a reproduction count |
| 5. Bug reports and links | Reporter with read-only Jira access | Checks that each quoted line of code exists, looks for duplicates | Bug drafts linked to test cases |
| 6. Fixes and pull request | The `fix` executor from the profile | Waits for the pull request, moves bugs to in progress | Pull request link, commit SHA, working build |
| 7. Verification plan | Planner with read-only Jira access and the diff | Groups bugs fixed in the same function | Three-step procedure per bug, regression list with reasons |
| 8. Retest and execution | The `verify` executor from the profile | Playwright replays the steps of each bug, records the build, browser and operating system | Result and evidence for every item |
| 9. Report | Reporter, writes only the description and risks | Calculates metrics from Jira, evaluates exit criteria | Markdown report with a Go/No-Go recommendation |

Stage 8 also runs every test case that has no result yet. The original process moves from writing test cases straight to exploration, so some prepared cases could be left without a run.

In the built version, the replay that stage 4 needs is a workflow of its own, **QA 13 Retest**, listed as stage 8 in the `explore` pipeline. It confirms new findings and takes no screenshots. In the `jira_retest` pipeline it also [replays Jira tickets that are Ready For Test](setup.md#retest-jira-tickets). The rest of stage 8, such as the check of the build and the evidence, is planned.

## Rules between stages

| Transition | Result must meet | Otherwise |
|---|---|---|
| 1 → 2 | Every specification section belongs to an area. Every feature quotes text that exists in the specification. Exit criteria match the profile | `retry` |
| 2 → 3 | Every requirement has the needed scenarios. IDs are unique. Every case has steps, an expected result and a section number | `retry` |
| 3 → 4 | Jira returns exactly the cases that came out of stage 2 | `retry` |
| 4 → 5 | A finding was reproduced in two clean sessions, has a section number and a screenshot, and is in scope | `drop_item`. If none are left, go to stage 8 |
| 5 → 6 | Quoted code is on the given line, the bug has no duplicate, the number of bugs is within the limit | Quote: `retry`. Duplicate: `drop_item`. Limit: `stop` |
| 6 → 7 | The pull request exists and its build responds. Changes stay within the allowed directories | No pull request or build: `retry`. Changes elsewhere: `stop` |
| 7 → 8 | Every fixed bug has a procedure. Regression covers areas that use the changed files | `retry` |
| 8 → 9 | Every item has a result and evidence. The build matches the pull request. The verifier is not the author of the fix. No bug remains | Evidence: `retry`. Build or verifier: `stop`. Bug remains: `goto` stage 6 |
| 9 → end | Numbers in the report match those calculated from Jira. Go only when all exit criteria are met | `retry` |

## Project profile

The final profile extends the [current one](orchestrator.md#project-profile) with fields for the planned stages:

```json
{
  "project": "my-app",
  "pipeline": "web",
  "environment": "test",
  "tracker": { "type": "jira", "project_key": "APP" },
  "repo": {
    "url": "https://github.com/example/my-app",
    "spec": "docs/requirements.md",
    "sources": ["src/"],
    "results": "qa/"
  },
  "areas": [
    { "code": "LOG", "name": "Login", "spec_ref": "§1.1" }
  ],
  "target": {
    "type": "web",
    "base_url": "http://app-under-test",
    "host_url": "http://127.0.0.1:8080",
    "credential": "my-app-test-user",
    "data_reset": "reload"
  },
  "out_of_scope": ["payments"],
  "exit_criteria": { "high_executed_pct": 100, "open_p1_max": 0, "open_p2_max": 2 },
  "executors": { "explore": "antigravity", "fix": "copilot", "verify": "playwright" },
  "human_approval": [],
  "limits": { "max_revisions": 3, "max_fix_rounds": 3, "max_new_bugs": 25, "min_reproductions": 2, "stage_timeout_min": 60 }
}
```

`credential` is the name of a credential stored in n8n. Passwords never go into the profile.

## Verifying fixes

A fix is checked twice: Antigravity reads the code change, and Playwright replays the steps of the bug on the running application. Only the orchestrator closes a bug, after both checks succeed and evidence is attached.

```mermaid
flowchart LR
    pr[Pull request] --> code[Code check: does the change remove the cause?]
    pr --> test[Retest in the browser, same commit]
    code --> rules{Rules}
    test --> rules
    rules -->|both passed, with evidence| closed([Bug closed])
    rules -->|bug still present| fix[Back to stage 6]
    rules -->|wrong build or same executor| stopped([Run stopped])
```

- **Code check.** Compares the diff with the bug report and the specification. The verdict says whether the change removes the cause, is partial, or does not concern the bug. It also lists other places that use the same code.
- **Retest.** Playwright replays the recorded steps, without a model, on a build made from the same commit. The bug is fixed when its proof no longer holds.

A result does not count as passed when the agent was refused a tool, when evidence is missing, or when the build differs from the commit in the pull request.

## Security

- Agents can read Jira but not write to it. Only the executor that makes fixes can change code, and only through a pull request.
- The browser runs in a network separated from the Jira server, so a tested page cannot reach it.
- The verifying agent works on a disposable copy of the code and has no token that could push changes.
- A run never merges a pull request, never deploys and never deletes issues. Go/No-Go is a recommendation.
- Everything created automatically gets the `qa-auto` label, so mistakes can be found with one filter.
- The profile check rejects every environment except `test` and `staging`. It relies on what the profile declares and does not inspect the address.

## What can be replaced

| Part | First version | Alternatives | What to add |
|---|---|---|---|
| Issue tracker | Jira | GitHub Issues, Azure DevOps | A new writer workflow and a read-only MCP server |
| Application type | Web through Playwright MCP | API, mobile | A new tool for the explorer and an evidence format |
| Executor | n8n agent, Antigravity, Copilot, a person | Any agent with a headless mode | A new branch in the executor router |
| Code repository | GitHub | GitLab, Bitbucket | Fetching files and diffs |

Each variant accepts and returns the same JSON, so the orchestrator, the rules and the report stay the same.
