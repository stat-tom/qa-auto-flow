# Orchestrator reference

This page describes the part that is already built. For the planned stages, see [Architecture](architecture.md).

## Workflows

| Workflow | ID | Role |
|---|---|---|
| QA 00 Setup | `qa00Setup` | Creates the data tables and demo projects. Run by hand |
| QA 01 Orchestrator | `qa01Orchestrator` | Receives events, makes decisions, launches stages |
| QA 02 Configuration | `qa02Config` | Stage order and rules. The only place where you change them |
| QA 03 Rules | `qa03Rules` | Rules engine |
| QA 04 Submit result | `qa04SubmitResult` | Stores a stage result with its checksum, then notifies the orchestrator |
| QA 05 Watchdog | `qa05Watchdog` | Every 5 minutes, looks for runs past their deadline |
| QA 06 Errors | `qa06Errors` | Error workflow for stages. Turns a crash into an event |
| QA 07 Status | `qa07Status` | Writes the [status file](#status-file). Called by the orchestrator |
| QA 11 Explore | `qa11Explore` | Exploration stage: Antigravity tests the application. Needs the runner service, see [Setup](setup.md#test-testshop) |
| QA 13 Retest | `qa13Retest` | Retest stage: Playwright replays each finding `min_reproductions` times, without a model. In the `jira_retest` pipeline, it replays the [Jira tickets that are Ready For Test](setup.md#retest-jira-tickets) |
| QA 90 Self-test | `qa90SelfTest` | Self-test, run by hand. Also stands in for the stages of the `demo` pipeline, so it stays published |

## Status file

After it launches a stage, and when a run finishes or stops, the orchestrator calls **QA 07 Status**. It rebuilds `status/STATUS.md` from the data tables:

- the latest run and its status,
- every stage of its pipeline with its status, for example in progress, done or stopped,
- each decision with its reason,
- the findings of the last accepted result,
- earlier runs of the same project.

The file shows one project, the one with the latest activity, so it starts over when you test another one. Self-test runs are left out. Progress inside a stage is not shown. A failure to write the file does not affect the run.

## What happens when a stage finishes

```mermaid
sequenceDiagram
    participant S as Stage
    participant U as QA 04 Submit result
    participant O as QA 01 Orchestrator
    participant R as QA 03 Rules
    participant N as Next stage
    S->>U: run_id, step, payload
    U->>U: Compute SHA-256, store the result
    U->>O: Event "result"
    O->>O: Claim the run, or exit if the step is not current
    O->>R: Result, rules, profile
    R-->>O: Decision and broken rules
    O->>O: Save the decision and the new state
    O->>N: Launch with a new task
```

Launches do not wait for the stage to finish, so no execution hangs while an agent works.

## Events

| Event | Sent by | Effect |
|---|---|---|
| `start` | Form or another workflow | Checks the profile, creates the run, launches the first stage |
| `result` | QA 04 | Checks the result and decides |
| `error` | QA 06 | Counts as a `retry` |
| `timeout` | QA 05 | `stop`: the stage missed its deadline |
| `stuck` | QA 05 | `stop`: the orchestrator itself was interrupted during a check that should take seconds. The limit is 10 minutes |
| `resume` | Form | Repeats the stage where the run stopped |

The watchdog runs every 5 minutes, so a missed deadline can be noticed up to 5 minutes late.

## Decisions

When several rules are broken at once, the most severe decision wins: `stop`, then `goto`, `retry`, `drop_item`, `pass`.

| Decision | Next step | When its limit is used up |
|---|---|---|
| `pass` | Next stage in the list, or the end of the run | |
| `drop_item` | Next stage, without the dropped items | |
| `retry` | Same stage, with the list of broken rules in `feedback` | After `max_revisions` retries: `stop` |
| `goto` | The stage named in the rule, with only the failed items | After `max_fix_rounds` rounds: `pass`, and the items are recorded as open |
| `stop` | None. The reason is saved in the run | |

A stage can also define `if_empty_go_to`. When an accepted result has no items left, the run jumps to that stage. In the demo, a run with no confirmed findings skips the fix stage.

## Run states

```mermaid
stateDiagram-v2
    state "running" as active
    state "checking" as review
    state "finished" as finished
    state "stopped" as stopped
    [*] --> active: valid profile
    [*] --> stopped: invalid profile
    active --> review: result, error or timeout
    review --> active: next stage or retry
    review --> finished: last stage accepted
    review --> stopped: stop
    active --> stopped: stage could not be launched
    stopped --> review: resume
    finished --> [*]
```

### Duplicates and late results

Each launch of a stage gets a new `step` number. To process an event, the orchestrator claims the run: it updates the row only if the run is still in the expected state and at the expected step, and then reads the row back to confirm that the claim is its own. A result that arrives twice, or after the run has moved on, claims nothing and is ignored.

## Limits

Set them in `limits` in the project profile. Missing values use the defaults.

| Limit | Default | Meaning |
|---|---|---|
| `max_revisions` | 3 | Retries of one stage |
| `max_fix_rounds` | 3 | Returns from the retest to the fix stage |
| `max_new_bugs` | 25 | Findings accepted in one run |
| `min_reproductions` | 2 | How many times a finding must be reproduced |
| `stage_timeout_min` | 60 | Minutes a stage has to return a result |

A stage whose executor is `human` in the profile has no deadline.

## Project profile

The profile is a JSON document in the `profile` column of `qa_projects`. The orchestrator checks it before every run and saves a copy with the run.

```json
{
  "pipeline": "demo",
  "environment": "test",
  "repo": { "sources": ["src/"] },
  "out_of_scope": ["admin panel"],
  "executors": { "explore": "agent-a", "fix": "agent-b", "verify": "agent-c" },
  "limits": { "max_revisions": 3, "stage_timeout_min": 60 },
  "human_approval": []
}
```

| Field | Use |
|---|---|
| `pipeline` | Name of the stage list in QA 02. Required |
| `environment` | Must be `test` or `staging`. Required |
| `repo.sources` | Directories a fix may change |
| `out_of_scope` | Areas whose findings are dropped. Compared with the `area` of an item, ignoring case |
| `executors` | Who does the work. `fix` and `verify` must be different |
| `limits` | See above. Values must be non-negative numbers |
| `human_approval` | Reserved. It must be empty for now, otherwise the profile is rejected |

The `explore` pipeline also reads these fields, see [`projects/testshop.json`](../projects/testshop.json):

| Field | Use |
|---|---|
| `target.base_url` | Address of the application for the retest, as seen from the browser container |
| `target.host_url` | Address for Antigravity, as seen from the host. Without it, `base_url` is used |
| `areas` | List of areas, each with a `name` and `requirements` (`id`, `text`). Cover the whole application: exploration runs one session per area and looks no further. Every requirement needs a verdict |
| `agy_model` | Optional. A model name from `agy models` |

The `jira_retest` pipeline needs `target` and `tracker.project_key`, the key of the Jira project, see [`projects/testshop-retest.json`](../projects/testshop-retest.json).

The full design adds more fields, such as the issue tracker and exit criteria. See [Architecture](architecture.md#project-profile).

## Rules

A rule names a check and the decision to take when the check fails:

```js
{ id: 'D3-01', check: 'build_matches', params: { stage: 2 }, on_fail: 'stop' }
```

Rules with `drop_item` run first. The remaining rules then judge only the items that are left.

| Check | Parameters | Fails when |
|---|---|---|
| `has_fields` | `fields` | The result lacks one of the fields. Dotted paths work, for example `meta.build` |
| `items_have_fields` | `fields` | An item lacks one of the fields |
| `unique_ids` | | Two items share an `id` |
| `min_items` | `min`, optional `message` | There are fewer items than `min`. `message` replaces the default reason |
| `max_items_limit` | `limit` | There are more items than the named profile limit |
| `min_value_limit` | `field`, `limit` | A number in an item is below the named profile limit |
| `in_scope` | | The `area` of an item is listed in `out_of_scope` |
| `files_in_sources` | | `changed_files` contains a path outside `repo.sources` |
| `covers_input` | | An item from the input has no counterpart in the result |
| `every_item_has_evidence` | | An item has no `evidence` |
| `known_results` | | The `result` of an item is neither `passed` nor `failed` |
| `no_denied_actions` | | `meta.denied_actions` is not empty |
| `build_matches` | `stage` | `meta.build` differs from the build of the given stage |
| `executor_differs` | `stage` | `meta.executor` is missing or the same as in the given stage |
| `no_failed_items` | | An item has the result `failed` |
| `requirements_checked` | | A requirement in `areas[].requirements` has no `passed` or `failed` entry in `meta.checked`, or a failed one has no item naming it in `spec_ref` or `also_violates` |

Some rules are built in and always apply:

| ID | Trigger | Decision |
|---|---|---|
| `S0-01` | The stored result no longer matches its checksum | `stop` |
| `S0-02` | The result is not an object with an `items` list | `retry` |
| `S0-03` | An item has no `id` | `retry` |
| `Z-00` | The current stage is missing from the configuration | `stop` |
| `Z-01` | The stage workflow crashed | `retry` |
| `Z-02` | The stage missed its deadline | `stop` |
| `Z-03` | The orchestrator was interrupted during a check | `stop` |
| `Z-04` | The result was not found in `qa_artifacts` | `stop` |

## Stage contract

### Input

The orchestrator passes one item to the stage:

| Field | Content |
|---|---|
| `run_id`, `project`, `sprint`, `scope` | Identify the run |
| `stage`, `stage_name`, `step` | Identify this launch. Return `run_id`, `stage` and `step` unchanged |
| `revision` | 0 on the first attempt, higher on a retry |
| `fix_round` | How many times the run has gone back for fixes |
| `profile` | The project profile |
| `input` | Accepted result of the previous stage. After `goto`: `from_stage` and the failed items |
| `context` | Accepted results of earlier stages, keyed by stage number |
| `feedback` | Broken rules after `retry` or `goto`: `id`, `check`, `detail` |

### Output

The stage passes this to **QA 04 Submit result**:

```json
{
  "run_id": "demo-20261226-100000-ab12",
  "stage": 1,
  "step": 1,
  "revision": 0,
  "payload": {
    "meta": { "executor": "agent-a", "build": "3f2c1e9", "denied_actions": [] },
    "items": [
      {
        "id": "F-01",
        "title": "Save button does nothing",
        "area": "Settings",
        "spec_ref": "§2.1",
        "reproduced_count": 2,
        "evidence": "https://files.example.com/f-01.png"
      }
    ]
  }
}
```

`items` is always a list, and every item needs an `id`. The other fields depend on the rules of the stage.

## Data tables

| Table | Columns |
|---|---|
| `qa_projects` | `project`, `active`, `profile`, `note` |
| `qa_runs` | `run_id`, `project`, `sprint`, `scope`, `pipeline`, `status`, `stage`, `step`, `revision`, `fix_round`, `claimed_by`, `execution_id`, `deadline_at`, `reason`, `input`, `feedback`, `open_items`, `dropped_items`, `profile` |
| `qa_artifacts` | `run_id`, `stage`, `step`, `revision`, `status`, `sha256`, `payload`, `accepted`, `dropped` |
| `qa_decisions` | `run_id`, `project`, `sprint`, `stage`, `step`, `event`, `decision`, `next_stage`, `failed_rules`, `dropped`, `reason`, `config_version` |

n8n adds `id`, `createdAt` and `updatedAt` to every table. Lists and objects are stored as JSON text.

When a profile is rejected or a stage cannot be launched, the reason is saved in `qa_runs.reason`, with no row in `qa_decisions`.

## Status values

| Value | Table | Meaning |
|---|---|---|
| `running` | `qa_runs` | A stage is working on the run |
| `checking` | `qa_runs` | The orchestrator is checking a result |
| `finished` | `qa_runs` | All stages are done |
| `stopped` | `qa_runs` | The run stopped. Fix the cause and resume it from the form |
| `new` | `qa_artifacts` | Result saved, not checked yet |
| `accepted` | `qa_artifacts` | The rules accepted the result |
| `rejected` | `qa_artifacts` | The rules did not accept the result |
| `returned` | `qa_artifacts` | The result sent the run back to an earlier stage |
