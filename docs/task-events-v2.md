# Relay task and update schema (v2 draft)

Relay development is maintained by ChatGPT. Existing Claude projects only publish their own work reports.

## Task vs update

A **task** is a durable work item. An **update** is an event attached to that task. Multiple updates must not create duplicate tasks.

Proposed per-project layout:

```text
data/projects/<project-id>/
  tasks/<task-id>.json
  inbox.json             # v1 compatibility during migration
  archive.json           # v1 compatibility during migration
```

Each task file contains a stable `id`, `project`, `workstream`, `title`, `work`, `owner`, `archived`, `latest_commit_sha`, `last_reviewed_commit_sha`, `review_outcome`, `outstanding_findings`, and an `updates` array.

An update has `id`, `at`, `author`, `type`, `summary`, `commit_sha`, `review`, and `links`.

Allowed update types: `review_request`, `review_result`, `decision_request`, `decision_result`, `progress`, `information`, `blocked`, `completed`, `deferred`.

### Review invariants

- `latest_commit_sha !== last_reviewed_commit_sha` means the latest PR head has not been reviewed.
- Record review outcomes against the **exact** commit SHA reviewed.
- A new commit never inherits approval from an older commit.
- Duplicate review requests for the same task and commit are ignored unless explicitly requested.
- A review result must not authorize a merge or owner-level action.
- `review: Acknowledged` describes processing of an update, not completion of the task.
- Approval must be an explicit, auditable owner decision.
- Archived and historical updates remain accessible.

### Migration

Existing `inbox.json` records remain readable while v2 is implemented. Never delete or rewrite the original seven Trading records without verification. The website must not silently drop records when a project is partially migrated.

### Safety

Relay is publicly readable. Never store secrets, credentials, private personal information, or sensitive logs. No automatic merges, deployments, or trading activation.
