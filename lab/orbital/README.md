# Orbital web

[Open Orbital](https://levgrav.github.io/lab/orbital/) · [Android releases](https://github.com/levgrav/orbital/releases)

**Web v0.8.1** pairs with [Android v0.8.1](https://github.com/levgrav/orbital/releases/tag/v0.8.1). **Choose bodies** lists representative axial tilts from each body's orbit normal. Portraits and cards preserve retrograde angles. **Tilt not shown** marks an upright fallback. Stars depend only on stable body IDs, including the ordered list for a joint card. The physical Space map and date calculations stay unchanged. See the [angles, sources and limits](https://github.com/levgrav/orbital/blob/v0.8.1/README.md#version-081).

**Web v0.8.0** pairs with Android 0.8.0. **Original time zone** opens a separate search field above an alphabetical list. The browser zone is detected locally and highlighted. New events default to that zone. Editing preserves the saved ID, even an older spelling. Type a city, country, state, regional name, abbreviation, GMT or UTC offset, or full zone ID. Arrow keys navigate, Enter selects a focused or unique result, and Escape cancels. Displayed offsets use the original event's rules and fall back to current offsets while the date is incomplete.

**Birthday** and **Anniversary** are the only options. Reading **Other event** treats it as an anniversary without writing to storage. Saving keeps the event's ID, date, time and zone. Before releasing, verify edit, cancel, save and reload with an older library.

The selector follows [NN/g's research](https://www.nngroup.com/articles/time-zone-selectors/). The [Android generator](https://github.com/levgrav/orbital/blob/main/tools/zones.mjs) writes `zone-data.mjs` and Android's matching raw resource from public-domain tzdb names. Regional abbreviations and nearby cities are search hints. Review the representative zone ID and check ambiguous matches. Historical offsets can vary across devices.

**Web v0.7.2** pairs with [Android v0.7.2](https://github.com/levgrav/orbital/releases/tag/v0.7.2). The [security review and plan](https://github.com/levgrav/orbital/blob/v0.7.2/SECURITY.md) covers both clients. Persistence, ephemeris verification and exports have independent modules. The app opens only in a top-level tab. It enforces a same-origin content policy, suppresses referrers and verifies both orbital files by size and SHA-256 before decoding. Use HTTPS or loopback for Web Crypto. If verification fails, retry the download or use Calendar-aligned. The physical view requires verified data.

**Web v0.7.1** pairs with [Android v0.7.1](https://github.com/levgrav/orbital/releases/tag/v0.7.1). Space ranks visible schematic rings by increasing reference orbital period, equivalent to ordering by representative semi-major axis around the Sun. Equal gaps illustrate order only. Ceres is between Mars and Jupiter. Hidden bodies and those outside coverage take no slots. The projected positions, physical orbit paths and progress calculations are unchanged.

**Web v0.7.0** pairs with [Android v0.7.0](https://github.com/levgrav/orbital/tree/v0.7.0) and its [signed prerelease](https://github.com/levgrav/orbital/releases/tag/v0.7.0). Choose bodies starts with just the eight planets, including on upgrades. Select categories or individual bodies and apply, or restore Planets only. The ten additions are Ceres, Pluto, Haumea, Makemake, Eris, 1P/Halley, 2P/Encke, 67P/Churyumov–Gerasimenko, 9P/Tempel 1 and 109P/Swift–Tuttle. The selection persists separately from events and applies to all views, coincident cards and calendar export. Quick filters narrow that selection. Each browser and Android keeps its own data.

**Web v0.6.2-web.3** gives the entry script a versioned URL so browsers fetch the current sharing code even with an older script in cache. Reloading keeps saved events. The link on the card still points to the canonical web address.

**Web v0.6.2-web.2** changes the optional link on single and joint cards to [Orbital Web](https://levgrav.github.io/lab/orbital/). The link stays off by default. Android continues to share its download page.

**Web v0.6.2-web.1** brings the original port into line with [Android v0.6.2](https://github.com/levgrav/orbital/tree/a5257c14f4d468c522ba34efe0d6d5396b35c28d). This web correction leaves that APK unchanged. The same Orbital maintainer owns implementation, testing and release on both platforms. Keep portfolio changes scoped to `lab/orbital/`.

## Run and test

Serve the portfolio root with `python -m http.server 8000 --bind 127.0.0.1` and open `/lab/orbital/`. The app has no build step, external runtime packages, account or server-side event storage.

From this folder, run `node test.mjs` with Node 22 and full ICU. The checks include the 16 Android baseline rows, eight independent JPL reference rows and 496 planetary boundary rows, 760 small-body boundary rows from Android's Kotlin calculators and ten independent small-body references. A browser or JVM with different time-zone rules may disagree on historical offsets. Investigate differences before changing the expected data.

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

- `core.mjs` ports Android's recurrence, time conversion and Chebyshev evaluator. Calendar alignment interpolates between Gregorian anniversary anchors in the event zone using each body's reference period divided by Earth's. February 29 becomes February 28 in common years. A blank time means midnight. Results and coincidences use the device zone. The Compare dialog uses the **same** next calendar Earth ordinal in both models.
- Astronomical results and Space load `de440xy.eph` on demand (53,438,668 bytes, SHA-256 `31d0efabd661f51ef87da8d3600bdd3c7ba95def82dca19c278685c9315f19dd`). Levi Eby projected NASA/JPL DE440 onto the J2000 ecliptic. See [data provenance](https://github.com/levgrav/orbital#data-provenance). The original heliocentric longitude uses planetary system barycenters except Earth's center. The solver brackets within 0.46 periods and bisects to milliseconds. Dates outside 1550-01-01 00:00 through 2650-01-20 00:00 UTC and missing crossings use labeled mean estimates. Historical civil time, Delta T and future leap seconds limit accuracy.
- The ten additions use the same [JPL SBDB periods, Horizons vectors and fixture generator](https://github.com/levgrav/orbital/tree/v0.7.0/tools/ephemeris) as Android. The optional `horizons.eph` (7,811,968 bytes, SHA-256 `5d6bbb3cd53dceb8596d9974cb74407b4f4c7c3d2fda9be262764bf47f679f06`) loads for Space or astronomical results with extras enabled. Calendar alignment scales fixed osculating periods. Astronomical dates use Hermite interpolation of J2000 ecliptic x/y and directed longitude crossings, including retrograde orbits. Pluto uses the system barycenter. These are estimates, particularly for comets. Dwarf planets cover 1601–2499, Halley and Swift–Tuttle 1900–2150, and the other comets 1960–2100 UTC. Outside coverage, count mean periods from the last covered return or the original event. Missing positions and arcs are omitted.
- `model.mjs` groups filtered celebrations by local day. Markers follow Android's event ID color hash, preserve duplicate colors and show three dots plus any remainder. Upcoming and the frequency chart include every repeat from now up to, but excluding, the same local time one calendar year later. Progress uses elapsed time for calendar alignment and angular travel when positions are available.
- `space.mjs` follows `SolarTracks.kt` in both modes. It samples physical tracks, original positions and traveled arcs. The schematic map spaces rings evenly. The distance view uses projected AU. Both enlarge markers. The web map also accepts a custom noon UTC date.
- `saturn.svg` transfers Android's `party_saturn.xml` paths. `art.mjs` translates `PartyArt.kt` and `card.mjs` translates `CardArtwork.kt` into SVG and canvas. Fonts and line breaks vary by platform. The original 1080-pixel card geometry supports up to 17 entries. Sharing always uses the preview canvas. Individual names and the message are editable without modifying events. The optional web app URL travels in accompanying text. A receiving app may discard that text.

## Fixtures

The original `orbital040.csv` and `de440_reference.csv` come from Android's test resources. For `android-boundaries.csv`, take the distinct date, time and zone triples (a dash denotes missing time). Construct a synthetic Android `Event` for each. For both `CalendarAlignedCalculator` and `AstronomicalCalculator(LongitudeReturns(kernel))`, call `Recurrences.progress` at `2026-12-01T16:00:00Z` for every `Planet` in enum order. Record event start, next number and instant, previous instant, fraction, basis and `Recurrences.at(event, planet, 1)` in epoch milliseconds where applicable. Use the original eight indices with DE440 for that file. Repeat for `android-small-boundaries.csv` with the ten extra indices, 38 date/time/zone triples and the Android Horizons reader. These are Kotlin reference outputs. Do not regenerate expected results with the web implementation under test.

## Browser limits and privacy

The existing `orbital.web.v1` library stays local to a browser profile. Other scripts on the same origin can access that storage. Clearing site data removes it. There is no Android sync, guaranteed offline caching, tracking or external calculation API. The app guards against overwriting unreadable records and conflicting changes from another tab. Web Locks serialize cooperating tabs when supported. On older browsers a snapshot comparison detects stale saves but cannot exclude simultaneous writes. Close other editing tabs before making changes. Read-only recovery keeps edits temporary until you reload. The page and ephemeris are static GET requests. No event fields are sent to the server.

Calendar export requests one alert a day before the selected occurrence. Actual delivery depends on the importing calendar. The static web app has no background alarms. If the browser cannot share the file, Share downloads the PNG. Copy the optional link separately when needed. Cancelling or failing an available native share leaves Download PNG as an explicit choice.

## Paired release checklist

1. Agree on one feature version `X.Y.Z` and shared acceptance cases. Implement, test and release every new Orbital feature on **both** platforms. Document any browser or Android capability differences explicitly. Use a separate web revision suffix only for corrections against an already released Android reference.
2. Keep the portable rules and synthetic fixtures synchronized. Compare the actual Kotlin and JavaScript outputs for both methods on every body. Verify both data hashes, stable catalog IDs, default and restored eight-planet selections, category toggles, individual opt-ins, partial coverage and retrograde tracks. Include leap days, gaps and overlaps, first-century dates, 1776, both DE440 boundaries, exact returns and a local day crossing a zone boundary. Check the ephemeris hash.
3. Run the Android unit tests and signed build using the Android release guide. Run both local web tests above. Check content-policy violations, file digests, storage failure and two-tab conflicts. Check both opt-in link states and cancellation without sending to real recipients. Exercise the same fictional cases in the emulator and browser, including saved-data upgrades, calendar overflow, progress, sharing, reminders or calendar exports. Compare screenshots at narrow and desktop widths. Match portrait angles and star fixtures across both clients. Check upright fallbacks, retrograde hats, rings and single and joint card margins. Distinguish scheduled notifications from observed delivery.
4. Increment Android versionCode, match versionName and the web display version, and record the Android source revision, credits, actual test coverage and remaining differences. Set all CSS, entry and nested module query versions to the displayed web version. Test an upgrade with a warm browser cache and existing fictional events. Verify no-reply author and committer identities. Review the staged paths for unrelated changes, personal data and signing material.
5. In the same release window publish the signed Android prerelease and deploy Pages. Link both commits and release notes. Verify the installed emulator build, signing certificate continuity and anonymous APK checksum. Run the live browser check against the normal URL and compare deployed assets to the committed files. Record both results and screenshot locations.
6. If one side fails, keep the feature open and repair that side or revert only the affected deployment. Preserve existing libraries, release assets and unrelated portfolio work.
