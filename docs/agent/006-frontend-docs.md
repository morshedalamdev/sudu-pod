# 006 · Frontend documentation

**2026-12-22 · OpenAI Codex · Phase 13**

[Exact prompt](006-prompt.txt) · [Initial requirements](001-prompt.txt) · [README usage entry](../../README.md#ai-usage-log) · [Delivery plan](../plan/phases.md)

## Output and integration

The [frontend guide](../system/frontend.md) describes the integrated application and tests at `7d8d072`. The pre-task informed the setup, technical rationale, scalability, accessibility, testing and AI attribution sections. The earlier phase 7 record describes a historical preview. The current client uses the authenticated API.

| Output | How it was used |
| --- | --- |
| [Setup](../system/frontend.md#setup) and [README](../../README.md) | Added a single-command launch after installation and seeding. Kept the two-terminal README path and explained the proxy, required origin, local credentials and static build. |
| [Architecture](../system/frontend.md#architecture) and [components](../system/frontend.md#components) | Mapped views, events, shared state, browser storage and the API in a Mermaid diagram. Linked the source files and traced a status change through a filtered list. |
| [Pinia stores](../system/frontend.md#pinia-stores) and [API integration](../system/frontend.md#api-integration) | Documented ownership of session and query state, all six requests, token renewal, error handling, creation keys and saved draft recovery. |
| [Accessibility](../system/frontend.md#accessibility) and [testing](../system/frontend.md#testing-strategy) | Added keyboard and responsive checks, the rationale for each suite, the boundary between jsdom and browser testing and a repeatable walkthrough. |
| [Delivery plan](../plan/phases.md), [backend architecture](../system/architecture.md) and [testing guide](../system/testing.md) | Linked the new guide from the existing documents. Preserved the developer’s phase 14 assignment and table formatting. |

## Verification

- Used a disposable copy of the tracked workspaces and root lockfile, excluding local settings and databases. Ran Node 24.24.0 and npm 11.6.2. The first sandboxed install could not access npm’s native SQLite cache. The offline installation succeeded with cache access. npm reported the transitive `prebuild-install` deprecation.
- Initialized a fresh database and seeded the temporary manager. The client type check, production build and all 12 Vitest cases passed. Started Vite on 5173 and Express on 3100 together using the documented environment variables.
- In headless Chrome, confirmed anonymous restoration returned 401, signed in by keyboard, observed the empty list and checked refresh-cookie rotation on reload through the real proxy. Verified the skip link, modal autofocus, Shift+Tab, Escape and return to New order. Checked horizontal page width at 1366, 768 and 320 CSS pixels.
- Created a fractional-quantity order with the minimum allowed plant date. Exercised priority and compact status sorting, due date and status filters, **Start** and **Complete**. Saw the row leave the Pending results, then reappear under All with its updated status.
- Simulated a lost creation receipt after Express returned 201. The initial focus assertion ran before the native dialog close event. Repeated the check waiting for focus on **Retry saved order**. Reloading restored the draft and blocked another creation. The retry used the original key and produced no duplicate row. Focus returned to **New order**. Sign-out and a signed-out reload returned to the login screen.
- Rendered and inspected the Mermaid diagram locally. Checked the changed Markdown links and heading anchors. No application code, tests, project dependencies or runtime configuration changed.

## Limits and handoff

The [initial list failure](../system/frontend.md#creating-an-order) still leaves the client without a plant time zone until the first successful list response. Server validation remains active. The Chrome walkthrough did not assess screen-reader announcements, every browser engine, cross-tab concurrency or a full token lifetime. The developer owns the final project review.

## Supporting Codex reviews

> Phase 13 read-only review. Check the current implementation for easy-to-miss frontend accessibility and testing details to document, including limitations. No edits, test runs, or external materials. Return only the highest-value facts.

The review identified modal and draft focus behavior, compact table semantics, busy indicators, the date limitation and the limits of jsdom. These details informed the accessibility and testing sections.

> Review docs/system/frontend.md against the current source for factual or reproducibility errors. Phase 13 record and README links are still pending. Read only, return only concrete findings.

The second review clarified how the compact direction button works and why a walkthrough should start with an empty development queue and track the same order ID.
