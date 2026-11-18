# Android native validation — resource gate, 18 November 2026

Base `2330d03b13d28c97547abb43a17799c275d94237`. Owner now authorizes bounded local Expo native prebuild/manifest processing/Java/Kotlin/native compilation, **without APK/AAB packaging, installation or publication**. This supersedes older blanket native-action prohibitions only within that scope. Existing resource watchdog and permission/security restrictions remain mandatory.

## Result

**BLOCKED_RESOURCES**. Initial Android-review measurement 68,337,664 bytes (~65.17 MiB) and 12,606 free inodes; later measurement 68,321,280 bytes and 12,604 inodes. The conservative cold-build requirement is 6 GiB (6,442,450,944 bytes); no warm SDK/Gradle cache/toolchain was found to justify lowering it. Root's slightly earlier measurement was 68,341,760 bytes/12,607 inodes; these are separate timestamped observations, not contradictory equal-time values. See resource JSON and report for RAM, swap, sizes and tool availability. Existing data/cache/worktrees were not deleted.

Prebuild **NOT RUN_RESOURCE_GATE**. Gradle configuration/task graph, manifest merge, Kotlin/Java/native compile **BLOCKED_RESOURCES**; no task output or merged manifest was generated. No compile success can be claimed. JRE21 was found, but a full JDK javac/Gradle/Android SDK buildtools are not confirmed. No heavyweight download or install was attempted.

## Audit

One new owner-requested controlled `pnpm audit --json` attempt completed in about one second, exit1: **FAIL**, critical0/high2/moderate3 finding occurrences across3 unique advisories. Picomatch HIGH appears twice through ExpoCLI and Metro/jest-worker/jest-util. Glob and minimatch MODERATE occur in Expo tooling. The report advertises no patched picomatch range (`<0.0.0`); do not invent a safe forced upgrade. No MapLibre package occurs on the reported finding paths. This is the JavaScript lock graph audit, not a native AAR audit. Security review/scoped mitigation is required before closed beta; no updates/fixes were applied. Raw bounded9536byte advisory JSON is retained. Earlier45-second timeout remains HISTORICAL.

## Permission matrix — static declarations only

**Every final merged-manifest presence below is UNKNOWN because no merge ran.** Existing app config was not changed. Existing dependency manifest declarations are not an executed merged result.

| Permission | Final merged presence | Static source/current declaration | Baseline/current scenario/owner scope |
|---|---|---|---|
| INTERNET | UNKNOWN | Existing MapLibre wrapper and Native13.6.1 manifest | Existing dependency declaration; HTTPS map access needs network; no new app declaration |
| ACCESS_NETWORK_STATE | UNKNOWN | Native13.6.1 manifest and ConnectivityReceiver query | Required connectivity query; already dependency-declared, no duplicate; owner conditionally approved |
| ACCESS_WIFI_STATE | UNKNOWN | Native13.6.1 manifest | Runtime necessity NOT PROVEN; already declared, no explicit add/remove; conditional owner approval is not proof of necessity |
| ACCESS_COARSE_LOCATION | UNKNOWN | Existing app.json, wrapper/native manifest | Existing foreground GPS contract/config retained; no new location-config authorization inferred |
| ACCESS_FINE_LOCATION | UNKNOWN | Existing app.json, wrapper/native manifest | Existing foreground GPS contract/config retained; unchanged |
| ACCESS_BACKGROUND_LOCATION | UNKNOWN | Not declared by inspected app.json/wrapper/exact native manifest | No requirement or new approval; full transitive graph still unresolved |
| POST_NOTIFICATIONS | UNKNOWN | Not declared by inspected app.json/wrapper/exact native manifest | No requirement or new approval; full graph unresolved |
| READ/WRITE storage | UNKNOWN | Not declared by inspected app.json/wrapper/exact native manifest | No new storage approval; full graph unresolved |
| Bluetooth permissions | UNKNOWN | Not declared by inspected app.json/wrapper/exact native manifest | No requirement or new approval; full graph unresolved |

Exact dependency manifest/connectivity source links and SHA evidence: [prior static review](../R09-openfreemap-network-permissions.md). Historical APK119 is not this candidate and cannot establish its final manifest. Do not blindly strip permissions or disable security checks to produce a green build.

## Preserved source and verification boundary

No product/native/config/package/lock source changed; previous33 targeted tests, full-app TypeScript and source Security LOCAL APPROVE remain retained receipts on identical source, not newly repeated. New Architecture/package peers/codegen and Gradle fallback/root-override metadata are inspected statically in resource JSON; native registration/resolution/compiler compatibility are UNVERIFIED. The task's repeated bounded APK/AAB metadata inventory found no new artifact in its documented project/checkpoint/attachment scope. No packaging task or APK/AAB creation ran; whole-machine absence is not claimed.

Physical render/tile loading/pan/zoom/GPS/stop positions/TalkBack/cache/performance and actual Uzbekistan local detail remain UNVERIFIED. R09/R10 must stay unchecked/not DONE. To proceed, use an isolated prepared environment with at least6GiB free and compatible full JDK/Android SDK/Gradle toolchain, re-check resource gates, inspect safe task dependency graph (no packaging), then process manifest/compile only. Future Samsung installation/device QA requires separate authorization for its build/install procedure. No push/merge/main/paid/R11+ authorization is inferred; E2E and Agent-Factory untouched.
