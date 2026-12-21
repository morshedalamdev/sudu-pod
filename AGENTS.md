# Working on sudo-pod

Check [the phase plan](docs/plan/phases.md) and [architecture](docs/system/architecture.md) before making changes. Follow the developer's current request and the agreed division of work.

- The developer owns authentication, API calls and behavior, database and seed code, order rules, stores and functional UI integration. The agent provides scaffolding, presentation, justified tests and documentation in the assigned phases.
- For every agent task, add a numbered entry in `docs/agent/` and a row in the README's **AI Usage Log**. Preserve the exact project prompt, include the relevant output or links to it, explain how it was used or changed, and record checks and outstanding work. Keep credentials and local secrets out of tracked files.
- Use the root npm lockfile. Run the relevant workspace checks and distinguish empty test suites from verified behavior.
