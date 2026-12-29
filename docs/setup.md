# Setup

This page covers what you can run today: the orchestration core and three trial stages. The trial stages return prepared results. They do not use an AI model, Jira or a browser, so running them costs nothing.

## Requirements

- n8n 2.45 or later (2.x or 3.x) running in Docker Compose. The files were written against the n8n 3.8.0 source code.
- A terminal on the machine that runs n8n.

## Install

1. Open the directory that contains `install.sh`.
2. Run the script with the directory where your `compose.yaml` is:

   ```bash
   ./install.sh ~/docker/n8n
   ```

   If the n8n service has a different name in your compose file, add it as the second argument:

   ```bash
   ./install.sh ~/docker/n8n my-n8n-service
   ```

3. In n8n, open **QA 00 Setup** and run it. It creates four data tables and the demo projects `demo` and `demo-bad`.

The script does the following:

1. Checks that the service is running and that n8n is version 2.45 or later (2.x or 3.x).
2. Stops if the workflows are already there, so that it does not overwrite your changes.
3. Imports the files with their original IDs.
4. Publishes nine workflows in the order their dependencies require. **QA 00 Setup** and **QA 90 Self-test** stay unpublished, because you run them by hand.
5. Checks that all nine are published.
6. Restarts n8n. This interrupts any other workflow that is running at that moment.

| Option | Effect |
|---|---|
| `--overwrite` | Imports again and **replaces your edits**, including the stage configuration |
| `SKIP_VERSION_CHECK=1` (environment variable) | Skips the version check |

## Run the self-test

Open **QA 90 Self-test** and run it. It starts 12 scenarios on the demo projects, waits about 90 seconds and compares the recorded decisions with the expected ones. The last node, **Compare**, shows a `TOTAL` row and one row per scenario. In the `result` column every row should say `OK`.

| Scenario | What happens | Expected decisions |
|---|---|---|
| `ok` | Everything is correct | pass, pass, pass |
| `drop` | One finding was reproduced too few times | drop_item, pass, pass |
| `revise` | Evidence is missing, then the stage corrects it | retry, pass, pass, pass |
| `revision_limit` | The stage keeps returning a bad result | retry ×3, stop |
| `go_back` | A bug is still there after the fix | pass, pass, goto, pass, pass |
| `round_limit` | A bug cannot be fixed | goto ×3, then pass with the bug left open |
| `stop` | A change touches files outside the allowed directories | pass, stop |
| `silence` | A stage never returns a result | pass, stop |
| `exception` | A stage workflow crashes | retry, pass, pass, pass |
| `duplicate` | The same result arrives twice | pass, pass, pass |
| `empty` | Nothing is left after items are dropped | drop_item, pass (stage 2 is skipped) |
| `bad_profile` | The profile points at production | The run does not start |

## Start a run

Open `http://localhost:5678/form/qa-start` and fill in the form:

| Field | Meaning |
|---|---|
| **Project** | Project name from the `qa_projects` table |
| **Sprint** | Free text, stored with the run |
| **Scope** | Scope of the run. For the `demo` project, type a scenario name from the table above |
| **Resume run** | ID of a stopped run to resume. Leave it empty for a new run |

To follow a run, open the data tables in n8n. `qa_runs` shows the current state, and `qa_decisions` shows each decision with its reason.

## Resume a stopped run

1. Find the `run_id` and the `reason` in `qa_runs`.
2. Fix the cause.
3. Open the form and enter the `run_id` in **Resume run**. Leave the other fields empty.

The orchestrator repeats the stage where the run stopped. It uses the profile saved when the run started, so after changing the profile you need a new run.

## Before you connect real stages

- **Protect the form.** It has no authentication. Turn on Basic Auth in the **Start form** node, or keep n8n off the network.
- **Keep screenshots out of the tables.** n8n limits the total size of all data tables, 200 MiB by default. Store files elsewhere and save only their addresses.
- **Set a realistic time limit.** The `demo` project uses a stage limit of 1 minute to keep the self-test short. Without a value in the profile, the limit is 60 minutes.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| "Workflow is not active and cannot be executed" | A workflow is not published. Publish it in the editor |
| A data table is not found | Run **QA 00 Setup** first. Keep all workflows and tables in the same n8n project |
| `exception` fails in the self-test | Check that **QA 06 Errors** is published |
| `silence` fails in the self-test | The machine may have been too slow. Run the self-test again |
| The script says the workflows are already there | Importing again would remove your changes. Add `--overwrite` if that is what you want |
| An edit has no effect on runs from the form | Runs from the form use the published version. Publish the workflow after editing |
