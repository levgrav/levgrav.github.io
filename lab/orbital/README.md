# Orbital web

Serve the portfolio root with Python 3 (python -m http.server 8000 --bind 127.0.0.1) and open /lab/orbital/. No build, dependencies, account or server storage. Run node test.mjs from this folder with Node 22. The two synthetic CSVs reproduce Android BaselineTest and JplTest using the original reference data.

## Calculations

Ported from [Orbital Android 0.6.2](https://github.com/levgrav/orbital/tree/a5257c14f4d468c522ba34efe0d6d5396b35c28d). core.mjs contains the recurrence engine, time conversion and Chebyshev evaluator. app.mjs handles views, localStorage, canvas cards and one-off iCalendar exports.

Calendar mode interpolates by sidereal year ratio between civil anniversary anchors, using the event zone and Gregorian dates. Browser time-zone histories may vary. A missing clock time means midnight. Results use device time.

Astronomical mode and Space fetch the public Android de440xy.eph on demand (53,438,668 bytes). Levi Eby projected NASA/JPL DE440 coefficients onto the J2000 ecliptic. See [data provenance](https://github.com/levgrav/orbital#data-provenance). Longitude crossings use the Android 0.46-period bracket and millisecond bisection. Dates outside January 1, 1550 through January 20, 2650 UTC or missing brackets use labeled mean periods. Historical Delta T and future leap seconds limit civil-time precision. Space uses projected positions with exaggerated icons and optional schematic distances.

## Browser differences

One browser profile per library. No Android sync or guaranteed offline caching. Calendar exports request a single reminder a day before the event, subject to calendar support. There are no background notifications. Sharing uses the device share sheet where supported and PNG download otherwise. Joint cards group same-day celebrations in the device zone. Browser canvas size limits apply to large groups. No tracking or external APIs.


## Paired release checklist

This initial web port tracks Android v0.6.2. It does not require a new Android build. For every subsequent Orbital feature, implement and release both platforms together.

1. Define the same user-visible behavior and acceptance cases in both repositories. Record platform-specific limits here and in the Android release notes.
2. Implement both versions. Keep de440_reference.csv and orbital040.csv synchronized with Android app/src/test/resources. Add matching synthetic cases for changed behavior and compare results before release.
3. Run Android unit tests and node test.mjs. Exercise both apps with the same fictional events, including 1776, leap days, zones, overlapping celebrations, JPL fallback, progress, maps, cards, reminders and persistence across upgrades.
4. Update the visible reference version, source revision, data credits and both release notes. Review staged files for private data. Coordinate the Android release and Pages deployment in the same release window.
5. Verify the actual installed Android build and anonymous web app on mobile and desktop. Cross-link both release revisions and record any gaps. If either deployment fails, keep the feature open until both are available and verified.
