# OpenFreeMap — owner-approved development/test configuration

Base checkpoint: `0a7f26d7ab6c216e40fb7bd74e954b3a2bb01294`. Owner approved MapLibre React Native 11.5.1 and OpenFreeMap public hosting for bounded development/testing, not a production switch.

To configure the existing standalone `OnayInteractiveMap` without a provider prop, explicitly set BOTH Expo public build settings:

```
EXPO_PUBLIC_ONAY_MAP_PROVIDER=openfreemap
EXPO_PUBLIC_ONAY_MAP_ENVIRONMENT=development
```

The second value must equal the actual `NODE_ENV` (`development` or `test`). `NODE_ENV=production`, missing or mismatched settings, and unrecognized providers return no provider. `providerConfig={null}` explicitly disables the provider. These settings contain no secrets. They are build configuration, not authorization against malicious application code. No current passenger screen is connected; R11 remains outside scope. Production configuration files were not changed.

Official documented HTTPS style: https://tiles.openfreemap.org/styles/liberty
Source: https://openfreemap.org/quick_start/ . Official homepage https://openfreemap.org/ allows commercial apps with no account/API key; no SLA. Terms: https://openfreemap.org/tos/ . Attribution is visible as separate accessible links for OpenFreeMap, © OpenMapTiles, and Data from OpenStreetMap (copyright page). The native SDK's existing attribution remains enabled. Actual physical rendering is UNVERIFIED.

Read-only metadata review 2026-11-18: one style GET HTTP200, no redirect, SHA256 `408245464e76791801a64393c403433d09e8110eb9516040f8dc2b62584eee2a`; style's sprite, glyph template, raster source, and vector TileJSON use `https://tiles.openfreemap.org`. One vector TileJSON GET `/planet` HTTP200, no redirect, SHA256 `7c4dcdb69964b1208c89d6f22578517c4f6a5ee8c0fc3913d2f142b7293ad3c3`; tile template uses the same origin. Global bounds include Uzbekistan, but this does not prove local detail/accuracy/labels or native rendering. No geographic tile, user coordinate, SDK execution, or physical GPS was requested in this review. Metadata is mutable; the origin list is reviewed configuration, NOT native networking interception or an immutable signed style.

No offline packs, prefetch job, custom persistent cache, analytics, telemetry, location logger, background tracking, order creation or driver coordinates were introduced. Native SDK automatic caching, headers, redirects and physical egress remain UNVERIFIED. Official offline downloads are bounded (at most3000tiles or50MB, at most4parallel requests, unique identifying User-Agent); no offline-download feature is enabled here.

Validation: Node24.22.1, 33 targeted cases PASS/0FAIL/0SKIP with `node --experimental-strip-types --test --test-isolation=none` over map provider/component/model/location/contract/presentation tests; full-app TypeScript `node mobile/tezjet-app/node_modules/typescript/bin/tsc --noEmit --project mobile/tezjet-app/tsconfig.json` PASS. Test isolation none avoids a restricted child-process test wrapper and reports actual named cases; it changes no product check. Existing424-suite/Expo exports were not repeated. JS host tests are not physical native rendering. No dependency installation, permissions/plugin activation, native build, prebuild, APK or push.
