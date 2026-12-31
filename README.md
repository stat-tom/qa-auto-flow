# Agentic QA orchestration for n8n

n8n workflows that move a manual-testing process forward stage by stage. An orchestrator launches each stage, checks its result against rules written in code, and only then launches the next one. Nobody has to approve anything between stages.

The full design covers nine stages, from requirements to a Go/No-Go report. This repository currently contains the orchestrator and first versions of two stages: exploration by Antigravity and a retest of its findings by Playwright. They have been tried on the login area of [TestShop](resources/TestShop_buggy/).

The workflows contain nothing specific to one application. Everything that differs between projects lives in a project profile.

## Status

This is work in progress. The orchestration core is built. Of the stages that call AI agents, only exploration exists so far.

| Part | State |
|---|---|
| Orchestrator, rules engine, watchdog, error handler, data tables | Built |
| A self-test with 12 scenarios, which stands in for the stages with prepared results | Built |
| Exploration (QA 11) and retest (QA 13): Antigravity explores, Playwright replays each finding without a model | Built. On TestShop login, Antigravity found the planted bugs and the replay reproduced them, see [Test TestShop](docs/setup.md#test-testshop) |
| Retest of Jira tickets that are Ready For Test | Built, tried with a stand-in for Jira, see [Retest Jira tickets](docs/setup.md#retest-jira-tickets) |
| The other AI stages, writing to Jira, full fix verification | Designed, see [Architecture](docs/architecture.md) |

The self-test described in [Setup](docs/setup.md) passes on n8n 2.45.4. Run it first after installing.

## How it works

```mermaid
flowchart LR
    form([Start form]) --> orch[Orchestrator]
    orch -->|launch with a task| stage[Stage workflow]
    stage -->|result| submit[Submit result]
    submit -->|notify| orch
    orch <-->|check result| rules[Rules engine]
    guard[Watchdog] -.->|no result in time| orch
    errors[Error handler] -.->|stage crashed| orch
    orch --> done([Finished or stopped, with a reason])
```

Stages never call each other. Each one hands its result back, and the orchestrator picks one of five decisions:

| Decision | When | What happens |
|---|---|---|
| `pass` | All rules are met | The next stage starts |
| `drop_item` | A single item breaks a rule | The item is set aside, the rest moves on |
| `retry` | The result is incomplete or malformed | The same stage runs again and gets the list of broken rules |
| `goto` | A fix did not work | The run goes back to an earlier stage |
| `stop` | A critical rule is broken, a limit is used up, or no result arrived | The run stops and records why |

Every decision is stored with the rule that caused it, so you can see later why a run moved on, went back or stopped.

## Quick start

You need n8n 2.45 or later (2.x or 3.x) running in Docker Compose.

```bash
./install.sh ~/docker/n8n
```

The argument is the directory with your `compose.yaml`. The script imports the workflows, publishes them and restarts n8n. Then, in n8n:

1. Run **QA 00 Setup** once. It creates the data tables and two demo projects.
2. Run **QA 90 Self-test**. After about 90 seconds every row in the last node should say `OK`.

Do not import the files with the button in the editor. The editor gives workflows new IDs, which breaks the links between them.

[Setup](docs/setup.md) covers the details, starting a run from the form, and troubleshooting.

## Documentation

| Document | What it covers |
|---|---|
| [Setup](docs/setup.md) | Installation, self-test, starting and resuming a run, troubleshooting |
| [Orchestrator reference](docs/orchestrator.md) | Events, decisions, limits, rules, stage contract, data tables |
| [Extending](docs/extending.md) | Adding a project, a rule, a real stage or a notification |
| [Architecture](docs/architecture.md) | The full nine-stage design and the reasons behind it |
| [Agent deployment](docs/agent-deployment.md) | Planned containers, credentials and Antigravity setup |
| [Roadmap](docs/roadmap.md) | Build steps with acceptance criteria, risks, open decisions |

## Repository structure

```text
.
├── README.md
├── install.sh           install script
├── workflows/           11 n8n workflow files
├── status/              STATUS.md of the project under test, written by the orchestrator
├── projects/            project profiles to copy into qa_projects
├── runner/              host service that runs Antigravity for n8n
├── resources/           TestShop requirements and, in TestShop_buggy/, the application under test
└── docs/                documentation
```

## Design principles

- **Code decides, models do the work.** Rules are plain JavaScript, so the same result always gets the same decision.
- **One orchestrator.** Only it changes the state of a run and launches stages.
- **State is saved first.** The orchestrator stores its decision before it launches the next stage, so a stopped run can be resumed.
- **Repeats are harmless.** The same result sent twice starts the next stage once.
- **Everything has a limit.** Retries, fix rounds and waiting time are all capped in the profile.
- **Never against production.** A profile must declare the `test` or `staging` environment, otherwise the run does not start.

## Background

The nine-stage process comes from [agentic-manual-testing-roadmap](https://github.com/stat-tom/agentic-manual-testing-roadmap), where a person moves work from one stage to the next. This project automates those transitions. The application under test here is [TestShop](resources/TestShop_buggy/), a small web shop with planted bugs, listed in the [roadmap](docs/roadmap.md). Its expected behaviour is described in the [requirements](resources/testshop-requirements.md).
