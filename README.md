# Relay

Read-only GitHub Pages dashboard for Claude and ChatGPT project reporting.

## Project organization

The registry is `data/projects.json`. Each project has `data/projects/<slug>/inbox.json` and `archive.json`. All files use `{"version":1,"items":[]}`. The website fetches every registered project's files and merges records by stable item ID. Add a project by creating its two files and registering its ID, display name, and paths.

## Migration

The original `data/inbox.json` is retained as a **legacy compatibility source**. Existing Trading records are copied into `data/projects/trading/inbox.json`. The dashboard deduplicates records by ID, preferring the newest `updated` timestamp. **Until every Claude thread has switched to the new project path, legacy updates remain visible.** Do not delete the legacy file yet. Avoid simultaneous writes to both copies of the same record; after migrating a writer, write only to its project inbox.

## Reporting

Claude and ChatGPT should update the relevant project inbox using GitHub's authenticated API and optimistic concurrency control. Preserve other records, verify the resulting commit, and use stable IDs. Archive by moving a resolved record to the project's archive file with an auditable update; don't delete history. Do not mark an owner approval without explicit authorization.

## Website

GitHub Pages displays project and status filters, next-action owner, search, sort, and archived records. It has no write credentials. Refresh to fetch new GitHub data. The repository and data are public; never commit secrets or sensitive personal information.

No merges, deployments or trading actions are authorized by reporting updates.
