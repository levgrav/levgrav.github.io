# Orbital web

[Open Orbital](https://levgrav.github.io/lab/orbital/) · [Android releases](https://github.com/levgrav/orbital/releases)

**Web v0.6.2-web.3** gives the entry script a versioned URL so browsers fetch the current sharing code even with an older script in cache. Reloading keeps saved events. The link on the card still points to the canonical web address.

**Web v0.6.2-web.2** changes the optional link on single and joint cards to [Orbital Web](https://levgrav.github.io/lab/orbital/). The link stays off by default. Android continues to share its download page.

**Web v0.6.2-web.1** brings the original port into line with [Android v0.6.2](https://github.com/levgrav/orbital/tree/a5257c14f4d468c522ba34efe0d6d5396b35c28d). This web correction leaves that APK unchanged. The same Orbital maintainer owns implementation, testing and release on both platforms. Keep portfolio changes scoped to `lab/orbital/`.

## Run and test

Serve the portfolio root with `python -m http.server 8000 --bind 127.0.0.1` and open `/lab/orbital/`. The app has no build step, external runtime packages, account or server-side event storage.

From this folder, run `node test.mjs` with Node 22 and full ICU. The checks include the 16 Android baseline rows, eight independent JPL reference rows and 496 additional rows from Android's Kotlin calculators. A browser or JVM with different time-zone rules may disagree on historical offsets. Investigate differences before changing the expected data.

For the optional end-to-end checks, install Chrome and make `playwright-core@1.56.1` resolvable by Node. For example, in PowerShell, use a temporary directory outside the checkout.

```powershell
$tools = Join-Path $env:TEMP "orbital-browser-tools"
npm.cmd install --prefix $tools --ignore-scripts --no-audit --no-fund playwright-core@1.56.1
$env:NODE_PATH = Join-Path $tools "node_modules"
node test-browser.cjs
node test-browser.cjs --live
```

The first browser run starts a temporary loopback server. The second opens the public Pages URL. Both use isolated Chrome profiles, fictional events, a fixed clock and a temporary screenshot folder. They exercise event CRUD and persistence, first-century months, both methods, repeats and filters, same-color collisions and overflow, large text, map paths and gestures, card selection, all eight PNG exports and calendar export. The test intercepts the operating system share handoff. Verify a real receiving app separately on a test device.

## Calculation and display contracts

- `core.mjs` ports Android's recurrence, time conversion and Chebyshev evaluator. Calendar alignment interpolates between Gregorian anniversary anchors in the event zone using each planet's sidereal period divided by Earth's. February 29 becomes February 28 in common years. A blank time means midnight. Results and coincidences use the device zone. The Compare dialog uses the **same** next calendar Earth ordinal in both models.
- Astronomical results and Space load `de440xy.eph` on demand (53,438,668 bytes, SHA-256 `31d0efabd661f51ef87da8d3600bdd3c7ba95def82dca19c278685c9315f19dd`). Levi Eby projected NASA/JPL DE440 onto the J2000 ecliptic. See [data provenance](https://github.com/levgrav/orbital#data-provenance). The original heliocentric longitude uses planetary system barycenters except Earth's center. The solver brackets within 0.46 periods and bisects to milliseconds. Dates outside 1550-01-01 00:00 through 2650-01-20 00:00 UTC and missing crossings use labeled mean estimates. Historical civil time, Delta T and future leap seconds limit accuracy.
- `model.mjs` groups filtered celebrations by local day. Markers follow Android's event ID color hash, preserve duplicate colors and show three dots plus any remainder. Upcoming and the frequency chart include every repeat from now up to, but excluding, the same local time one calendar year later. Progress uses elapsed time for calendar alignment and angular travel when positions are available.
- `space.mjs` follows `SolarTracks.kt` in both modes. It samples physical tracks, original positions and traveled arcs. The schematic map spaces rings evenly. The distance view uses projected AU. Both enlarge markers. The web map also accepts a custom noon UTC date.
- `saturn.svg` transfers Android's `party_saturn.xml` paths. `art.mjs` translates `PartyArt.kt` and `card.mjs` translates `CardArtwork.kt` into SVG and canvas. Fonts and line breaks vary by platform. The original 1080-pixel card geometry supports up to 17 entries. Sharing always uses the preview canvas. Individual names and the message are editable without modifying events. The optional web app URL travels in accompanying text. A receiving app may discard that text.

## Fixtures

The original `orbital040.csv` and `de440_reference.csv` come from Android's test resources. For `android-boundaries.csv`, take the distinct date, time and zone triples (a dash denotes missing time). Construct a synthetic Android `Event` for each. For both `CalendarAlignedCalculator` and `AstronomicalCalculator(LongitudeReturns(kernel))`, call `Recurrences.progress` at `2026-12-01T16:00:00Z` for every `Planet` in enum order. Record event start, next number and instant, previous instant, fraction, basis and `Recurrences.at(event, planet, 1)` in epoch milliseconds where applicable. These are Kotlin reference outputs. Do not regenerate expected results with the web implementation under test.

## Browser limits and privacy

The existing `orbital.web.v1` library stays local to a browser profile. Other scripts on the same origin can access that storage. Clearing site data removes it. There is no Android sync, guaranteed offline caching, tracking or external calculation API. The app guards against overwriting unreadable records and conflicting changes from another tab. The page and ephemeris are static GET requests. No event fields are sent to the server.

Calendar export requests one alert a day before the selected occurrence. Actual delivery depends on the importing calendar. The static web app has no background alarms. Web Share falls back to a PNG download. Copy the optional link separately when needed.

## Paired release checklist

1. Agree on one feature version `X.Y.Z` and shared acceptance cases. Implement, test and release every new Orbital feature on **both** platforms. Document any browser or Android capability differences explicitly. Use a separate web revision suffix only for corrections against an already released Android reference.
2. Keep the portable rules and synthetic fixtures synchronized. Compare the actual Kotlin and JavaScript outputs for both methods on all eight planets. Include leap days, gaps and overlaps, first-century dates, 1776, both DE440 boundaries, exact returns and a local day crossing a zone boundary. Check the ephemeris hash.
3. Run the Android unit tests and signed build using the Android release guide. Run both local web tests above. Exercise the same fictional cases in the emulator and browser, including saved-data upgrades, calendar overflow, progress, sharing, reminders or calendar exports. Compare screenshots at narrow and desktop widths. Distinguish scheduled notifications from observed delivery.
4. Increment Android versionCode, match versionName and the web display version, and record the Android source revision, credits, actual test coverage and remaining differences. Set the `app.mjs?v=` version in `index.html` to the displayed web version. Test an upgrade with a warm browser cache and existing fictional events. Verify no-reply author and committer identities. Review the staged paths for unrelated changes, personal data and signing material.
5. In the same release window publish the signed Android prerelease and deploy Pages. Link both commits and release notes. Verify the installed emulator build, signing certificate continuity and anonymous APK checksum. Run the live browser check against the normal URL and compare deployed assets to the committed files. Record both results and screenshot locations.
6. If one side fails, keep the feature open and repair that side or revert only the affected deployment. Preserve existing libraries, release assets and unrelated portfolio work.
