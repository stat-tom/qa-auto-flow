# Agent deployment

**Planned.** This page records the intended setup for the AI stages that do not exist yet. The exploration stage, which is built, does not need it: see [Setup](setup.md#test-testshop). The Compose file passed `docker compose config`, but the containers have not been started yet. Versions and options are as of December 2026.

## Containers

Two MCP servers join the existing n8n: Playwright for the browser and Jira for reading issues. An application that runs locally gets its own container. Three networks keep the browser away from the Jira server.

Save this as `compose.agents.yaml` next to your `compose.yaml`:

```yaml
services:
  n8n:
    networks: [default, net-browser, net-jira]
    volumes: ["./pw-output:/home/node/.n8n-files/pw:ro"]

  playwright-mcp:
    image: mcr.microsoft.com/playwright/mcp:v0.0.88
    command:
      - --isolated
      - --port=8931
      - --host=0.0.0.0
      - --allowed-hosts=playwright-mcp:8931
      - --output-dir=/out
    volumes: ["./pw-output:/out"]
    networks: [net-browser, net-sut]

  jira-mcp:
    image: ghcr.io/sooperset/mcp-atlassian:0.24.11
    command: ["--transport", "streamable-http", "--port", "9000"]
    env_file: ./jira-mcp.env   # JIRA_URL, JIRA_USERNAME, JIRA_API_TOKEN
    environment:
      READ_ONLY_MODE: "true"
      ALLOW_GLOBAL_CRED_FALLBACK: "true"
      JIRA_PROJECTS_FILTER: ${JIRA_PROJECTS}
      ENABLED_TOOLS: jira_search,jira_get_issue,jira_get_sprint_issues,jira_get_link_types
    networks: [net-jira]

  app-under-test:   # only for applications that run locally
    image: nginx:alpine
    volumes: ["${APP_DIR}:/usr/share/nginx/html:ro"]
    ports: ["127.0.0.1:8080:80"]
    networks: [net-sut]

networks:
  net-browser:
  net-jira:
  net-sut:
```

Start both files together:

```bash
docker compose -f compose.yaml -f compose.agents.yaml up -d
```

- The n8n service must have the same name in both files.
- Set `JIRA_PROJECTS` (for example `APP,SHOP`) and `APP_DIR` in `.env`.
- Keep `.env` and `jira-mcp.env` out of Git.
- **Never publish a port for `jira-mcp`.** `ALLOW_GLOBAL_CRED_FALLBACK` lets clients connect without an authorization header.
- The nginx service is enough for static pages. Run an application with a backend from its own Compose file, or point `base_url` at a test server.

## n8n settings

| Setting | Value |
|---|---|
| MCP Client Tool | Version 1.4 or later, which keeps one MCP session for the whole execution. Without it, the browser forgets the login between steps |
| AI Agent | Version 3 or later |
| Server addresses | `http://playwright-mcp:8931/mcp` and `http://jira-mcp:9000/mcp`, HTTP Streamable transport, selected tools only |
| Max Iterations | The default of 10 is too low for a browser session. Start with 40 for the explorer |
| Code node | n8n 3.x stops a code task after 60 seconds. Split large batches or raise `N8N_RUNNERS_TASK_TIMEOUT` |

## Credentials

| Token | Where it is used | Scope |
|---|---|---|
| Jira, read | `jira-mcp` container | Separate account that can browse the projects from the profiles |
| Jira, write | n8n credential, Jira writer only | Create, edit and link issues in the same projects |
| GitHub, contents | n8n credential | Repositories from the profiles, writing to `qa/<run_id>` branches |
| GitHub, Copilot | n8n credential, only when Copilot makes the fixes | User token |
| Language model | n8n credential | API key with a spending limit |
| Antigravity | Machine with the CLI | Gemini API key or Google account. No Jira access and no GitHub write token |

## Antigravity

n8n sends the task over SSH, runs the CLI without its interface and collects the result. The exploration stage, which is built, uses the small HTTP service in `runner/` instead of SSH, see [Setup](setup.md#test-testshop). The rest of this section is planned:

```bash
agy -p "$(cat ../task.md)" \
  --output-format json \
  --json-schema ../result.schema.json \
  --print-timeout 15m > ../result.json
```

Nobody can answer a permission question in this mode, so set permissions beforehand in `~/.gemini/antigravity-cli/settings.json`:

```json
{
  "modelProvider": "gemini",
  "permissions": {
    "allow": ["mcp(playwright/*)", "execute_url(127.0.0.1:8080)", "command(git diff)", "command(git show)", "command(git log)"],
    "deny": ["command(git push)", "command(git commit)"]
  }
}
```

`execute_url` names the address of the application. Without it, the CLI refuses to open the page and ends without a result.

Add the browser server in `~/.gemini/config/mcp_config.json`:

```json
{
  "mcpServers": {
    "playwright": {
      "command": "npx",
      "args": ["@playwright/mcp@0.0.88", "--isolated", "--headless"]
    }
  }
}
```

`"modelProvider": "gemini"` needs the `GEMINI_API_KEY` variable. Without that field, the CLI uses a Google account signed in earlier in an interactive session. Antigravity runs outside the Docker network, so it opens the application through `host_url` from the profile.

### Result

```json
{
  "bug": "APP-55",
  "build": "3f2c1e9",
  "code_check": {
    "verdict": "fixes",
    "locations": ["src/app.js:52"],
    "reason": "Visitors who are not signed in are redirected to the login page"
  },
  "retest": {
    "result": "passed",
    "steps": ["Submit an empty form", "Enter a wrong password", "Open a protected page without signing in"],
    "evidence": ["APP-55-1.png", "APP-55-2.png"]
  },
  "regression_hints": ["§1.2 Rooms", "§1.3 Booking"]
}
```

### Checks after each run

- Read the data from the `structured_output` field. The CLI wraps it in a JSON envelope.
- Treat a non-empty `denied_actions` as "not executed", never as "passed". The CLI skips a refused tool and still exits with code 0.
- Treat `passed` without evidence as "not executed".
- Compare `build` with the commit SHA of the pull request.
- Confirm that `git diff HEAD` is empty when the agent has finished.
- Always set `--print-timeout`. There is no limit by default.

## References

- [n8n data tables](https://docs.n8n.io/build/work-with-data/data-tables.md) and [breaking changes in version 3](https://docs.n8n.io/changelog/v30-breaking-changes.md)
- [playwright-mcp](https://github.com/microsoft/playwright-mcp) and [mcp-atlassian](https://github.com/sooperset/mcp-atlassian)
- Antigravity: [headless mode](https://antigravity.google/docs/cli/headless/), [permissions](https://antigravity.google/docs/permissions.md), [installation and API key](https://antigravity.google/docs/install.md)
- [Copilot cloud agent API](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/use-cloud-agent-via-the-api)
