# Independent QA and Security review — limited Android native validation

Recorded UTC: 2026-11-18T16:23:52.050028+00:00

Scope: read-only review of checkpoint2330d03b13d28c97547abb43a17799c275d94237, resource JSON/Markdown, actual pnpm audit JSON log and summary. No tests, installs, source edits, downloads, prebuild, Gradle, native compilation, packaging, push or cleanup by reviewer.

## QA verdict: APPROVE resource-gate handling and evidence, NOT native acceptance

Observed disk~65.17MiB versus required6GiB cold dependency compilation safety threshold,12604–12606 free inodes and50MiB/4000 existing watchdog floor. Memory~9160MiB available,swap0 does not compensate for disk. Resource report identifies Java runtime21.0.13 but no javac/gradle/sdkmanager/adb onPATH and no confirmed SDK/cache at usual locations. No assumption these tools are absent from every filesystem path. Read-only du allocated sizes are not a proposed reclaimable-space budget. No old data/caches deleted.

Prebuild, Gradleconfiguration/taskgraph, manifest merge, Kotlin/Java/nativecompile were NOT RUN: BLOCKED_RESOURCES. No merged AndroidManifest generated, so every final merged permission's presence/source remains UNKNOWN/UNVERIFIED, including INTERNET/NETWORK_STATE/WIFI_STATE/COARSE/FINE/BACKGROUND/notifications/storage/Bluetooth. Existing wrapper/native source declarations provide expected inputs, not proof of final mergedoutput. NETWORK_STATE staticneed+existingdependencydeclaration retained; WIFI_STATE necessityNOTPROVEN; do not duplicate/exclude blindly.

Static RN/Expo/React peer alignment and MapLibre codegen/rootExt fallback values are source evidence only. Actual resolvedAGP/Kotlin/SDK values and native module registration are UNVERIFIED; no compilecompatibilityPASS. Source mobile tree remains5025509f81976c583d5ea712f9911f4de47705ad with no mobile diff vs2330d03. Prior33targeted/TS checks not rerun and do not prove native. Targeted APK/AAB before/after inventory in resource receipt unchanged, scope limited to listed project paths; no wholemachineartifactabsence claim. No new packaging/nativecommand was executed by this attempt.

## Security verdict: audit FAIL; no beta-security sign-off

Independently parsed raw native-validation-audit.log JSON: metadata critical0/high2/moderate3/low0/info0, three unique advisories. Count5 means affected finding occurrences, not five unique CVEs. glob13.0.7 moderate via ExpoCLI; minimatch10.2.6/9.0.9 moderate via ExpoCLI; picomatch4.0.7/2.3.2 high via ExpoCLI and Metro/jest-worker/jest-util. No reported finding path includes MapLibre JS packages. This is NOT a nativeAAR security audit and NOT proof MapLibre/nativegraph is vulnerability-free.

Prior45stimeout audit is HISTORICAL, superseded by this one actual registry response. Exit1 must be reportedFAIL, notBLOCKED/zero vulnerabilities. HIGH tooling ReDoS exposure requires scoped triage/mitigation before closedbeta acceptance. The registry reports picomatch patchedVersions<0.0.0; do not claim a fixedversion, blindlyoverride or force upgrade. No dependencychanges or fix applied; preserve raw evidence. Existing failclosed development/test OpenFreeMap factory/HTTPSattribution remains unchanged. Targeted inspection found no coordinate logging/telemetry added; no source/config/permission mutation by this attempt. Source-local approval from earlier task is not general securityrelease approval.

## Remaining gates

Use isolated sufficiently provisioned environment (at least6GiBfree and suitable inodeheadroom/fullJDK/SDK/buildtools), inspect safe Gradle taskgraph excluding all app packaging, then explicitly authorize/perform allowed manifest+compile targets. No APK implied. Mergedmanifest, actual Android maprender/tileload/gestures/GPS/attribution/TalkBack/cache/performance/Uzbekistan detail remainUNVERIFIED. R09/R10 remain unchecked/notDONE. Main/PR/E2E/AgentFactory are outside edits. Check documentation-only checkpoint diff before commit and preserve all historicalreceipts.

## Minimal remediation plan — investigation only, no dependency changes authorized here

1. Trace whether untrusted glob/extglob patterns or attacker-controlled filesystem inputs can reach ExpoCLI/Metro/Jest tooling during Onay build/dev/CI. Record exact entrypoints and existing input limits; avoid assuming a passenger can invoke this tooling at runtime. Pending reachability confirmation, use only trusted project paths/patterns and avoid public exposure of developer tooling. This is a temporary operational precaution, not a tested fix or downgraded severity.
2. Check official fixes and dependency constraints in an isolated candidate before proposing targeted updates: glob advisory https://github.com/advisories/GHSA-3g3m-2fjr-6pw4 reports patch>=14.0.2; minimatch https://github.com/advisories/GHSA-g3hv-75wg-m249 reports>=11.0.1. Validate Node/Expo/Metro semver/API compatibility and existing R05 overrides/patches before choosing any override. Do not blindly crossmajor boundaries or run auditfixforce.
3. For picomatch https://github.com/advisories/GHSA-fc5q-39xc-vjpf registry response patchedVersions<0.0.0 means this response supplies no usable patched range. Actual upstream fix availability is UNKNOWN, not proof the issue is unfixable. Investigate official advisory/upstream/dependent toolchain update first; document alternatives and owner/security review before edits.
4. After approved scoped remediation, rerun affected regression checks and audit exactcandidate, preserve lockdiff/advisoryreceipts and independently review. Closedbeta security acceptance remains BLOCKED pending HIGH finding triage/mitigation or explicitly documented reviewed riskdecision. No publicproduction assurance, no unauthorized R11+ or massdependencyupdates.
