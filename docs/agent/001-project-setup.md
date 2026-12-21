# 001 · Project setup

**2026-12-21 · OpenAI Codex · Phase 1**

[Exact user prompt](001-prompt.txt) · [README usage entry](../../README.md#ai-usage-log) · [Phase plan](../plan/phases.md)

The prompt file preserves the request text, including the supplied formatting. The attached five-page pre-task was read as project requirements. The attribution, third-party demo and sample credentials at the end of the attachment were excluded from the project.

## Relevant output and integration

| Work | Output and how it was incorporated |
| --- | --- |
| Local project and Git | Initialized the existing directory on its configured default branch, `main`. Named the npm project `sudo-pod` and preserved the original directory name. Added [ignore rules](../../.gitignore) for dependencies, builds, local settings, keys, SQLite data and journals. No remote, publication or submission. |
| Inputs | Reviewed the supplied screenshots, logo, banner and font. Moved the four original assets into [client/src/assets](../../client/src/assets) and kept the screenshots and recording under [docs/ref-ui](../ref-ui). The recording was preserved for the UI phase. |
| Tooling | Created [npm workspaces](../../package.json), the [lockfile](../../package-lock.json), [shared strict TypeScript settings](../../tsconfig.base.json), separate builds and [Jest](../../server/jest.config.js) and [Vitest](../../client/vite.config.ts) configurations. Node 24 runs the server source directly. The shared test tooling uses Babel for TypeScript in Jest and jsdom for Vue component tests. |
| Client | Registered Pinia in [main.ts](../../client/src/main.ts) and built a static [development screen](../../client/src/App.vue). [The light theme](../../client/src/theme.css) uses the supplied Figtree file for extended Latin. Its character map lacked most English letters, so Fontsource supplies the local basic Latin face. Replaced the example Next.js asset path with Vite-resolved URLs and included the [font license](../../client/public/figtree-license.txt) in the client build. |
| Server | Split [app composition](../../server/src/app.ts) from [startup](../../server/src/main.ts). Mounted empty auth and order routers. Added [order types and interfaces](../../server/src/modules/orders) for HTTP, business and persistence boundaries and a type-only [database placeholder](../../server/src/database.ts). |
| Architecture | Wrote the [module and renewal diagrams](../system/architecture.md), endpoint proposals, scale plan and decision rationale. Interpreted protected refresh as refresh-token authentication and “release record” as transactional write history. These are proposals for developer review. |
| Handoff | Added the [14 phases](../plan/phases.md), targeted test rationale, local setup, stakeholder paragraph and [working agreement](../../AGENTS.md). Each later agent task gets a separate numbered entry. |

## Review prompts and relevant output

Two read-only Codex reviews were part of this setup.

> Read the user's request and the extracted pre-task text already in context. Independently check phase 1 scope, potential inconsistencies, and minimum documentation/verification needs. Return up to 7 short actionable recommendations. Read-only, no tools, files, user messages or other agents.

The review recommended keeping Git local, preserving the workspace name and supplied files, limiting the scaffold to runnable entry points and contracts, and distinguishing setup checks from the required test cases. Those recommendations shaped the project and the README.

> Please review the new project files read-only, including README.md, docs/plan, docs/system, package manifests and src, against phase 1. The setup record in docs/agent is still being written. Identify only concrete defects or missing requirements that should be fixed before handoff. No edits, network, user messages or further delegation.

The review found no phase 1 defects in the files checked. It excluded this in-progress record. No changes were suggested.

## Verification

| Check | Result |
| --- | --- |
| Clean install | `npm ci` succeeded with Node 24.24.0 and npm 11.6.2 on macOS arm64. Loaded the Argon2 and SQLite native bindings without creating a database. npm warned that the transitive `prebuild-install` package is deprecated. |
| Dependency review | The initial audit identified moderate advisories through `glob` and `minimatch` in test tools. Tested patched overrides in a temporary workspace, then centralized test dependencies at the root so npm resolves the overrides consistently. The final `npm ls --all` succeeded and `npm audit` reported zero vulnerabilities. Revisit overrides when upgrading test tools. |
| Types and builds | `npm run typecheck` and `npm run build` succeeded in both workspaces. The compiled server started with `PORT=3101 npm start -w server`. |
| Development startup | Two unrelated listeners occupied 5173 and 3000. Selected 5180 and 3100. Confirmed that `npm run dev` started both processes and that all six planned methods and paths returned matching 404 responses directly and through Vite. |
| Browser | Headless Chrome checked the heading, logo, both font subsets and horizontal overflow at 1280 × 800 and 360 × 760. Both views rendered without browser errors. |
| Test runners | In a temporary copy, a Vue Test Utils mount check passed in Vitest and an Express import check passed in Jest, including a coverage run. They were discarded as tooling checks. The committed project has zero application tests and explicitly permits empty suites until phases 5 and 12. |
| Documentation and Git | Rendered both Mermaid diagrams locally, adjusted overlapping flowchart labels and checked the revised layout. Checked repository links, the saved prompt and ignore rules. Prepared a local baseline commit with the original assets and references. |

The next developer phase covers authentication and persistence setup. No login, token processing, API operations, database, seed, scoring, Pinia store actions or dashboard workflows were implemented.
