# Android native validation resource gate

18 November 2026 UTC. Checkpoint2330d03. **BLOCKED_RESOURCES**: free68,337,664bytes (~65.17MiB),12606inodes at initial measurement; cold-build safety target6GiB; existing watchdog floor50MiB/4000inodes. No safe justification to lower cold-build threshold.

RAM9968MiB total/about9160MiB available, swap0. Physical mobile node_modules398092KiB, worktrees3826860KiB, accessible /tmp1675044KiB. /tmp contains existing QA/cache/store data; no deletions. du figures are allocated read-only sizes and may share hardlinked files; they are not reclaimable-space claims.

OpenJDK runtime21.0.13 found, no javac/gradle/sdkmanager/adb onPATH. JAVA_HOME/ANDROID_HOME/ANDROID_SDK_ROOT/GRADLE_USER_HOME unset. Usual AndroidSDK paths and /root/.gradle,/workspace/.gradle absent; no usable Android buildtools confirmed. This environment is not ready for native compilation. No SDK/Gradle/JDK downloads were attempted.

Installed RN0.81.5 catalog: minSDK24,target/compile36,AGP8.11.0,Kotlin2.1.20. MapLibre11.5.1 fallback: min24,target34,compile35,AGP8.7.2,Kotlin2.0.21,NDK27.1.12297006,Native13.6.1. MapLibre reads rootExt overrides; fallback differences are not a proven incompatibility. Actualresolved Gradle/toolchain values remainUNVERIFIED. NewArchitecture enabled in existingapp.json. SDK metadata peers Expo>=54/RN>=0.80/React>=19.1 align declaredstack; this is staticmetadataonly. SDK codegen configuration retained in JSON.

No prebuild/Gradleconfiguration/taskgraph/manifestmerge/Kotlin/Java/nativecompilation was executed. No mergedmanifest generated. No packaging/install command, sourcechange,permissionchange,push,download or deletion performed.

Targeted artifact inventory of projectworktrees/checkpoints/attachments repeated during review found identical APK/AAB metadata; JSON preserves exactscope/results. This does not claim wholemachineabsence. No new APK/AAB created by this task. Physicalrender/GPS/gestures/attribution/cache/coverage remainUNVERIFIED.

To unblock: supply an isolated environment with at least6GiB free plus sufficient inodeheadroom and installedcompatible fullJDK/AndroidSDK/Gradletoolchain, then inspect safe compile taskgraph before any manifest/compile commands. No blanketcache/volume/worktreecleanup.
