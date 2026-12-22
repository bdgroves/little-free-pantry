# Little Free Pantry · Lakewood and Steilacoom

Open index.html, or serve this directory on localhost. The atlas is a static project. The finder, planning analysis and route ordering work without a build, subscription or server. Geolocation normally requires HTTPS or localhost. External directions, Google Fonts, the site footer and alternate Esri tiles use the network.

The [public atlas](https://brooksgroves.com/little-free-pantry/) preserves the twelve project coordinates from the December 2025 map. Do not publish study points as actual locations.

## Views

- Find & give uses Leaflet with a local vector illustration. Numbers 1–7 match the December 2025 map. A–E in the donation view indicate collection sites only. Spanish and Russian controls apply to the finder. The program story, planning and volunteer views are in English. Tap a pantry for walking, driving, transit and a scheduled stop with modeled walking distance. Confirm stops and departures with the provider.
- Walking access uses MapLibre GL with local data and a Leaflet fallback. A–G here are hypothetical expansion areas, separate from the donation list. Select multiple sites to calculate combined reach, or add any of the 286 stop records. Changing the time and pace recomputes the figures. The shortlist stays fixed. Zoom in around closely spaced locations. The two Tillicum symbols are offset for legibility at overview scale.
- Volunteers records checks locally for up to 24 hours and can export a CSV. A new report replaces the previous one. Expiration is enforced when reading records, and the display refreshes every minute. Check status is an observation, never guaranteed inventory. Recheck after loading a delivery. Select stops and an optional first visit. The app enumerates all open paths through the chosen stops and minimizes distance over a directed OSM network. Distances are between road nodes, excluding the trip to the first stop and any return leg. The network respects common access and one-way tags but omits turn restrictions, parking, delays and closures. Use the live driving links for navigation. Long routes are split into legs with up to three waypoints.
- [Downloads](https://brooksgroves.com/little-free-pantry/#resources) includes the five-page Rotary report, print guide, poster, check labels, original map, walking study, stop comparison CSV and standalone atlas. The report compares published addresses. Verify earlier hosts before making any expansion decisions. Regenerate affected downloads alongside changes to the map or analysis.

## Updating the finder

Edit locations in finder.js. Keep stable site numbers. Update the captions, counts, site QR labels and analysis data together. Recheck all addresses and cabinet access with Lakewood Rotary before release. Only use verified photos, access notes and dates in field.js. The existing gallery shows program examples. No arrival photograph has been assigned without a confirmed site match.

## Optional team reports

The default is local only. GitHub Pages cannot run the optional API. For a shared installation, run ops/checks.py using Python 3.11+ with PANTRY_DB set to a writable absolute SQLite file outside the web root and PANTRY_WRITE_KEY set to a long random private value. It listens on localhost port 8032 by default. Proxy GET and POST /checks over HTTPS on the site's origin, with rate limiting. Set checksEndpoint in field.js to the proxied path. Never store the actual key in site files. Limit access to the team key and rotate it if lost. The key stays in the volunteer input for that page session. Recent site states and times are public to visitors in shared mode. The API stores no names, geolocation, free text or photos. Use a dedicated origin and only trusted page scripts for shared deployments.

Deep links use #site-1 to #site-7 and #check-1 to #check-7. After deployment, verify a check from a second browser before printing labels. Run python ops/labels.py with the verified full HTTPS page address to create a sheet of seven cabinet codes. The campaign poster sends readers to the existing public project page. It is separate from the check-in labels.

## Data and credits

See analysis/README.md for sources and reproduction. The original PDF by Brooks Groves is in assets. Program content © Rotary Club of Lakewood. Map data © OpenStreetMap contributors under ODbL 1.0, US Census Bureau and Pierce Transit. Esri basemap providers are credited on the map. Leaflet 1.9.4 and MapLibre GL JS 5.6.2 licenses are under vendor. Details at https://www.openstreetmap.org/copyright and https://lakewoodrotary.com/little-free-pantry-initiative/.
