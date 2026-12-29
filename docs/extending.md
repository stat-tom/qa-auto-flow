# Extending

Publish every workflow you change. Runs started from the form use the published version, while runs started in the editor use the draft.

## Add a project

1. Open the `qa_projects` table in n8n and add a row.
2. Set `project` to a name of your choice and `active` to `true`.
3. Put the profile in `profile`. Start from the [example](orchestrator.md#project-profile). To have Antigravity test a web application, start from [`projects/testshop.json`](../projects/testshop.json) instead.
4. Start a run from the form with that project name.

No workflow has to change. If a new project seems to need a change in a workflow, the missing value belongs in the profile.

## Change stages or rules

Everything is in the code node of **QA 02 Configuration**. A pipeline is a named list of stages. Different projects can use different pipelines.

```js
pipelines: {
  web: {
    stages: [
      {
        stage: 1,
        name: 'Findings',
        workflow_id: 'qa11Explore',
        executor: 'explore',
        rules: [
          { id: 'W1-01', check: 'unique_ids', on_fail: 'retry' },
          { id: 'W1-02', check: 'max_items_limit', params: { limit: 'max_new_bugs' }, on_fail: 'stop' },
        ],
      },
    ],
  },
},
```

| Field | Meaning |
|---|---|
| `stage` | Stage number. `goto` and `if_empty_go_to` refer to it |
| `name` | Shown in messages |
| `workflow_id` | ID of the workflow that does the work |
| `executor` | Key in `executors` in the profile. If its value is `human`, the stage has no deadline |
| `if_empty_go_to` | Optional. Where to go when no items are left |
| `rules` | List of rules with `id`, `check`, optional `params`, and `on_fail` |

Stages run in the order of the list. Raise `version` after every change. The version is saved with each decision, so you can tell which rules were in force.

## Add a check

Add a function to the `CHECKS` object in **QA 03 Rules**. It receives the items and the rule parameters. Return `null` when everything is fine. Otherwise return a description, plus the IDs of the items at fault when the problem concerns single items.

```js
title_max_length: (items, p) => {
  const bad = items.filter((i) => String(i.title || '').length > p.max);
  return bad.length ? { detail: 'Title too long: ' + ids(bad).join(', '), bad: ids(bad) } : null;
},
```

Then use it in QA 02:

```js
{ id: 'W1-03', check: 'title_max_length', params: { max: 80 }, on_fail: 'drop_item' }
```

- A check used with `drop_item` or `goto` must return `bad`. Without it, the orchestrator does not know which items to drop or send back.
- The `detail` text goes to the stage as feedback after a `retry`. Write it so that an agent can act on it.
- An unknown check name stops the run.

## Add a stage

1. Duplicate **QA 11 Explore**.
2. Replace the nodes between **Report start** and **Submit result** with your agent or any other nodes.
3. Return the result in the [expected shape](orchestrator.md#output).
4. In the workflow settings, select **QA 06 Errors** as the error workflow.
5. Publish the workflow and put its ID in QA 02.

Points to check:

- **Feedback.** When `revision` is above 0, `feedback` lists the broken rules. Pass it to the agent, otherwise it will repeat the same mistake.
- **Keep the start node.** **Report start** links the execution with the run. Without it, a crash is not reported, and the run waits until its deadline.
- **Work that ends outside n8n.** A stage can finish early and submit its result later from another workflow, as long as it sends the same `run_id` and `step`.
- **Structured output.** Make the agent return JSON that follows a schema. The rules check the content, not free text.

After the change, run **QA 90 Self-test** again. It uses the `demo` pipeline, so leave that pipeline in place.

## Add a notification

In **QA 01 Orchestrator**, replace the last node, **Connect notification here**, with Telegram, e-mail or another channel. It receives `title`, `text`, `run_id` and `status` whenever a run finishes or stops.
