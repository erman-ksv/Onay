# Independent OpenFreeMap security review

Recorded UTC: 2026-11-18T15:40:44.085496+00:00

Reviewed exact local source commit: `64d6d7995e214d1ecfe33661453a9340ea8460ea`, parent checkpoint `0a7f26d7ab6c216e40fb7bd74e954b3a2bb01294`. Worktree clean at review. Six changed files inspected (provider, component, two tests, configuration documentation, receipt). `git diff --check` PASS. Reviewer made no source changes, installed nothing, did not run native build/prebuild/APK/push, and did not repeat unchanged424suite/exports.

## Verdict: LOCAL APPROVE for authorized development/test scope

No new critical/high source finding identified in the reviewed diff. This is independent source/evidence review, NOT physical Android verification or production release approval.

- Default factory requires actual NODE_ENV development/test, exactly matching EXPO_PUBLIC_ONAY_MAP_ENVIRONMENT, and exact EXPO_PUBLIC_ONAY_MAP_PROVIDER=openfreemap. Missing/mismatched/production settings return null; explicit providerConfig=null disables. Existing generic trusted-issued provider injection remains unchanged. This trusted-code factory is not an authorization boundary against malicious application code.
- Fixed official HTTPS Liberty style; no env-provided arbitrary URL/key. Newly issued registry objects remain frozen and recognized by existing WeakSet validator. Static reviewed resourceOrigins is explicitly not request interception: mutable style/TileJSON/redirects, cache, headers and native egress still require later Android inspection. Source documentation records style/TileJSON hashes and same-origin metadata. No region-specific tile requests or user GPS sent for these metadata checks.
- Required © OpenMapTiles and Data from OpenStreetMap copyright links, plus requested OpenFreeMap link, are visible separate accessible HTTPS controls. Existing native attribution prop remains enabled. Real native layout/readability/link launching still UNVERIFIED.
- Existing mounted/latestKey/context-version fences around GPS requests/results/camera/selection/attribution callbacks retained. No new GPS logging, tracking, analytics, watches, order requests, driver coordinates or API-ID/revision business-rule changes.
- Added tests cover development/test/production/default/mismatch gates; attribution across RU/KK/UZ and light/dark; honest offline/error fallback. Source author receipt reports33/33 targetedPASS,0FAIL,0SKIP and full-app TypeScriptPASS on Node24. Reviewer inspected receipt/tests and did not duplicate execution. These hook/JS host tests are not a native render.
- Independent Android static report confirms NETWORK_STATE connectivity-query need and existing exact native13.6.1 manifest declaration; no duplicate app declaration needed. WIFI_STATE manifest declaration exists but direct runtime necessity NOTPROVEN; no explicit addition/removal justified. No configuration/permission/plugin changes in source commit. Final merged native manifest/transitive graph UNVERIFIED.
- Dependency audit was attempted once by Android reviewer with bounded45s/resourcefloors and no install; no advisory result arrived, process terminated normally by watchdog. Status BLOCKED_TIMEOUT_NO_RESULT, advisory countsUNKNOWN, no auditPASS claimed. Reuse no old-graph audit proof for this new graph.

## Remaining acceptance gates

Exact integrated source must preserve this diff. Native SDK/render/gestures/GPS/cache/attribution/mergedmanifest and actual Uzbekistan coverage remain UNVERIFIED and require future separately authorized native verification. R09/R10 must remain unchecked/notDONE. Node22 graph remains UNVERIFIED. No new push/build/APK/R11 permission inferred. Production configuration remains unchanged. Audit result still absent; no bypass/retry loop.

## Provider identity follow-up

Factory returns a fresh frozen provider object each render. `renderKey` serializes provider values with JSON.stringify before the monotonic context-key closure, so identical policy values produce identical key and do not increment context generation, replay GPS or remount MapBoundary. Native map receives stable primitive mapStyle URL; camera effect depends on command sequence, not provider object identity. Existing component tests rerender through onReady/offline/error with default provider; no extra effect is introduced. This is a minor allocation only; no source correction required for reviewed scope. Attribution remains outside viewport state branch and is visible while provider is configured even offline/error.
