# 003 · Backend documentation

**2026-12-21 · OpenAI Codex · Phase 6**

[Exact user prompt](003-prompt.txt) · [README usage entry](../../README.md#ai-usage-log) · [Delivery plan](../plan/phases.md)

## Output and integration

The documentation follows the backend at `92aa1a8` and the phase 5 tests in the working tree. The pre-task provided the documentation criteria. The source and observed responses determined the technical details. Phase 6 changed documentation only.

| Output | How it was used |
| --- | --- |
| [README](../../README.md) and [plan](../plan/phases.md) | Added the quick start and guide index, updated progress and retained the stakeholder paragraph, rationale, scalability discussion and earlier AI usage entries. |
| [Setup](../system/setup.md) | Documented Node and npm requirements, workspace-relative paths, first-run credentials, repeat setup, environment precedence and separate source and compiled run modes. Worked around the existing local port mismatch with explicit launch arguments. |
| [Architecture](../system/architecture.md) | Replaced phase 1 proposals with the actual layers, two diagrams, session checks, priority scoring, design trade-offs and a path to a separate order service. Identified planned client behavior separately. |
| [Database](../system/database.md) | Described all five tables, their columns, constraints, audit transactions, creation keys and indexes. Added a read-only activity query. |
| [API](../system/api.md) | Added a runnable six-endpoint walkthrough, request fields, example responses, headers, filtering, sorting, retries and error handling. Only placeholders appear in sample credential values. |
| [Testing](../system/testing.md) | Mapped the 33 HTTP scenarios and three service tests to the behaviors they protect. Included commands, scope and limitations. |

## Checks performed

- Created a disposable checkout copy without the developer's database or environment file. Installed the locked packages from the npm cache using Node 24.22.3 and npm 11.6.2. Ran setup twice and confirmed that the second seed preserved the manager.
- Started the development server on loopback port 3100. The anonymous request returned 401 with a Bearer challenge. Executed the shell blocks from the API guide in Zsh. The creation receipt, filtered list and status response matched the documented JSON. Refresh succeeded, logout returned 204 and the revoked access token returned 401.
- Ran the SQLite inspection command and observed the creation and update events. Built the server, started the compiled entry point and checked that the same order persisted. Verified login and refresh response shapes, cookie rotation, validation and transition error examples, and database integrity.
- Server type checking and build passed. All 36 Jest tests passed across six suites with no open handles reported. The coverage run measured 87.98% lines and 78.44% branches across server source. Both the order-query and competing-refresh commands passed independently.
- Resolved the optional Vite configuration with the documented overrides and checked its target and origin against the server configuration. Port 5173 already had a listener, so the optional browser run was not started. No existing processes were stopped.
- Rendered and inspected both Mermaid diagrams. Checked the new guides, README and phase plan for broken links and parsed the JSON examples. No runtime configuration or application code changed.

## Supporting Codex work

> Phase 6. Write only docs/system/database.md as a concise, implementation-accurate SQLite reference covering schema, constraints, persistence, seed, audit and idempotency semantics, transaction boundaries and indexes. Include links to source and a practical read-only inspection example. Do not touch real data or .env. I handle all other docs, verification and agent logging.

The generated database guide was checked against the SQL and repositories. The final table reference adds exact column names and clarifies timestamps and resource IDs.

> Phase 6. Write only docs/system/testing.md as a concise practical strategy and guide to the actual phase 5 backend tests, including runnable commands, rationale, scope and limits. No real credentials, app changes, test runs or edits elsewhere. I handle the other docs, verification and agent log.

The generated testing guide was integrated with the other guides. The verification run checked the documented commands and the final text explains why service tests complement HTTP scenarios.

> Phase 6 final review. Read README.md and docs/system/*.md against server/src, scripts and the pre-task. Return concrete inaccuracies or reproduction gaps only. Read-only, no .env, databases or network. The agent record is still in progress.

The review led to three clarifications. Proxied clients can share an IP quota, order retries compare validated and normalized fields, and logout needs no body.
