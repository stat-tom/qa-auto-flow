# GitHub Copilot Instructions – QA Auto Flow

## 1. Project Overview

This repository contains an agentic QA orchestration system
built using n8n.

The objective is to automate the manual testing process,
from requirements analysis to the final Go/No-Go decision.

Core technologies:
- n8n
- JavaScript
- Playwright
- Docker and Docker Compose
- AI agents (Antigravity)
- n8n Data Tables
- JSON-based project configuration
- Bash

The system must remain modular, deterministic,
reusable and independent of the application under test.

## 2. General Development Rules

- Always inspect the existing repository before proposing changes.
- Read the relevant documentation in the docs/ directory.
- Follow existing naming conventions and architectural patterns.
- Prefer minimal, targeted code changes.
- Do not refactor unrelated components.
- Do not invent files, workflows, functions or configurations.
- Do not introduce new dependencies without approval.
- Do not remove existing functionality.
- Maintain backward compatibility.
- Ask for clarification when requirements are ambiguous.
- Do not implement planned features unless explicitly requested.

## 3. Repository Structure

Respect the existing directory structure:

- workflows/ – n8n workflow definitions
- projects/ – project profiles
- runner/ – Antigravity runner service
- status/ – generated execution status
- docs/ – architecture and technical documentation
- TestShop_buggy/ – application under test
- .vscode/ – development environment configuration
- install.sh – installation and deployment script

Do not move or rename existing files without approval.

## 4. Architecture Principles

### Orchestrator

- The orchestrator is the single source of truth
  for execution state.
- Only the orchestrator can launch pipeline stages.
- Stages must never directly invoke other stages.
- Persist execution state before launching the next stage.
- Preserve the ability to resume interrupted executions.
- Maintain idempotency when processing duplicate events.
- Ignore outdated results and duplicate submissions.

### Rules Engine

- Business decisions must be deterministic.
- Use JavaScript rules instead of AI for decision-making.
- AI agents perform tasks but must not control pipeline transitions.
- Preserve the existing decision types:

  - pass
  - drop_item
  - retry
  - goto
  - stop

- Preserve decision priority:
  stop > goto > retry > drop_item > pass

- Every decision must include its reason.
- Preserve traceability between decisions and failed rules.

### Configuration

- Keep application-specific settings in project profiles.
- Do not hardcode application URLs or project-specific values
  inside reusable workflows.
- Manage pipeline definitions and rules through QA 02 Configuration.
- Increment the configuration version when rules or
  pipeline definitions change.
- Preserve existing profile validation.

## 5. n8n Workflow Development

- Follow existing workflow naming conventions.
- Preserve workflow IDs and inter-workflow references.
- Never regenerate existing workflow IDs.
- Preserve node IDs and connections unless changes require it.
- Keep exported workflow JSON valid.
- Avoid unnecessary nodes and duplicated logic.
- Use descriptive node names.
- Preserve asynchronous stage execution.
- Maintain existing error-handling mechanisms.
- Do not modify credentials or credential references
  without explicit approval.
- Never embed secrets or access tokens in workflow files.

## 6. Stage Contract

Every stage must follow the existing input and output contract.

Preserve the following identifiers:
- run_id
- stage
- step
- revision

Every result must:
- Be a valid JSON object.
- Contain an items array.
- Provide a unique id for each item.
- Include required metadata.
- Satisfy the rules configured for the stage.
- Be submitted through QA 04 Submit Result.

Do not bypass:
- Result validation
- Checksum verification
- Rules engine
- Execution state management
- Decision logging

## 7. AI Agent Rules

- AI agents must operate within the defined project scope.
- AI-generated findings must be verifiable.
- Do not fabricate test results or evidence.
- Distinguish confirmed defects from unverified findings.
- Preserve traceability to requirements.
- Include reproducible steps for reported defects.
- Respect configured execution limits.
- Do not allow agents to make final pipeline decisions.
- Fix and verification stages must use different executors.
- Never execute testing against production environments.

## 8. Playwright Testing

- Use Playwright for deterministic defect reproduction.
- Do not use an AI model for deterministic retesting.
- Follow existing test implementation patterns.
- Prefer stable and maintainable locators.
- Avoid unnecessary XPath selectors.
- Avoid fixed timeouts and unnecessary waits.
- Use explicit assertions.
- Keep test scenarios independent.
- Capture evidence when required.
- Respect the configured min_reproductions value.
- Do not report a defect as confirmed without
  sufficient reproduction evidence.

## 9. Reliability and Error Handling

- Preserve the watchdog mechanism.
- Preserve the centralized error handler.
- Respect all configured execution limits.
- Never introduce unlimited retry loops.
- Preserve timeout handling.
- Preserve SHA-256 artifact checksum validation.
- Maintain duplicate-event protection.
- Record reasons for stopped executions.
- Preserve open and dropped findings.
- Do not silently ignore unexpected errors.

## 10. Data Management

Preserve the existing n8n data tables:

- qa_projects
- qa_runs
- qa_artifacts
- qa_decisions

Rules:
- Do not change table schemas without approval.
- Preserve existing column names.
- Preserve JSON serialization formats.
- Maintain execution history.
- Do not delete historical execution records.
- Do not overwrite generated artifacts unnecessarily.

## 11. Environment Restrictions

- Allow testing only against test or staging environments.
- Never execute automated tests against production.
- Respect the project profile environment setting.
- Keep secrets outside the repository.
- Do not expose credentials in logs or documentation.
- Do not modify Docker infrastructure without approval.
- Do not restart n8n or Docker containers without approval.

## 12. Documentation

When changing functionality:

- Update the relevant documentation.
- Keep README.md consistent with the implementation.
- Update architecture documentation when necessary.
- Document changes to stage contracts.
- Document new rules and configuration parameters.
- Clearly distinguish implemented and planned features.
- Do not document unimplemented functionality as completed.
- Use English for repository documentation.

## 13. Testing and Validation

- Preserve the existing QA 90 Self-test workflow.
- Consider all existing self-test scenarios.
- Add regression coverage when introducing new behavior.
- Validate JSON syntax after workflow modifications.
- Check workflow references and stage contracts.
- Consider duplicate events, timeouts and invalid results.
- Consider interrupted and resumed executions.
- Do not claim that tests passed unless actually executed.

## 14. Execution Restrictions

- Do not execute terminal commands without approval.
- Do not run tests or builds without approval.
- Do not install packages without approval.
- Do not execute install.sh without approval.
- Do not import or publish n8n workflows without approval.
- Do not modify the running n8n instance without approval.
- Do not commit or push changes without approval.
- Do not perform destructive operations.

## 15. Change Implementation Process

Before implementing changes:

1. Inspect relevant files.
2. Review existing architecture and documentation.
3. Identify affected workflows and components.
4. Explain the proposed changes.
5. Identify potential regressions.
6. Implement only the requested functionality.
7. Review consistency with existing contracts.
8. Summarize modifications.

## 16. Response Format

- Respond to the developer in Polish.
- Use English for code, comments and documentation.
- Keep explanations technical and concise.
- List modified files.
- Explain the purpose of each modification.
- Mention potential risks and limitations.
- Clearly state which validations were not executed.
- Do not claim successful execution without evidence.
