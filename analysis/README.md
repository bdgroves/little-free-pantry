# December 21, 2026 walking-access model

stop-comparison.csv contains 286 stop records, including both directions. The 15-minute ranking uses 80 meters per minute (1,200 m). Distances include both off-network connectors. added_units columns count 2020 housing units including vacancies. nearest_rotary_m is the modeled network distance to the nearest of the seven pantry sites. The slow column uses 65 m/min. Tract estimates describe the area containing the stop and are independent of the walking model. Income is in 2024 dollars. Tract margins of error are in tract_context.csv, where E is estimate and M is the published 90% margin. The tract poverty percentage divides C17002 categories 2 and 3 by category 1. The zero-vehicle share divides B08201 category 2 by category 1. B19013 is median household income. No effort was made to infer the circumstances of individual residents.

## Reproduction

Use a scratch copy of this project. Work from the analysis directory. The raw files are not distributed here. Acquire these files from the listed publishers using the specified local names.

- blocks.zip — https://www2.census.gov/geo/tiger/TIGER2023/TABBLOCK20/tl_2023_53_tabblock20.zip
- city.zip — https://www2.census.gov/geo/tiger/TIGER2024/PLACE/tl_2024_53_place.zip
- tracts.zip — https://www2.census.gov/geo/tiger/TIGER2024/TRACT/tl_2024_53_tract.zip
- water.zip — https://www2.census.gov/geo/tiger/TIGER2024/AREAWATER/tl_2024_53053_areawater.zip
- c17002.dat, b08201.dat and b19013.dat — https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/data/5YRData/ with the acsdt5y2024- prefix on each remote filename
- transit.zip — https://gtfs.sound.obaweb.org/prod/3_gtfs.zip (Pierce Transit version S1000138v2:S1000139, service period August 30, 2026 through March 27, 2027). Stop records are geographic reference points. Service varies by day and direction.
- wa.osm.pbf — https://download.geofabrik.de/north-america/us/washington.html (Washington extract dated December 21, 2026, replication timestamp 21:22:51 UTC). OSM-derived data © OpenStreetMap contributors, available under https://opendatacommons.org/licenses/odbl/1-0/ . Attribution and source information at https://www.openstreetmap.org/copyright .

Using newer feeds or extracts changes results. Install osmium-tool and Python with numpy, pandas, pyogrio, geopandas, shapely, pyproj, scipy and osmium. Only load locally generated pickle files.

```sh
osmium extract -s simple -b -122.70,47.078,-122.38,47.26 wa.osm.pbf -o local.osm.pbf
python prepare.py
python graph.py
python study.py
python driving.py
python export.py
```

The analysis uses EPSG:32610 meters. Eligible ways include mapped pedestrian paths, steps and many road classes that allow walking. Adjacent ways connect through shared OSM nodes. The network omits freeways, flagged restrictions and some service ways. Mapped sidewalks are incomplete. The model does not certify an accessible or safe route. Each point connects to the nearest vertex of the largest connected component after subdivision into segments of at most 32 m. Seven blocks with connectors across mapped water or motorway lines or over 250 m stay in the population denominator and receive no assigned reach. The 2020 Census internal point is a proxy for all residents of each block. Population changes, large apartment blocks, group quarters, gates and unsurveyed paths can materially affect the counts.

The output screen.csv holds intermediate records. The supplied stop-comparison.csv is a sorted, rounded export with internal node and projected coordinate columns removed. The fixed shortlist takes the highest net gain, breaks ties by stop ID, and skips candidates within 1,250 meters of a previous selection. Scenario gains exclude every block reached by an existing cabinet at the same threshold. Combined totals are unions, never a sum of site totals. Changes to sites or order require updating JS labels, notes and print extents. Validate any new proposal on foot and inventory non-Rotary programs before making placement decisions.

## Local checks

- https://cityoflakewood.us/wp-content/uploads/2026/01/5-YR-2025-29-Consolidated-Plan-FY-2025-AAP-Final-7-1-25.pdf
- https://custer.cloverpark.k12.wa.us/302789_2?articleID=56347
- https://search.wa211.org/search/895f5a8a-e9a9-53fc-ba9f-f814a325e1f7
- https://nourishpc.org/contact-us/

## Earlier addresses

Run earlier.py after study.py to compare the December 2021 flyer with the current map on the same network. It uses the project coordinates for five matching street addresses. The four other reference points come from the Census Geocoder Public_AR_Current benchmark on December 22, 2026. An address match cannot confirm where a cabinet stood or when it operated. The historical footprint and the individual earlier-location scenarios are comparisons of walking access only. The visitor map deliberately excludes unverified earlier locations.

- https://lakewoodrotary.com/wp-content/uploads/2021/12/Little-Free-Pantry-Flyer-12.6.21.pdf
- https://geocoding.geo.census.gov/geocoder/
