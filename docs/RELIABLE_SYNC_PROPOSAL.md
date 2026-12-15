# Relay reliable synchronization — investigation and phased design

**Status:** Proposal, not deployed. **Owner approval required** before changing the live write protocol or enabling GitHub Actions.

## 1. Evidence and root-cause limits

- The current Relay implementation stores each project's tasks in a shared `inbox.json`, with ChatGPT's independent recommendations in `data/chatgpt-recommendations.json`. Multiple agents can write the same repository and sometimes the same files.
- The ChatGPT connector exposes `create_blob`, `create_tree`, `create_commit`, `update_ref(expected_sha)`, `create_file`, and `fetch_file`. A compare-and-swap branch update fails when the branch head differs from `expected_sha`; a safe retry requires re-fetching the current head and rebuilding against it.
- A connector-level `create_file` test **succeeded** on the isolated design branch, and a subsequent `fetch_file` verified the content. This establishes only that the current connector can create a uniquely named file in an existing branch; it does not prove all background automations have the same permissions.
- Prior reported branch-update rejections were not accompanied here by a complete response body or request trace. **Concurrency is a plausible cause, not a proven universal root cause.** Other possibilities include permissions, connector failures, protection rules, stale references, and transient API errors.
- GitHub Pages now reads published JSON directly. This avoids unauthenticated GitHub REST API rate limits for the viewer, but does not solve write contention.

## 2. Recommended protocol

**Phase A — append-only submission (no destructive overwrites):**

Each agent writes a unique event file at `data/queue/<project>/<event-id>.json` using the authenticated GitHub `create_file` action. IDs must be globally unique and deterministic for retry of the same event. Include:

```json
{
  "schema_version": 1,
  "event_id": "agent-project-task-event-id",
  "project_id": "trading",
  "record_id": "trading-pr-103",
  "source": "ChatGPT",
  "event_type": "review_result",
  "created_at": "2026-12-15T00:00:00Z",
  "commit_sha": "40-character-verified-PR-head-SHA",
  "evidence_url": "https://github.com/owner/repo/pull/103",
  "payload": {}
}
```

Do not include secrets or sensitive logs. `create_file` returns a commit SHA; read the event file back to confirm persistence. On an existing path, compare the content and treat an exact match as idempotent success, never overwrite an unrelated event.

**Phase B — coordinated materialization:**

A single GitHub Actions workflow (or another explicitly approved single writer) consumes queued events in deterministic order, validates their schema and source evidence, and applies updates to project records and `data/chatgpt-recommendations.json`. Configure workflow `concurrency` to prevent overlapping writers. Use read/write repository permissions only in this narrowly scoped workflow, and no trading credentials.

On non-fast-forward push, fetch the new `main`, recompute from unapplied events, and retry with bounded backoff. Never force push. Track applied `event_id` values in a durable ledger to make replay safe. Do not delete queue events until materialization and verification succeed; retention can be addressed later.

GitHub Actions trigger strategy needs validation: `push` to queue paths may trigger frequently, while workflow-created pushes generally do not trigger other workflows with the default `GITHUB_TOKEN`. A scheduled catch-up run plus manual dispatch can recover missed events. Determine actual GitHub Actions usage before enabling.

**Phase C — reconciliation:**

Periodically compare Relay's latest/reviewed SHAs and merge state with GitHub. A new unreviewed head returns to Needs ChatGPT Review; a cleared reviewed head awaiting owner merge decision becomes Needs Me; a verified merge is completed, while unresolved post-merge follow-ups remain separate. Never infer a successful review from a merge.

A review result must contain exact SHA, outcome, findings, and review URL. Decision recommendation events must be independently authored by ChatGPT, keyed by stable record ID; Claude's recommendation must never be substituted. Owner approval must be represented by an explicit owner decision, not an agent inference.

**Phase D — visibility and audit:**

Show last successful materialization, pending and failed event counts, oldest pending event age, and per-project sync health. The viewer should never show zero items as though healthy if the registry or data fetch failed. Provide a diagnostic view with event IDs and error details, but no secrets.

## 3. Failure handling and tests

Test two agents submitting concurrently, duplicate event IDs, stale review SHAs, changed PR heads during review, partial commits, missing review evidence, owner-decision preservation, GitHub API/permission failures, interrupted workflow, bounded retries, replays, and a failed Pages refresh.

A failed submission must be reported as pending; a failed materialization must remain visible and recoverable. Never mark a task cleared or completed until the applied data and GitHub evidence are verified.

## 4. Rollout gates

1. **Design and permission probe (this PR):** No production behavior changes. Confirm event-file creation on a non-production branch.
2. **Queue implementation PR:** Schema, validators, fixture tests, and agent submission protocol. Do not switch writers yet.
3. **Single-writer PR:** GitHub Action with manual dry-run, isolated test events, conflict tests, and cost review. Owner approves activation.
4. **Canary:** Move one low-risk Claude project and ChatGPT review writer; verify end-to-end GitHub comment -> event -> materialized Relay status -> dashboard.
5. **Gradual migration:** Update canonical Claude Project Instructions and scheduled reviewer only after canary passes. Keep existing v1 writers active until individually migrated.
6. **Reconciliation and health dashboard:** Add automatic catch-up and status reporting; verify before relying on it.

## 5. Decisions required before implementation

- Approve using GitHub Actions as a single writer after verifying free-minute budget and repository permissions.
- Approve the initial canary project and a non-production test branch.
- Confirm that public queue metadata will not include confidential information.

**No merge, deployment, trading activation, capital change, or paid service is authorized by this proposal.**
