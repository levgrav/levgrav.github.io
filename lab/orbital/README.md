# Orbital web

Serve the portfolio root with Python 3 (python -m http.server 8000 --bind 127.0.0.1) and open /lab/orbital/. No build, dependencies, account or server storage. Run node test.mjs from this folder with Node 22. The two synthetic CSVs reproduce Android BaselineTest and JplTest using the original reference data.

## Calculations

Ported from [Orbital Android 0.6.2](https://github.com/levgrav/orbital/tree/a5257c14f4d468c522ba34efe0d6d5396b35c28d). core.mjs contains the recurrence engine, time conversion and Chebyshev evaluator. app.mjs handles views, localStorage, canvas cards and one-off iCalendar exports.

Calendar mode interpolates by sidereal year ratio between civil anniversary anchors, using the event zone and Gregorian dates. Browser time-zone histories may vary. A missing clock time means midnight. Results use device time.

Astronomical mode and Space fetch the public Android de440xy.eph on demand (53,438,668 bytes). Levi Eby projected NASA/JPL DE440 coefficients onto the J2000 ecliptic. See [data provenance](https://github.com/levgrav/orbital#data-provenance). Longitude crossings use the Android 0.46-period bracket and millisecond bisection. Dates outside January 1, 1550 through January 20, 2650 UTC or missing brackets use labeled mean periods. Historical Delta T and future leap seconds limit civil-time precision. Space uses projected positions with exaggerated icons and optional schematic distances.

## Browser differences

One browser profile per library. No Android sync or guaranteed offline caching. Calendar exports request a single reminder a day before the event, subject to calendar support. There are no background notifications. Sharing uses the device share sheet where supported and PNG download otherwise. Joint cards group same-day celebrations in the device zone. Browser canvas size limits apply to large groups. No tracking or external APIs.

