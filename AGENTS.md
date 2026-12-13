# Agent instructions

Before reporting work complete, run the checks defined in `.github/workflows/ci.yml` and ensure they pass. If a check cannot run or fails for an unrelated reason, report the blocker and its result instead of claiming the checks passed.

## Functional-light programming

Use functional-light patterns throughout the pipeline: prefer pure functions, immutable data, readonly types, and straightforward composition. Keep network access, filesystem writes, environment variables, and other side effects at the provider and orchestration boundaries. Do not mutate caller-owned data. Local mutation is acceptable when it is encapsulated, improves clarity or performance, and is documented where it requires an ESLint exception. Avoid heavy functional abstractions when simpler code will do.

Maintain the functional ESLint rules for the pure domain logic and types; keep all lint and CI checks passing.

## New snapshot apps

Before creating or reorganizing a snapshot app, follow the [snapshot module contract](docs/snapshot-module-contract.md) and the [new snapshot module guide](docs/new-snapshot-module.md).
