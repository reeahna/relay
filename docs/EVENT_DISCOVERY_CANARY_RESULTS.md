# Event discovery canary — GitHub review handoff

Date: 2026-12-14

## Verified

1. Posted a real GitHub PR conversation review comment on PR #7 at head `f4081f713ec1c854df94e4b781ee0478d1518b0c`: https://github.com/reeahna/relay/pull/7#issuecomment-7721127786
2. Created an immutable pilot event at `data/events/trading/relay-pr7-canary-review-f4081f7.json` on the isolated feature branch.
3. Fetched the event from GitHub and verified byte-for-byte content equality.
4. Executed six additional V8 checks against the committed `src/relay-events.js` using the two real pilot event JSON files. Validation, simulated manifest discovery, review-link propagation and **no false clearance** passed.
5. The PR head changed after committing this canary event. Current head is `43848d38bac83793bfebdc94a6f0959b55d968db`. The recorded review concerns the earlier head, so **it must not clear the current head**.

## Still unverified

- The GitHub Pages build has **not** rendered `events-manifest.json` from the feature branch.
- The browser has **not** loaded the generated manifest or displayed the event in live Relay.
- No production Relay status was changed and no Claude writer was migrated.
- The event is an authenticated GitHub file submission, but its claimed `source` field alone is not proof of authorship. A production reviewer must validate GitHub evidence.

## Required next test

Use a temporary, isolated GitHub Pages preview or an explicitly approved deployment of the manifest pilot to verify the Jekyll output. Do not merge this draft PR merely to perform the test without owner approval. If the manifest is not rendered, replace the discovery approach.

The code-level canary passed, but **the end-to-end browser canary is not complete**.
