# R10 frontend contract — local, not integrated into booking

Base: `d647684fc9790c33101b1df1b7d355a1da48315f`. Implementation: `bea3da3e6ce91f7c8021a8897d165b5082c0ad0f`; the follow-up documentation/test commit adds explicit null-coordinate coverage. Only three new libraries and their tests are introduced. PassengerRouteOrder, existing application screens, native configuration, dependency graph, permissions and workflows are unchanged. No push, APK, installation, provider request or paid service was performed.

## Future host boundary

`lib/onay-interactive-map-contract.ts` exports:

- `MapStopRole = 'A' | 'B' | 'C'`, `MapSelection` and `MapSelectionEvent` carrying only role, canonical stop ID, route ID, current route revision and direction.
- `resolveMapRouteReference(reference, catalog)` distinguishes ready, missing, changed and invalid routes. A removed route or new revision does not silently reuse an old selected route object.
- `validateMapSelectionEvent` checks actual decoded IDs, revision, direction and ordered start/end slots A/B. Additional UI slot C is map focus only; it does not create a backend waypoint, fare calculation or order mutation.
- `createMapRouteCatalogLoader` performs only the existing authenticated `GET /api/orders/routes`, reuses `parseDriverRouteCatalog`, sanitizes optional static stop coordinates through that existing decoder and distinguishes empty/configuration/auth/network/timeout/invalid-response/stale results. It has a total deadline, aborts superseded reads and exposes `dispose`. No import-time request is made. No availability, quote or order POST is called.

Configured stops without optional coordinates remain selectable through the manual list. Missing/null/invalid coordinates are not fabricated or coerced to zero. The Maps model/surface separately decides which finite API coordinates produce markers or camera commands. A list selection is not proof of a mappable point.

**UI roles and configured stop codes are different.** A configured stop with `stop.code === 'C'` is selectable as start or destination through roles A/B in either direction when the other stop forms an ordered segment. It is not restricted to focus slot C. Existing `passengerRouteSelection` and backend `buildRouteOrder` use canonical IDs and ordered indices; existing HTTP segment tests cover A→C, C→D and reverse C→A while preserving the origin pitak's FIFO lane. The API has pickup/destination fields but no third `via_stop_id`. New contract regressions cover code C as start/end in both directions and independent slot-C focus. This clarification changes no booking functionality, dispatch rule, fare or API payload; R10 still creates no orders.

The host must supply an opaque **non-secret contextKey** representing the endpoint/account session, replace it on session/server changes and dispose old loader/location helpers on unmount or route/direction/revision changes. `isCurrent` must compare a captured monotonically advancing context generation, not merely equal route IDs: an A→B→A transition must not revive results from the first A. Maps owns the component's equivalent camera/marker generation fence. Do not put auth tokens, raw coordinates or private endpoint credentials into logs/context keys.

## Provider remains blocked

`lib/onay-map-provider.ts` exports `getValidatedMapProvider(input, approvedPolicies = [])` and `isValidatedMapProvider`.

The default trusted registry is empty. A provider config, JSON clone or caller-written approval reference cannot by itself mount the SDK: only a frozen WeakSet-issued object matching an exact separate policy record is accepted. Validation checks HTTPS syntax, attribution, a style policy and declared cascading resource origins; it rejects credentials/query/hash URLs, IP/private-style host syntax, extra fields and incomplete policies.

**The registry argument is a trusted-code convention, not a security authorization mechanism.** Production must keep the registry empty/code-owned until the owner separately selects and reviews a real source. It must never come from map UI props, JSON, a WebView/bridge message or an untrusted remote style. WeakSet issuance does not authenticate the owner or prove MapLibre egress confinement. DNS resolution, style redirects, sprites/glyphs/tiles and actual native resource-host enforcement remain UNVERIFIED. MapLibre engine approval is not tile-provider approval. No active provider URL, key or source is configured here.

The unit test uses a real public MapLibre demo URL strictly as inert parser input with a synthetic `UNIT_TEST_ONLY_NOT_OWNER_APPROVAL` record. It never requests that URL or supplies a default to the application.

## Foreground GPS only

`lib/onay-map-location.ts` exports `createMapLocationRequest`, `ForegroundMapLocation` and `MapLocationResult`. Constructing the helper does nothing. The caller injects the existing Expo Location foreground permission method and `getCurrentPositionAsync` (Balanced accuracy) and calls `request()` only from the explicit center button. Calls are single-flight. Permission refusal, errors, invalid/mocked coordinates, total permission+position timeout and stale/disposed contexts have distinct outcomes.

Only a local camera position is returned. There is no watcher, background request, last-known fallback, persistence, driver-location upload, telemetry or order operation. Expo's in-flight OS request may not be cancellable; late completion cannot publish a located result after timeout/disposal. Actual OS permission prompts, denied-GPS rendering and native location behavior remain UNVERIFIED until authorized device checks.

## Verification and limits

- Initial Node24.22.1 targeted tests: **12 passed** (6 contract/GET, 3 foreground GPS, 3 provider); injected transports/permission methods and actual existing route decoder. The role/code clarification follow-up ran only its new focused regression: **1 passed**, covering four code-C start/end combinations plus two independent focus cases and stale-revision rejection. Unchanged tests were not repeated for that comments/docs/test-only follow-up. This is not a real API/GPS/native run.
- Strict ES2022 TypeScript for the three new libraries and their actual imports: PASS using an already-installed TypeScript compiler and existing Node ambient types read-only. The first standalone command lacked the pre-existing `api.ts` process ambient type; supplying the existing type roots resolved the environment issue without a source/dependency change.
- `git diff --cached --check`: PASS for the implementation. No files were installed or downloaded; disk was 71MiB free after checks, above the 50MiB floor.
- Full mobile regression suite, app-wide TypeScript, JS exports, MapLibre native configuration and device rendering: NOT RUN in this isolated contract worktree; Integration/Android own the combined candidate checks. Node22 unavailable locally; no download attempted.
- Node/browser fetch `redirect: error` is specified, but RN native fetch redirect/cache behavior is UNVERIFIED. It must not be described as proven native authorization/redirect confinement.
- Existing third-party precise driver coordinates are neither requested nor exposed. Synthetic route coordinates occur only inside isolated tests; application coordinates come from the API decoder.

No R11/R12 scenario or booking integration has started. Root, independent Security/QA and combined Integration verification are still required before claiming this work complete. Native rendering remains blocked on the separately approved SDK/resource/permission gates; no map functionality percentage is inferred.
