# AJNA Snapshot Pipeline

AJNA Snapshot Pipeline produces static JSON datasets for applications that
explore the Ajna protocol. Its first module indexes AJNA token burns on Ethereum
and publishes a transaction history and supply summary. The repository runs
scheduled jobs; it does not provide a runtime API.

The burn monitor reads transfer events and `totalSupply()` from Blockscout,
checks that the indexed burns agree with the supply reduction, and writes the
results as JSON. Consumers can fetch the published files at
`/data/summary.json` and `/data/burns.json`.

## Contributing

Issues, corrections, tests, and pull requests are welcome. For a substantial
change or a new dataset, open an issue first to discuss the approach. For a pull
request:

1. Fork the repository and create a branch for the change.
2. Keep the change focused and explain its purpose and any effect on published
   data or consumers.
3. Add or update tests for behavior that changes. Use local fixtures for
   provider and transformation tests; CI does not need an API key.
4. Run `npm run verify` and make sure the checks pass before requesting review.
5. Open a pull request and include the checks you ran. Call out any changes to
   snapshot schemas, deployment configuration, or required secrets.

Do not commit API keys, `.env` files, or other credentials. Snapshot JSON files
are generated output; update them deliberately when a change requires it and
explain why in the pull request.

## Local setup

Use Node.js 20.12.0 or later; `.nvmrc` records the version used by CI. Install
dependencies from the repository root:

```bash
npm ci
npm run verify
```

`npm run verify` runs lint, formatting checks, tests, and TypeScript checks. To
run an individual check or format files:

```bash
npm run lint
npm run format:check
npm run typecheck
npm test
npm run format
```

To verify only the burn monitor workspace, run:

```bash
npm run verify --workspace @ajnanaut/burn-monitor
```

### Refresh the burn snapshot locally

A live refresh requires a Blockscout API key. Copy `.env.example` to `.env` in
the repository root and set `BLOCKSCOUT_API_KEY`, or provide the variable in
your environment. The `.env` file is ignored by Git.

```bash
npm run sync:burns
```

The command queries Ethereum and overwrites the module's two files under
`apps/burnMonitor/data/` after the burn total passes reconciliation. A failed
query or reconciliation leaves the existing snapshots untouched. A refresh can
change generated timestamps and data, so inspect the diff before committing it.

## Repository layout

```text
apps/burnMonitor/
├── data/                 # Generated snapshot files
├── scripts/              # Sync orchestration and file writes
├── src/
│   ├── config/           # Protocol constants and coverage boundaries
│   ├── lib/              # Pure snapshot calculations
│   ├── providers/        # Source-specific requests and parsing
│   └── types/            # Source records and public snapshot shapes
├── tests/                # Behavior tests and fixtures
├── module.json           # Source, schedule, and output metadata
└── package.json          # Module commands
.github/workflows/        # CI and scheduled refresh
```

The root npm workspace contains shared tooling. Each snapshot module owns its
source, transformation, tests, output files, and metadata. See the
[snapshot module contract](./docs/snapshot-module-contract.md) and
[new module guide](./docs/new-snapshot-module.md) when proposing another app.

Use functional-light patterns: keep calculations pure, prefer read-only data,
and put network and filesystem effects at provider and script boundaries.
Never mutate caller-owned records. Local mutation is acceptable when contained
and useful; document any necessary functional ESLint exception. Preserve
existing public JSON fields unless a schema change is intentional and described
in the pull request.

## Burn snapshot data

The burn series begins at Ethereum block `18,078,582`; earlier transfers to the
zero address are allocation movements outside the 1 billion AJNA launch-supply
baseline. The pipeline ignores zero-value transfers, orders events by block and
log index, and groups multiple burn events from the same transaction. Each
burn record includes a `blockscoutUrl` for the transaction. Version 2 of the
burn transaction schema replaces the previous `etherscanUrl` field.

Blockscout log responses are fetched by block range. A range that reaches the
response limit is split and fetched again; a single block at that limit causes
the refresh to fail rather than publish an incomplete history. Before writing,
the pipeline checks that the indexed burn total matches the difference between
the launch supply and `totalSupply()` at the indexed block.

Start with the [protocol configuration](./apps/burnMonitor/src/config/ajna.ts),
[Blockscout provider](./apps/burnMonitor/src/providers/blockscout/fetchAjnaBurnData.ts),
[snapshot transformation](./apps/burnMonitor/src/lib/createBurnSnapshot.ts),
and [sync script](./apps/burnMonitor/scripts/sync-burns.ts) when changing this
flow.

## CI and deployment

The [CI workflow](./.github/workflows/ci.yml) runs for pull requests, pushes to
`main`, and manual dispatches. It installs the locked dependencies and checks
formatting, lint, types, tests, and static deployment files. A live snapshot
refresh is not part of CI.

The [refresh workflow](./.github/workflows/refresh.yml) runs daily at 00:00 UTC
and can also be started manually. It requires the repository Actions secret
`BLOCKSCOUT_API_KEY`; when the generated files change, it commits them to the
workflow's checked-out branch. Failed refreshes do not commit a new snapshot.

Publication uses a dedicated GitHub App installed on this repository. Its app
ID is stored in the Actions variable `SNAPSHOT_APP_ID` and its private key in
the Actions secret `SNAPSHOT_APP_PRIVATE_KEY`. The app has Contents read and
write permission and is an always-bypass actor for the `main` ruleset. This is
a one-time repository administrator configuration; contributors do not need
their own app. The workflow uses a short-lived installation token and stages
only `apps/burnMonitor/data`. The bypass applies to the app's repository access,
so protect its credentials and review any changes to the workflow. Rotate the
private key if it is exposed.

[Vercel configuration](./vercel.json) publishes the repository's static files
for `main` and maps the public `/data/` URLs to the burn monitor's data
directory. It does not run a build command. After configuring a Vercel project
for a repository, verify that both public JSON URLs resolve on the deployed
site. Contributors can run tests without access to the deployment or its
secrets.

## License

This repository is licensed under the [MIT License](./LICENSE).
