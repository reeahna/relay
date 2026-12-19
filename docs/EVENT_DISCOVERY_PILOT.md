# Zero-Actions event discovery pilot

This branch does **not** change the live Relay dashboard or its writers.

## Files
- `events-manifest.json` is a Jekyll/Liquid template that enumerates JSON files under `data/events/` during GitHub Pages build. It avoids a runtime GitHub API tree request.
- `data/events/trading/pilot-trading-task-001.json` is a synthetic event, not a real review.
- `src/relay-events.js` validates and loads the manifest and events, detects conflicting duplicate IDs, and performs a conservative fold.
- `tests/relay-events.test.cjs` contains Node tests.

## Safety
- Event submissions are append-only; never overwrite existing events.
- Review results never clear a PR without independently verified GitHub review evidence. A newer head invalidates older review evidence.
- Owner decisions and merge events are flagged as requiring authenticated verification; browser-supplied claims are not authorization.
- Failed event loads are visible as partial synchronization, not silently treated as success.
- Existing v1 project records remain the authoritative displayed data until an approved canary passes.

## Verification gates
1. Run `node tests/relay-events.test.cjs` in a Node environment.
2. Confirm GitHub Pages/Jekyll actually renders `events-manifest.json` as valid JSON with the pilot path. A GitHub branch commit does **not** verify the Pages build.
3. Confirm Jekyll is enabled in the repository Pages configuration. If Pages is deployed as static artifacts without Jekyll processing, this manifest approach will not work.
4. Test the manifest with multiple events, malformed events, and missing paths.
5. Measure Pages rebuild delay and whether public Pages processing counts toward any usage limits.
6. Only after the above, wire the reader into a non-production preview and test one real GitHub review-to-event handoff.

## Known limitations
- This is a pilot, not an operational queue. The GitHub Pages manifest may be stale until the next successful Pages build.
- Browser-side folding cannot authenticate an event's claimed author from the JSON content alone; authoritative GitHub evidence must be checked before a review clearance, owner decision, or merge is trusted.
- A static event directory can grow without bound. Pagination and bounded loading will be needed before production scale.
- A runtime GitHub API call is not used; GitHub Pages' build behavior still needs independent verification.
- The container environment used for this development session could not resolve raw.githubusercontent.com, so the committed Node test file has **not** been executed here.
