# Relay v2 — Task and event reporting

Status: **candidate release**. Keep v1 writers active until the owner approves merging and Claude Projects receive the new instructions.

## Data model

`data/projects.json` registers each project's optional `tasks` file. `data/projects/<id>/tasks.json` has `{"version":2,"project":"<id>","tasks":[...]}`.

Each task has a stable `id`, `project`, `title`, `description`, `task_type`, `work`, `owner`, `review`, `archived`, `updated`, `link`, `latest_commit_sha`, `last_reviewed_commit_sha`, `review_outcome`, `outstanding_findings`, `approval_state`, and `updates`.

Each update contains `id`, `at`, `author`, `type`, `summary`, `commit_sha`, `review`, and `links`. Event IDs must be unique within a task. Events should be append-only.

Allowed types: `review_request`, `review_result`, `decision_request`, `decision_result`, `progress`, `information`, `blocked`, `completed`, `deferred`.

## Review tracking

Only record a **full 40-character SHA** when verified against GitHub. A short SHA or missing SHA is not an authoritative review identity. A new PR head different from `last_reviewed_commit_sha` requires re-review. Do not set `last_reviewed_commit_sha` until ChatGPT actually reviews that head. Do not treat `review_outcome` as owner approval.

For v2 tasks, `task_type` represents the current routing category; individual historical events retain their own `type`. Routine progress does not automatically request review. A decision request is routed to the owner but ChatGPT evaluates the recommendation first.

## Migration and compatibility

Trading's v1 records were copied to v2 tasks with a single labeled legacy event per task. **Historical timelines have not been reconstructed** and all `last_reviewed_commit_sha` fields remain null until independently verified.

The dashboard reads v2 tasks plus legacy v1 inbox/archive files and deduplicates by stable task ID, favoring the newest `updated` value. This means v1 Claude writers continue working during transition, but their latest v1 record can temporarily take precedence over the migrated v2 snapshot.

After approval, migrate writers one project at a time. A writer must never write both v1 and v2 for the same task. Before switching, reconcile the newest v1 state into v2, preserving all newer evidence. Keep v1 files as compatibility backups until verified.

## Write safety

Fetch current file and SHA; validate schema; update only the relevant task; append events with stable unique IDs; commit with the current blob SHA; refetch/reconcile on conflict. Never force push, fabricate evidence, or mark a protected action approved without explicit owner authorization.

## Limitations

The site is read-only. It does not automatically discover new PRs or trigger ChatGPT; Claude publishes the review request and ChatGPT must be invoked. The current v2 file is per project, not per task, so concurrent writers to the same project must use optimistic concurrency.
