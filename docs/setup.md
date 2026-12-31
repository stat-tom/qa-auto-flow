# Setup

This page covers what you can run today: the orchestration core, the self-test and the exploration stage. The self-test uses prepared results instead of real stages. It does not use an AI model, Jira or a browser, so running it costs nothing. [Exploration](#test-testshop) uses Antigravity and a browser. [Retest of Jira tickets](#retest-jira-tickets) uses Jira and a browser.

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
4. To get the [status file](orchestrator.md#status-file), mount a directory into the n8n service and recreate the container with `docker compose up -d n8n`:

   ```yaml
   volumes:
     - /path/to/qa-auto-flow/status:/home/node/.n8n-files/qa-status
   ```

The script does the following:

1. Checks that the service is running and that n8n is version 2.45 or later (2.x or 3.x).
2. Stops if the workflows are already there, so that it does not overwrite your changes.
3. Imports the files with their original IDs.
4. Publishes nine workflows in the order their dependencies require. **QA 00 Setup** stays unpublished, because you run it by hand. **QA 90 Self-test** is published, because the orchestrator calls it for the stages of the demo projects. **QA 11 Explore** stays unpublished until you [set up its service](#test-testshop).
5. Checks that all nine are published.
6. Restarts n8n. This interrupts any other workflow that is running at that moment.

| Option | Effect |
|---|---|
| `--overwrite` | Imports again and **replaces your edits**, including the stage configuration, selected credentials and form authentication |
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

## Test TestShop

The `explore` pipeline tests the application of a project profile in two stages:

1. **QA 11 Explore.** Antigravity checks every requirement in a real browser, then explores the same areas for other defects. Each area of the profile gets its own session, one after another, so the profile should cover the whole application.
2. **QA 13 Retest.** Playwright replays the steps of each finding in a new browser, without a model, as many times as `limits.min_reproductions` says (2 by default). A finding that is not reproduced every time is dropped.

Antigravity runs on the host, so n8n reaches it through a small service in `runner/`. The service accepts one request: run an exploration for a profile. Antigravity gets a browser and nothing else. It cannot run commands, and the run starts in an empty directory, so it tests the application from the outside.

TestShop has planted bugs. Adding `?fixed` to its address turns them off.

1. Add these two services to your `compose.yaml`. `--isolated` keeps browser sessions apart.

   ```yaml
   services:
     playwright-mcp:
       image: mcr.microsoft.com/playwright/mcp
       init: true
       shm_size: 2gb
       command: [--headless, --browser, chromium, --no-sandbox, --port, "8931", --host, 0.0.0.0, --allowed-hosts, "playwright-mcp:8931", --isolated]
     testshop:
       image: nginx:alpine
       volumes: ["/path/to/qa-auto-flow/resources/TestShop_buggy:/usr/share/nginx/html:ro"]
       ports: ["127.0.0.1:8080:80"]
   ```

   Then run `docker compose up -d playwright-mcp testshop`. TestShop is at `http://localhost:8080` for you and Antigravity, and at `http://testshop/` for the retest.
2. Install the [Antigravity CLI](https://antigravity.google/docs/cli-overview) on the host and sign in with `agy login`.
3. Find the gateway and subnet of the n8n network:

   ```bash
   docker network inspect n8n_default --format '{{range .IPAM.Config}}{{.Subnet}} {{.Gateway}}{{end}}'
   ```

   The service listens on `172.19.0.1:8765`. If your gateway differs, set `QA_RUNNER_HOST` in the unit file and change the URL in the node **Explore with Antigravity**.
4. Copy `runner/qa-runner.service` to `~/.config/systemd/user/`, correct the paths in it, and start it:

   ```bash
   systemctl --user daemon-reload
   systemctl --user enable --now qa-runner
   ```

5. If a firewall blocks containers, allow the n8n subnet, for example with UFW:

   ```bash
   sudo ufw allow from 172.19.0.0/16 to 172.19.0.1 port 8765 proto tcp
   ```

6. Give n8n the token of the service. The command writes a credential file, which you import and then delete:

   ```bash
   node runner/server.mjs --credential /tmp/qa-runner-credential.json
   docker compose cp /tmp/qa-runner-credential.json n8n:/tmp/
   docker compose exec -u root n8n chown node /tmp/qa-runner-credential.json
   docker compose exec n8n n8n import:credentials --input=/tmp/qa-runner-credential.json
   docker compose exec -u root n8n rm /tmp/qa-runner-credential.json
   rm /tmp/qa-runner-credential.json
   ```

7. Publish **QA 11 Explore**. The install script does not publish it.
8. Add a row to `qa_projects`: `project` = `testshop`, `active` = `true`, `profile` = the content of [`projects/testshop.json`](../projects/testshop.json).
9. Start a run for the project `testshop`. The confirmed findings are in the `accepted` column of the stage 8 row in `qa_artifacts`.

The profile covers the whole application, described in the [requirements](../resources/testshop-requirements.md): login, products, cart, checkout and navigation. `target.host_url` is the address Antigravity uses, `target.base_url` the one the retest uses.

One exploration of the login area alone takes about 10 minutes and used about half of the weekly Antigravity limit of a personal account, so the whole application needs a much larger limit. Check `agy usage` before you start. To try another model, set `agy_model` in the profile to a name from `agy models`.

A session may take up to 25 minutes, so set `limits.stage_timeout_min` to at least 30 for each area. If one session fails, the whole stage is repeated or stops, and the results of the other areas are not kept. To explore less, remove areas from the profile.

To try an exploration without n8n: `node runner/explore.mjs projects/testshop.json`.

## Retest Jira tickets

The `jira_retest` pipeline replays only the tickets of one Jira project whose status is **Ready For Test**. It needs the `playwright-mcp` and application services from [Test TestShop](#test-testshop), but not Antigravity.

1. Open **QA 13 Retest**, select your **Jira Software Cloud API** credential in the node **Get Ready For Test tickets**, and publish the workflow.
2. Add a row to `qa_projects`: `project` = `testshop-retest`, `active` = `true`, `profile` = the content of [`projects/testshop-retest.json`](../projects/testshop-retest.json). `tracker.project_key` is the Jira project, `N8N` in this file.
3. Put a code block with the replay steps into the description of each ticket:

   ```json
   {
     "steps": [{ "action": "goto", "path": "http://localhost:8080/" }],
     "proof": { "type": "title_equals", "value": "Untitled" }
   }
   ```

   The format is the one exploration uses, see [`runner/result.schema.json`](../runner/result.schema.json). `proof` describes the **bug**: it holds while the bug is there.
4. Start a run for the project `testshop-retest`. The results are in `status/STATUS.md` and in `qa_artifacts`.

| Result | Meaning |
|---|---|
| `passed` | All steps ran in every attempt and the proof never held |
| `failed` | The proof held at least once, so the bug is still there |
| `blocked` | A step could not be performed, or the ticket has no usable code block |

The tickets are read every time the stage starts, also after a retry or a resume. When no ticket is Ready For Test, nothing is replayed and the run stops with rule `J8-01`. Nothing is written back to Jira.

## Start a run

Open `http://localhost:5678/form/qa-start` and fill in the form:

| Field | Meaning |
|---|---|
| **Project** | Project name from the `qa_projects` table |
| **Sprint** | Free text, stored with the run |
| **Scope** | Scope of the run. For the `demo` project, type a scenario name from the table above |
| **Resume run** | ID of a stopped run to resume. Leave it empty for a new run |

To follow a run, open `status/STATUS.md` if you [mounted the directory](#install), or the data tables in n8n. `qa_runs` shows the current state, and `qa_decisions` shows each decision with its reason.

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
