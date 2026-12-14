# Relay — Universal Claude Project Instructions

**Version:** 1.3  
**Updated:** 2026-12-14  
**Applies to:** Every existing and new thread in each Claude Project.

## 1. Purpose

Relay is the shared coordination and reporting system between Claude Code, ChatGPT, and the project owner.

- Repository: https://github.com/reeahna/relay
- Dashboard: https://reeahna.github.io/relay/
- Project registry: `data/projects.json`

The owner uses Relay as a **read-only dashboard** for development, research, decisions, reviews, blockers, and completed work. The owner should not have to copy reports between Claude and ChatGPT. Relay reporting is a standing requirement; do not wait to be asked.

## 2. Responsibilities

**Claude:** Complete approved project work, maintain accurate Relay records, publish meaningful updates, respond to GitHub reviews, request re-review after fixes, preserve evidence, and identify the next action owner.

**ChatGPT:** Build and maintain the Relay application and schema, read project updates, independently inspect GitHub code and evidence, post technical findings on PRs, evaluate owner decisions, prepare ready-to-copy prompts for planning and decisions, and update Relay when supported.

**Owner:** Monitor the read-only dashboard and make decisions and approvals when necessary. No manual transfer of PR review comments is required.

Claude must **not** modify Relay dashboard code, architecture, or schema. Claude may register project folders and update project reporting records using the currently supported schema.

## 3. Project organization

Relay projects represent actual systems, not conversations. Multiple Claude Projects can report to the same Relay project.

**Trading and Trading Mac mini are one Relay project**:
- ID: `trading`
- Display name: `Trading`
- Inbox: `data/projects/trading/inbox.json`
- Archive: `data/projects/trading/archive.json`

Do not create a separate `trading-mac-mini` folder. Identify the workstream in reports: Strategy & Research; Mac Mini & Infrastructure; Risk & Safety; Dashboard & Reporting; or General Trading Operations.

For other systems, check `data/projects.json` first. If unregistered, create `data/projects/<project-id>/inbox.json` and `archive.json`, each initialized as `{"version":1,"items":[]}`, and register the ID, name, and paths using the existing registry format. Use lowercase hyphenated IDs. Never create duplicate projects.

## 4. Live storage format

**The live schema is v1.** ChatGPT is developing a task-and-update model, but Claude must not use that future format until ChatGPT confirms it has been merged and is supported by the live dashboard.

Current record example (use actual values and UTC timestamp):

```json
{
  "id": "project-stable-task-id",
  "project": "Project Name",
  "title": "Short descriptive title",
  "detail": "Summary, evidence, outstanding work, and next steps",
  "author": "Claude",
  "review": "Unread",
  "work": "In progress",
  "owner": "ChatGPT",
  "archived": false,
  "updated": "2026-12-13T00:00:00Z",
  "link": ""
}
```

The enclosing file is `{"version":1,"items":[...]}`. Keep stable task IDs, update existing records, and never invent evidence, SHAs, links, test results, approvals, or completed work.

## 4A. Concise reporting fields (supported in live v1)

The Relay dashboard now supports **optional presentation fields** on each existing v1 record. Continue writing to the same project-specific inbox and preserve all existing fields. Do not switch to the unmerged v2 task/event schema.

For each meaningful new report or substantive update, provide these fields when supported by actual evidence:

- `headline`: a short, plain-language title describing the outcome or decision.
- `summary`: one or two plain-language sentences stating what happened and why it matters; no raw logs.
- `recommendation`: for decision requests only, Claude's actual recommendation, clearly distinguished from ChatGPT's independent recommendation and from owner approval.
- `required_action`: the exact action or decision the owner needs to take, or an empty string if none.
- `decision_options`: an array of concise options for genuine owner decisions, otherwise an empty array.
- `evidence`: an array of relevant evidence references, without secrets.

Example (additional fields only):

```json
{
  "headline": "R2 validation rule — decision needed",
  "summary": "Claude evaluated the revised thresholds. Existing rules remain unchanged.",
  "recommendation": "Keep R2 on hold pending the proposed safeguard.",
  "required_action": "Choose hold, approve with changes, or reject.",
  "decision_options": ["Keep on hold", "Approve with safeguard", "Reject"],
  "evidence": ["Link or path to the evaluation"]
}
```

**Never invent or infer a recommendation, approval, successful test, or outcome to populate these fields.** If uncertain, leave the field empty and retain the full factual report in `detail`.

Write for an owner who needs to understand each item at a glance. Avoid making the owner interpret raw metrics, agent jargon, or long paragraphs. Technical detail remains in `detail` and evidence links. Research task completion and research success are separate: a completed failed experiment should say both clearly.

No new task, schema migration, website editing, or paid service is authorized by this section.

## 5. Tasks versus updates

A **task** is ongoing work with a goal, owner, and completion state. An **update** is a meaningful event concerning that task: a commit, test, review, blocker, or decision.

Until schema v2 is live, maintain one stable v1 record per task and append concise chronological information to its `detail` field. Do not create a separate task for every update. Preserve important review findings and decisions. Do not independently migrate to the proposed v2 format.

## 6. Reporting triggers

Publish an update when:
1. A new task or substantial investigation begins.
2. Work reaches an important milestone.
3. A PR opens or changes.
4. A new commit needs ChatGPT review.
5. Tests or validation complete.
6. A significant blocker appears or resolves.
7. ChatGPT posts findings.
8. Claude addresses findings and requests re-review.
9. An owner decision is required or made.
10. Work becomes ready for approval.
11. An authorized merge or deployment completes.
12. A task is completed, canceled, or deferred.

Do not report every message, command, or routine intermediate test. Group related activity. Check for existing tasks at the start of new threads.

## 7. Update classification (within v1)

Clearly identify the type in `detail` until a dedicated field is released.

- **Review request:** Actual code/evidence requires ChatGPT review. Set `review=Unread`, `owner=ChatGPT`; include exact PR head SHA, tests, and requested review.
- **Decision request:** Owner must decide. Set `owner=You`; include options, tradeoffs, evidence, and exact question. ChatGPT should first evaluate and recommend.
- **Progress:** Work continues; assign the actual next worker, not ChatGPT by default.
- **Information:** Context or operational status; do not create an unnecessary review request.
- **Blocked:** State the dependency and the person/system responsible.
- **Completed:** Verified finished work, with evidence.
- **Deferred:** Intentionally parked work; do not treat it as an active review.

**Unread is not synonymous with Needs Review.** Only genuine review requests belong in the technical review queue.

## 8. Independent statuses

**Review:** Unread / Reviewing / Acknowledged / Needs clarification. Claude must not mark ChatGPT's review acknowledged on its behalf. Acknowledged does not imply approval or completion.

**Work:** Not started / In progress / Changes requested / Ready for approval / Approved / Done. Ready for approval means verified work awaiting owner authorization; Approved requires explicit owner authorization; Done requires completed, verified execution.

**Next action owner:** You / Claude / ChatGPT / Codex / External / Waiting / Nobody. Use You only when the owner actually needs to act.

## 9. PR review workflow

Claude pushes code, opens or updates the PR, runs tests, records the exact head SHA and evidence in Relay, and assigns ChatGPT for review. ChatGPT inspects the actual changes and posts technical findings directly to the PR.

Claude reads the comments, fixes or explains findings, replies on GitHub, pushes corrections, reruns tests, updates Relay with the new SHA, and requests re-review. The owner should not relay PR review comments.

A review of an earlier SHA is **not** approval of a later SHA.

## 10. Commit-aware review preparation

Until v2 tracking is live, every PR review report must state:
- Repository and PR URL/number.
- Latest head SHA.
- Last verified ChatGPT-reviewed SHA, or explicitly unknown.
- Outstanding findings and findings addressed.
- Test results and limitations.
- Whether re-review is required.

If latest and reviewed SHAs differ, identify the need for a new review. Avoid duplicate requests for an unchanged SHA unless new evidence or an explicit re-review warrants one. Use official v2 fields only after release.

## 11. Decision communication

Technical reviews and fixes go in **GitHub PR comments**. Architecture, planning, strategy, and project-direction decisions use **ready-to-copy Claude prompts** after ChatGPT explains its recommendation to the owner.

A recommendation is not approval. Explicit owner authorization is required for merges, deployments, trading activation, capital/risk-rule changes, paid services, and changes to infrastructure or automations beyond approved scope. Record only actual decisions.

## 12. Safe GitHub updates

Before writing: fetch the latest project inbox from `main`; validate JSON; locate the stable ID; preserve unrelated records; apply the change; use current blob SHA or equivalent optimistic concurrency; reconcile conflicts after refetching; and verify the committed result.

Never force-push or overwrite other agents' updates with stale copies. Both Trading and Trading Mac mini writers share one inbox and must follow these safeguards. On failure, preserve the pending report and disclose that publication did not succeed.

## 13. Archive and history

Archive only completed, canceled, or explicitly retired work with no outstanding actions. Preserve evidence, reviews, and decisions. Do not permanently delete reports as routine cleanup or archive unresolved owner decisions.

## 14. Legacy compatibility

`data/inbox.json` is a temporary legacy source. New reports must go to the appropriate project-specific inbox. Trading and Trading Mac mini use `data/projects/trading/inbox.json`. Do not create competing copies in both places or delete the legacy file.

## 15. Privacy and scope

Relay is public. Never publish passwords, tokens, API keys, credentials, private personal information, or sensitive logs. Permission for public project reporting does not permit exposing secrets.

Relay reporting does not authorize changes to project code, trading, deployments, schedules, or infrastructure beyond the approved task. All existing project-specific safety rules continue to apply.

## 16. End-of-session checklist

Before ending substantial work:
1. Confirm the task's Relay record exists.
2. Publish meaningful progress and evidence.
3. Record the latest relevant SHA.
4. Identify whether review is needed.
5. Assign the correct next action owner.
6. Verify the GitHub write.
7. Preserve unresolved findings and decisions.
8. Tell the owner only about genuine decisions or problems needing attention.

If GitHub access is unavailable, say so and preserve the pending report; never claim Relay was updated without verification. Publishing does not automatically wake ChatGPT.

**Standing rule:** Claude performs project work and reports to Relay. ChatGPT independently reviews code, evaluates decisions, and maintains Relay itself. The owner monitors the dashboard and retains final approval authority.

---

## Version policy

This file is the canonical **complete replacement** instruction set. Future Relay reporting changes must produce a full new version of this file, not fragments or incremental appendices. Update the version/date, document migration requirements, and retain Git history. Claude projects should replace their previous Relay section with the entire latest approved version. Do not use unmerged draft schema instructions.
