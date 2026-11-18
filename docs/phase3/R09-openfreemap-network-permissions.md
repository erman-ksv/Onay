# OpenFreeMap / MapLibre Android permission review

Recorded: 2026-11-18T15:39:18.388701+00:00

Scope: static review of existing MapLibre React Native 11.5.1 installed graph; no install, config change, build, prebuild or APK. Worktree phase2-android at 6bcd7890c261d8f7718eacd58ac6f6fb8a9ac16b remained clean. No changes to location, Bluetooth, storage, notification or security settings.

## Evidence

- Installed `mobile/tezjet-app/node_modules/@maplibre/maplibre-react-native/android/gradle.properties` selects Native Android 13.6.1; `android/build.gradle:108` declares that native artifact.
- Installed wrapper `android/src/main/AndroidManifest.xml` declares INTERNET, ACCESS_COARSE_LOCATION and ACCESS_FINE_LOCATION.
- Official exact Native Android tag manifest freshly read: https://github.com/maplibre/maplibre-native/blob/android-v13.6.1/platform/android/MapLibreAndroid/src/main/AndroidManifest.xml (Git blob e33d8ddcd70229eb4bf673e35689c668ae757bc4). Declares INTERNET, ACCESS_NETWORK_STATE, ACCESS_WIFI_STATE, COARSE and FINE. Wi-Fi hardware explicitly optional.
- Exact-tag connectivity source freshly read: https://github.com/maplibre/maplibre-native/blob/android-v13.6.1/platform/android/MapLibreAndroid/src/main/java/org/maplibre/android/net/ConnectivityReceiver.java (Git blob e3e02a8df3c13a71e98a9a30c30d84a6660c2e57): `isConnected()` -> `isNetworkActive()` -> `ConnectivityManager.getActiveNetworkInfo()` without local SecurityException catch.
- Preserved `docs/evidence/onay-maplibre-permissions.json` records inspected native AAR SHA256 0a8ea4f5bfd268e050c72025d0f2952b60861863eba6caf84e19b8da583f3a42 and same permission list. HISTORICAL binary evidence; no repeated AAR download. Its classes.jar scan found no WifiManager/getWifiState/getConnectionInfo references, not proof of safe whole-graph removal.
- Current app.json declares existing COARSE/FINE only. app.config.ts preserves supplied Android config, adds build/demo metadata; no blockedPermissions or permission removal. SDK Expo plugin remains inactive. No app native Android directory/merged manifest was generated or claimed. APK119 historical permission list does not include either network state permission.

## Decision by permission

| Permission | Necessity | Existing library declaration | Action |
|---|---|---|---|
| ACCESS_NETWORK_STATE | Required by inspected native connectivity query, supports honest network status | Native Android 13.6.1 manifest already declares it | No duplicate app.json declaration; retain dependency manifest, validate future merge |
| ACCESS_WIFI_STATE | SDK manifest declares it; actual direct runtime need NOT PROVEN by static evidence | Native Android 13.6.1 manifest already declares it | Do not explicitly add or remove; no unsupported security workaround; review resolved graph in future authorized native verification |

No additional permission is justified by this local provider configuration. OpenFreeMap is ordinary HTTPS style/tile access and does not itself require Wi-Fi information or new GPS permissions. Existing INTERNET declaration is supplied by wrapper/native dependency. No new runtime GPS requests or background location introduced here. Full future merged manifest, Android native render/GPS and transitive runtime permission behavior remain UNVERIFIED. Owner conditionally approves only the two named network permissions; do not claim WIFI_STATE necessity or expand that approval. If native inspection discovers an unneeded transitive permission, handle deliberately in a separately scoped reviewed change, not a blind exclusion.

## Dependency audit

A single bounded audit attempt uses the existing Node24 / pnpm10.34.9 graph, no install, resource floor50MiB and4000inodes, deadline45s. Machine-readable result: `/workspace/onay-phase1-2026-11-17/openfreemap-dependency-audit.json`; raw local log adjacent. Final status will be appended after completion.

Final audit status: **BLOCKED / NO RESULT**. The single audit process produced no output before the45s deadline; watchdog terminated its own process group normally (exit -15). Successful/failed advisory counts UNKNOWN; this is not audit PASS or zero vulnerabilities. No retry or bypass. Prior graph audit evidence does not validate current graph.
