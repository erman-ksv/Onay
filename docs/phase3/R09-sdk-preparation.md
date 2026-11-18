# R09 — local MapLibre SDK preparation

Base: `d647684fc9790c33101b1df1b7d355a1da48315f`.
Status: **JS dependency preparation verified locally; native activation BLOCKED
pending the owner's separate permission-list decision.**

## Dependency and compatibility boundary

Pinned `@maplibre/maplibre-react-native` to **11.5.1** in the isolated mobile
manifest/lock. Fourteen packages were added; no existing package resolution,
direct dependency version, prior security patch, override or supply-chain policy
changed. The optional GeoJSON peer resolves to `@types/geojson@7946.0.16` through
the actual locked Turf graph, without an additional direct dependency.

Published peers accept the actual Expo 54.0.38 / RN 0.81.5 / React 19.1.0 stack.
New Architecture is already enabled and stays enabled. The installed RN Gradle
plugin declares AGP 8.11.0 / Kotlin 2.1.20. MapLibre declares fallback AGP 8.7.2,
Kotlin 2.0.21, minSdk 24, compileSdk 35 and targetSdk 34, with application root
SDK/Kotlin values taking precedence. These are inspected declarations, **not**
proof of a generated project's Gradle resolution, compilation or native linking.
No Expo/RN upgrade, native generation or Gradle execution occurred.

The proposed native pins are Android OpenGL 13.6.1/default location engine and
iOS 6.31.0. [The proposal JSON](R09-proposed-plugin.json) is inert documentation;
application config does not load it. App JSON/config, native files, permissions
and plugin activation remain unchanged. Expo Go cannot render this native SDK;
APK119 cannot gain the module through JavaScript export or OTA.

Installing the npm package already makes it eligible for React Native
autolinking on a **future native build**, even without activating the Expo plugin.
Plugin inactivity does not prevent a future transitive permission delta. No
native build/prebuild is authorized before the permission-list decision and
review of the complete merged manifest.

## Permission decision still required

The wrapper declares INTERNET and foreground coarse/fine location, already in
the preserved APK119 baseline. The pinned native Android AAR additionally
declares **ACCESS_NETWORK_STATE** and **ACCESS_WIFI_STATE**, absent from APK119.
Engine approval does not approve those additions. Connectivity initialization
uses network state; a safe Wi-Fi permission exclusion has not been established.
Do not remove declarations or force connectivity to bypass the decision.

The earlier hashed manifest/AAR investigation is retained in
`docs/evidence/onay-maplibre-permissions.json`; this phase did not download an
AAR. A future complete Gradle/merged-manifest inventory remains UNVERIFIED.
No background location, new location prompt, Google engine, tile billing or
service account is part of this preparation. Existing Expo foreground GPS remains
the only proposed location path.

## Actual checks and SDK API

- Guarded frozen pnpm 10.34.9 installation PASS: 14 additions only, lifecycle
  policy active, no global packages or `--ignore-scripts`. Disk fell from
  109,715,456 to 75,460,608 bytes; the watchdog sampled every 50 ms with a 50 MiB
  floor, 50 MiB growth cap, 4,000-inode floor, 300-second bound and process-group
  TERM/KILL on violation. No guard fired. See [installation receipt](evidence/r09/installation.json).
- Actual Node **24.22.1** application TypeScript plus real SDK declaration
  contract PASS. The compiler harness writes no application entry and does not
  execute native JavaScript or supply ambient SDK mocks.
- Full mobile suite: **393 PASS / 0 FAIL / 0 SKIP** on Node 24.22.1.
- New graph Node 22: **UNVERIFIED**. The earlier runtime was removed; it was not
  redownloaded within the small disk budget. Earlier R05 results do not prove
  this changed graph.
- New graph audit: **NOT RUN**. Automatic approval review hit its usage limit
  before execution; no findings were inferred from R05 or hidden.
- JS exports: pending shared resource coordination with the 50 MiB floor.
  Native rendering/linking/Gradle/merged manifest: **UNVERIFIED**.

Actual v11 named exports are `Map`, `Camera`, `GeoJSONSource`, `Layer`.
`Map` requires `mapStyle`. Camera bounds are flat `[west,south,east,north]`;
padding is `{top,right,bottom,left}`. Use `fitBounds`, `flyTo` or `setStop`, not
legacy `setCamera`. Source events carry `event.nativeEvent.features`.
Layers use `type="circle"`/`"line"` with style-spec `paint`/`layout` properties.
The type probe verifies valid use and rejects legacy names, corner-pair bounds
and scalar padding. Its numeric coordinates are compile-only fixtures, never
operational route data.

Reproduce the cheap non-native check from the repository:

```sh
node docs/phase3/R09-sdk-typecheck.cjs mobile/tezjet-app
node docs/phase3/R09-plugin-proposal-check.cjs mobile/tezjet-app
```

The second check executes the actual SDK's pure Gradle-property and Podfile
string helpers on fixtures, proving pin translation, idempotence and preservation
of unrelated settings. It does not run Expo mods or write native files.

The Maps owner has the actual installed declarations. Source inventory, hashes,
checks and explicit unresolved gates are in the
[preparation receipt](evidence/r09/preparation.json). No map component/UI file,
real booking scenario, APK, push, merge or production service changed here.

Automatic review initially rejected an unbounded installation because the disk
stop guard was missing; that command did not run. The guarded alternative
addressed that specific resource risk and was approved. The later audit approval
failed on usage quota, not an unsafe-action determination; it was not retried or
bypassed. Remaining execution quota is UNKNOWN.

## Retained map-entry Babel runtime correction

The subsequent actual Expo CLI map-entry export exposed an application-level
`@babel/runtime/helpers/asyncToGenerator` resolution failure. RN privately had
runtime 7.29.14, but that did not make its bare helper available to application
source. The same MODULE_NOT_FOUND was reproduced in this SDK worktree, separately
from Integration's retained map entry.

Promoted the **already locked** `@babel/runtime@7.29.14` to a direct runtime
dependency. The lock changes only the mobile importer; no package version,
package record, integrity, SDK pin, security patch, source async code, resolver
alias or native setting changed. A guarded frozen **offline** installation
finished in 807 ms, with no downloads and about 8 KiB net disk growth.

The [actual helper contract](R09-runtime-resolution-check.cjs) now resolves the
bare helper from the application and exercises yielded results, caught rejection
and propagated rejection through the real implementation. Before/after proof,
resource limits and source hashes are in
[the runtime receipt](evidence/r09/runtime-resolution.json).
Integration must retry the actual map-entry export on this concrete correction;
helper resolution success alone is not successful map bundling or native render.
The initial SDK preparation receipts above remain historical, bound to their
original source/hashes; this additional receipt records the later importer fix.
