# Relay reliable synchronization — GitHub Pages event-log design

**Status:** Revised proposal (2026-12-14). No GitHub Actions, paid service, or production change authorized by this document.

## Decision

Use append-only GitHub event files and client-side materialization in the existing public GitHub Pages dashboard. Claude and ChatGPT submit events through their authenticated GitHub connectors. The dashboard reads and deterministically folds those events into the current state. There is no continuously running worker and no GitHub Actions dependency.

## Verified capabilities and limits

- A connector `create_file` call on an isolated branch succeeded, and a subsequent `fetch_file` confirmed the exact file contents.
- The connector can create unique files; it cannot guarantee every background automation has identical permissions. An authorization prompt or unavailable write tool must be surfaced as a failed/pending submission.
- The existing GitHub Pages site serves public JSON directly. It can fetch a **known path** without GitHub API rate limits.
- GitHub Pages cannot list arbitrary files in a directory. Therefore event discovery requires a published index or another enumerable structure. A naive `data/events/<id>.json` layout with no index is **not** discoverable from Pages. We must solve this without creating a shared write hotspot.

## Proposed zero-Actions event discovery

Partition events into append-only, **fixed-size numbered slots** per project and source, e.g. `data/events/trading/chatgpt/000001.json`, `000002.json`, etc. This requires a collision-safe allocation strategy; two concurrent writers of the same source must not guess the same slot. Prefer an event ID derived from source + stable task + commit + action and a deterministic bounded hash-bucket layout, but GitHub Pages still needs a discoverable manifest.

**Recommended practical first release:** maintain a small per-project event index **only as a compatibility convenience**, and use a GitHub repository tree listing via authenticated agent calls for reconciliation, while the public dashboard reads a **versioned static manifest** committed with each batch. This reintroduces some index-write contention, so it is not a complete solution on its own.

**Safer zero-index alternative for the pilot:** use GitHub's public Git Trees API to enumerate `data/events/` in one request (subject to unauthenticated rate limits), then fetch event content from GitHub Pages; cache the last successful manifest and display an explicit stale-sync warning on rate-limit or network failure. This must be measured before release, because the original dashboard had HTTP 403 rate-limit errors. If the rate limit remains unacceptable, use a small, predictable shard manifest written by agents with optimistic concurrency and bounded retries, without a single central writer.

Do **not** claim that append-only files alone solve discoverability or browser-side conflict handling.

## Event format

```json
{
  "schema_version": 1,
  "event_id": "stable-unique-event-id",
  "project_id": "trading",
  "record_id": "trading-pr-103",
  "source": "ChatGPT",
  "event_type": "review_result",
  "created_at": "2026-12-14T00:00:00Z",
  "commit_sha": "full-40-character-reviewed-sha",
  "evidence_url": "https://github.com/owner/repo/pull/103",
  "payload": {
    "review_outcome": "changes_requested",
    "review_link": "https://github.com/owner/repo/pull/103#pullrequestreview-123",
    "outstanding_findings": []
  }
}
```

Event types include `review_request`, `review_result`, `decision_recommendation`, `owner_decision`, `progress`, `merge_verified`, `completed`, and `deferred`. Events are immutable, independently addressable, and idempotent by event ID. Never include secrets.

## Deterministic fold and safeguards

- Fold per record by causal evidence, not just timestamps: an exact PR head SHA controls whether a review result applies. A review of an older head cannot clear a newer head.
- GitHub verified merge evidence is authoritative for merge state, but not proof that a review was cleared; unresolved follow-ups persist.
- Owner decisions are authoritative only when explicitly recorded with a verifiable owner source; an agent recommendation is never approval.
- ChatGPT independent recommendations remain separate from Claude recommendations, keyed by stable Relay record ID.
- Duplicate event IDs with identical content are ignored; conflicting content with the same ID is a visible error.
- Missing or malformed event files must surface a partial-sync warning rather than silently disappear.
- A successful event write requires fetching the exact path and comparing the content. If the write fails, do not report synchronization success.

## UI health indicator

Show last successful load, manifest/tree discovery method, number of events loaded, incomplete or malformed events, and any stale-sync warning. Do not show a healthy zero-item dashboard on a fetch failure. Cache last good data in browser memory for the current session; optional persistent caching must be separately assessed.

## Tests before production

1. Two agents submit different events concurrently.
2. Same event is submitted twice.
3. Two events reuse an ID with different payloads.
4. New PR head arrives after clearance.
5. Review is posted on GitHub but its event submission fails.
6. GitHub merge occurs before review synchronization.
7. Event discovery returns HTTP 403 or truncated tree.
8. Browser loads partial or malformed events.
9. Two Claude projects share Trading.
10. Owner decisions and ChatGPT recommendations remain independent.
11. Existing v1 data remains visible during migration.
12. Event count grows beyond initial pilot size.

## Rollout

1. Implement pure event validation/fold logic and tests on a feature branch.
2. Build and measure an event discovery pilot without GitHub Actions. Do not switch existing writers yet.
3. Run an isolated end-to-end canary (one project, ChatGPT review comment, event file, browser result).
4. Add dashboard sync health and a fallback for unavailable discovery.
5. After the canary succeeds, update canonical Claude Project Instructions and scheduled reviewer. Keep legacy writers until migrated.
6. Verify each project and record, then retire legacy shared-file writes individually.

## Budget and authority

No GitHub Actions workflow, paid service, third-party host, merge, deployment, trading change, or activation is authorized. Any discovery mechanism that relies on public GitHub API requests must be proven resilient to rate limits before adoption.

## Pilot integration finding (2026-12-20)

PR #7 now quarantines all conflicting versions of the same event ID rather than applying the first version. This must remain fail-closed in production. A partial manifest load or conflict cannot count as successful review writeback.

Before writer cutover, verify the actual Pages/Jekyll manifest, snapshot consistency, bounded loading, authenticated review evidence, and committed Relay status/recommendation writeback. Unit tests alone are not a production release gate.
