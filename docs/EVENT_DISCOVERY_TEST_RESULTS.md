# Event discovery pilot — verification results

Date: 2026-12-14

## Verified
- Executed 11 behavioral assertions against the **exact** `src/relay-events.js` fetched from this branch, using a JavaScript V8 runtime.
- Passed: safe manifest paths, unsafe-path rejection, required review evidence, full SHA enforcement, new-commit routing, stale-review rejection, owner-decision evidence gating, event discovery, and partial-load warning.
- Verified GitHub branch files exist and the repository has no `.nojekyll` file on main.

## Not yet verified
- The checked-in Node test file was not executed with Node; the equivalent 11 assertions were executed against the same source through the available V8 runtime.
- GitHub Pages has not built the pilot branch, so **the Jekyll-generated `events-manifest.json` has not been verified**.
- Browser integration and end-to-end GitHub review -> event -> dashboard have not been performed.
- Multiple events, collisions, malicious event source claims, event ordering, and growth behavior need additional tests.

## Release gate
Do not merge the pilot or switch Claude writers until the manifest is tested in an isolated Pages preview and a real end-to-end canary succeeds. If GitHub Pages does not render Jekyll on the configured publishing path, replace this discovery strategy.
