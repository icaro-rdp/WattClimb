# Survey of Global Climb and Elevation Data Sources

**Issue:** [#2 — Survey global climb and elevation data sources](https://github.com/icaro-rdp/WattClimb/issues/2)  
**Scope:** Evaluate open road-network sources, Digital Elevation Model (DEM) services, existing climb catalogs, and the Strava API to determine whether global on-the-fly **Climb** extraction is feasible for WattClimb as a free, no-auth public web app versus regional or hybrid pre-extraction caching.

---

## Executive Summary

**Global on-the-fly Climb extraction across 5–100 km search radii is infeasible on free public APIs for a production, no-auth public web app**, though a **hybrid pre-extracted static architecture** makes regional-to-global coverage cheap and fast to serve without authentication.

Key findings:

1. **OpenStreetMap + Overpass API (`overpass-api.de`) cannot back a public app or 25–100 km queries on the fly.** Public Overpass instances enforce slot-based per-IP rate limiting (typically 2 slots, 15 s queue wait before HTTP `429`), default limits of `180 s` timeout and `512 MiB` RAM, and a fair-use policy (~100 queries / ~10 MB per day for automated tools; ~10,000 queries / ~1 GB per day for ad-hoc manual use) that explicitly forbids powering public web/mobile apps. Querying all cyclable `highway` ways across a 50–100 km radius (~7,850–31,416 km²) routinely hits `maxsize` or `timeout` limits.
2. **AWS Terrain Tiles (Mapzen Terrarium PNG) and Copernicus DEM GLO-30 are the strongest open elevation foundations.** `elevation-tiles-prod` serves CORS-enabled, unauthenticated 256×256 RGB PNG elevation tiles (`z0–z15`) directly over HTTPS from S3, making browser-side elevation sampling free and keyless. For offline batch extraction, **Copernicus DEM GLO-30** (~30 m DSM, <4 m vertical LE90) on AWS Open Data (`s3://copernicus-dem-30m`) provides higher vertical fidelity than SRTM (~30 m, <16 m spec, 60°N–56°S only). Public point-lookup REST APIs (`api.opentopodata.org`, `api.open-elevation.com`, `valhalla1.openstreetmap.de`, `brouter.de`, `api.open-meteo.com`) are either too heavily throttled (e.g., 1 req/s, 100 pts/req), non-commercial-only, or forbid production scraping.
3. **No global open cycling Climb catalog exists.** OpenStreetMap has no native cycling climb object (`mountain_pass=yes` and `natural=saddle` mark summit/col nodes only; `incline=*` is too sparse to compute elevation profiles). Dedicated cycling climb sites (`climbfinder.com`, `climbbybike.com`, `pjammcycling.com`, `cyclingcols.com`) are proprietary databases without public APIs or open licenses, while "OpenClimb" and "ClimbFinder.net" refer to rock-climbing crags.
4. **The Strava API cannot be used for public no-auth Climb discovery or caching.** Every endpoint requires per-user OAuth 2.0 authentication; `GET /segments/explore` returns at most 10 segments per bounding box and is restricted to approved Extended Access applications; rate limits start at 100 read / 200 overall requests per 15 min (1,000 read / 2,000 overall per day); and the Strava API Agreement imposes a **7-day maximum cache TTL** and prohibits redistributing or displaying Strava Data to third parties or unauthenticated users.

**Recommended path:** Pre-extract **Climbs** offline from Geofabrik `.osm.pbf` regional extracts (or `planet-latest.osm.pbf`, ~88–89 GB) paired with **Copernicus DEM GLO-30** (or NASADEM/Terrarium), apply noise-filtered monotonic ascent segmentation, and publish static chunked spatial datasets (e.g., GeoParquet / FlatGeobuf / PMTiles + JSON profiles) behind a free/low-cost CDN. Launch regionally (e.g., major cycling regions) and expand coverage incrementally without needing user authentication or heavy runtime servers.

---

## 1. OpenStreetMap & Overpass API (Road Geometry, `surface`, `highway`, `incline`)

### 1.1 Data Model & Relevant Tags

OpenStreetMap (OSM) data is licensed under the **Open Database Licence (ODbL)** ([OSM Wiki: Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API)). Extracting cycling **Climbs** requires filtering linear `way` elements and joining node coordinates with external DEMs:

| OSM Key | Role for WattClimb | Practical Coverage & Caveats | Source |
| :--- | :--- | :--- | :--- |
| `highway=*` | Identifies road/path class (`primary`, `secondary`, `tertiary`, `unclassified`, `residential`, `service`, `track`, `cycleway`, `path`) | Near-complete global road network; must filter out non-cyclable classes (`motorway`, `trunk` where prohibited, `footway`, `steps`) and respect `bicycle=no` / `access=private`. | [OSM Wiki: Key:highway](https://wiki.openstreetmap.org/wiki/Key:highway) |
| `surface=*` | Distinguishes paved (`asphalt`, `concrete`, `paved`, `paving_stones`, `cobblestone`, `setts`) vs unpaved (`compacted`, `gravel`, `dirt`, `ground`) | **Optional tag with uneven regional coverage** (high in Western Europe, sparse in rural areas globally). Major classified roads often omit explicit `surface`; `track`/`path` ways require explicit `surface` or `tracktype`/`smoothness` checks. | [OSM Wiki: Key:surface](https://wiki.openstreetmap.org/wiki/Key:surface), [Taginfo](https://taginfo.openstreetmap.org/) |
| `smoothness=*` | Pavement quality (`excellent`, `good`, `intermediate`, `bad`, `horrible`) | Useful secondary filter for road vs gravel/MTB **Rider Profile** surface preferences; sparser than `surface`. | [OSM Wiki: Key:smoothness](https://wiki.openstreetmap.org/wiki/Key:smoothness) |
| `incline=*` | Explicit gradient (`10%`, `5°`, `up`, `down`) | **Very low global coverage on road highways**; Taginfo shows most usage concentrates on `highway=steps`, ramps, and isolated steep signs. Cannot replace DEM-derived elevation profiles. | [OSM Wiki: Key:incline](https://wiki.openstreetmap.org/wiki/Key:incline), [Taginfo](https://taginfo.openstreetmap.org/) |
| `mountain_pass=yes` / `natural=saddle` | Summit crest on a road (`mountain_pass=yes`) or terrain col (`natural=saddle`) | Point nodes only (often tagged with `name=*` and `ele=*`). Useful for naming/labeling extracted **Climbs**, not for defining full geometry. | [OSM Wiki: mountain_pass](https://wiki.openstreetmap.org/wiki/Tag:mountain_pass=yes), [OSM Wiki: saddle](https://wiki.openstreetmap.org/wiki/Tag:natural=saddle) |

### 1.2 Overpass API Limits, Fair-Use Policy & Latency (5–100 km Radii)

The primary public Overpass API instance (`https://overpass-api.de/api/interpreter`, operated by FOSSGIS e.V. on donated hardware) enforces strict resource and policy limits ([OSM Wiki: Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API), [Overpass Status](https://overpass-api.de/api/status)):

- **Default execution limits:** `[timeout:180]` (180 seconds max query runtime) and `[maxsize:536870912]` (512 MiB max RAM allocation per query). Exceeding either aborts the query with a runtime error.
- **Slot-based rate limiting:** Clients are tracked by IPv4 address (or IPv6 `/64` prefix) and allocated execution slots (typically `Rate limit: 2` concurrent slots, inspectable at `https://overpass-api.de/api/status`). After a query finishes, the slot enters a cool-down proportional to execution time and server load. Incoming requests wait up to **15 seconds** for an open slot before failing with **HTTP `429 Too Many Requests`** (`rate_limited`).
- **Fair-use ceiling & Terms:**
  - Ad-hoc/manual exploration: keep below **~10,000 queries/day** and **~1 GB/day**.
  - Regular/automated scripts: keep below **~100 queries/day** and **~10 MB/day**.
  - **Prohibited uses:** Commercial use, stitching bounding boxes to scrape regions, and **using public Overpass instances as the live backend of a public web or mobile application**.

**Feasibility across 5–100 km radii:**

| Search Radius | Search Area ($\pi r^2$) | Overpass Behavior for All Cyclable `highway` Ways (`out geom`) | Feasibility on Public Overpass |
| :--- | :--- | :--- | :--- |
| **5 km** | ~78.5 km² | Returns ~1–5 MB JSON in ~1–5 s in suburban/mountain terrain (higher in dense megacities). | Technically fast for single ad-hoc queries, **but violates fair-use if served to public app users**. |
| **15–25 km** | ~707–1,963 km² | Returns ~10–40+ MB JSON; `around` proximity filters degrade sharply; latency 10–60+ s under load. | Unreliable under multi-user traffic; quickly exhausts slots and triggers `429` / cool-down penalties. |
| **50–100 km** | ~7,854–31,416 km² | 100×–400× the area of a 5 km query; matches hundreds of thousands to millions of nodes/ways; frequently hits `maxsize:512 MiB` or `timeout:180 s`. | **Infeasible.** Fails with memory/timeout errors or massive multi-tens-of-MB client payloads. |

### 1.3 Bulk Offline OSM Alternatives

For 50–100 km spatial queries or global processing, OSM recommends downloading **PBF (Protocolbuffer Binary Format)** extracts rather than hitting Overpass ([Geofabrik Downloads](https://download.geofabrik.de/)):

- **Full Planet (`planet-latest.osm.pbf`):** ~**88–89 GB** (2025–2026).
- **Geofabrik Regional Extracts (examples):** Great Britain ~2.1 GB, Scotland ~315 MB, Greater London ~125 MB, Greater Manchester ~50 MB.
- **Local Tooling:** `osmium-tool` (C++ CLI to filter tags such as `highway=*` and clip polygons in seconds/minutes) and `osm2pgsql` + PostGIS (`ST_DWithin` / spatial indexing) enable unconstrained offline **Climb** extraction.

---

## 2. Open DEM Elevation Sources

Because OSM `incline=*` tags cover only a tiny fraction of roads, elevation profiles must be sampled from Digital Elevation Models (DEMs) or Digital Surface Models (DSMs). Note a critical distinction for cycling: **DSMs** (Copernicus DEM, SRTM) measure the top of tree canopies and buildings, whereas **bare-earth DTMs** (like USGS 3DEP or LiDAR) measure ground height. Under dense forest canopies or steep canyon switchbacks, DSM artifacts and horizontal grid quantization introduce synthetic micro-dips and spikes that must be smoothed before testing monotonic non-decreasing **Climb** continuity.

### 2.1 Comparison Matrix

| Source / Service | Underlying DEM | Resolution | Vertical Accuracy | Coverage | Auth / Commercial License | Public API Limits | Latency & Format | Self-Host Option |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Copernicus DEM GLO-30** ([AWS Open Data](https://registry.opendata.aws/copernicus-dem)) | TanDEM-X DSM (water-flattened) | ~30 m (1") | <4 m LE90 abs. (<6 m CE90 horiz.) | Global (minor restricted-country exclusions) | No auth on S3; free commercial & open use (EU/ESA/Airbus attribution; [DOI](https://doi.org/10.5270/ESA-c5d3d65)) | S3 open-data bucket (`s3://copernicus-dem-30m`, `eu-central-1`); no API key | Cloud Optimized GeoTIFF (COG) via HTTP range requests / S3 | Download COGs locally or mirror to own S3/R2 |
| **Copernicus DEM GLO-90** ([AWS Open Data](https://registry.opendata.aws/copernicus-dem)) | TanDEM-X DSM | ~90 m (3") | <4 m LE90 abs. | 100% Global | Same as GLO-30 | `s3://copernicus-dem-90m` (`eu-central-1`) | COG (lighter global footprint) | Download COGs locally |
| **SRTM v3 / NASADEM** ([NASA / OpenTopography](https://www.opentopography.org/)) | Space Shuttle Radar + ICESat GLAS (NASADEM) | ~30 m (1") / ~90 m (3") | <16 m spec (typically 5.6–12+ m RMSE; improved in NASADEM) | 60°N to 56°S (~80% landmass; excludes high latitudes) | Public domain (US Govt); NASA Earthdata login for some bulk portals, open mirrors available | Bulk file download (`.hgt` / GeoTIFF) | 1°×1° `.hgt` tiles | Native local raster files |
| **AWS Terrain Tiles / Terrarium** ([Registry](https://registry.opendata.aws/terrain-tiles)) | Composite: 3DEP (10m/3m US), SRTM (30m), GMTED2010, ETOPO1 | Variable by region (~3–30 m mid-lat, coarser >60°N) | Inherits source DEM (3DEP best; SRTM elsewhere) | Global (`z0–z15`) | **No auth**; open AWS dataset; requires source attribution ([Joerd guide](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)) | Standard S3 HTTP; no fixed quota, subject to S3 `503 Slow Down` on extreme per-prefix bursts | ~100+ ms cold S3 (`us-east-1`), faster via CDN; **256×256 RGB PNG** (`CORS` enabled) | Mirror `s3://elevation-tiles-prod` or CDN proxy |
| **OpenTopoData** ([opentopodata.org](https://www.opentopodata.org/)) | Configurable (SRTM 30m/90m, EU-DEM 25m, ASTER, NED, etc.) | Depends on dataset (25–90 m) | Depends on dataset | Global (depends on chosen dataset) | Public API keyless; open-source (MIT) | **100 locations/req, 1 req/s, 1,000 req/day per IP** | ~100–500+ ms queued; JSON REST (`lat,lon\|...` or polyline) | **Yes (Docker)**; removes all rate/location limits |
| **Open-Elevation** ([open-elevation.com](https://open-elevation.com/)) | SRTM (~30 m / 90 m depending on host config) | ~30–90 m | SRTM-grade | ~60°N–56°S | Free tier very limited (~500–1,000 coords/month); paid tiers above | Strict monthly coordinate cap on hosted free tier | Variable; JSON POST/GET | **Yes (Docker, GPLv2)**; unlimited locally |
| **Open-Meteo Elevation** ([Docs](https://open-meteo.com/en/docs/elevation-api)) | Copernicus DEM GLO-90 (2021) | ~90 m (3") | <4 m LE90 | 100% Global | Keyless for **non-commercial only** (CC BY 4.0); paid key (`customer-api.open-meteo.com`) for commercial apps | **10,000 req/day, 5,000/hr, 600/min** per IP; up to ~100 coords/req | **<10–100 ms** (NVMe columnar); JSON | **Yes (AGPLv3)** |
| **Valhalla `/height`** ([API Reference](https://valhalla.github.io/valhalla/api/elevation/api-reference)) | Tilezen/Joerd tiles (SRTM 1" ~30 m + ASTER/GMTED polar) | ~30 m mid-lat | SRTM-grade | Global | FOSSGIS demo (`valhalla1.openstreetmap.de`) keyless for testing only; **not for production** | Strict fair-use (~1 req/s range, throttled under load) | ~50–500+ ms; accepts `shape` or `encoded_polyline`, `resample_distance` | **Yes (Docker)** via `valhalla_build_tiles` |
| **BRouter Elevation** ([brouter.de](https://brouter.de/)) | CGIAR SRTM 90 m V4.1 + Sonny LiDAR (>60°N) | 90 m global, LiDAR >60°N | Filtered via BRouter "filtered ascend" algorithm | Global | Free community server (`brouter.de/brouter`); **no mass scraping** | **60 s timeout** (~50 km max routing span on public server) | Hundreds of ms to seconds; baked into **5°×5° `.rd5` binary tiles** | **Yes (Docker / Java)** + weekly `.rd5` downloads |

### 2.2 Detailed Notes on Top Elevation Candidates

#### AWS Terrain Tiles (Mapzen Terrarium PNG) — Best for Client-Side Browser Lookups
- **URL pattern:** `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png` (EU bucket: `s3://elevation-tiles-prod-eu/`).
- **Decoding formula** (24-bit fixed point across 8-bit `R, G, B` channels of a `256×256` PNG):
  $$\text{Elevation (m)} = \left(R \times 256 + G + \frac{B}{256}\right) - 32768$$
- **Browser suitability:** CORS headers are enabled on `elevation-tiles-prod`, allowing browsers to decode pixel heights directly in `<canvas>` / Web Worker without any backend server or API key. At zoom `z14`, one tile covers ~2.4 km × 2.4 km at 45° latitude (~9.5 m/pixel ground sampling); at `z15`, ~1.2 km × 1.2 km (~4.8 m/pixel, oversampled from underlying 10–30 m DEM).
- **Caveat:** Because `z15` oversamples 30 m SRTM outside the US, querying raw pixel values along winding roads introduces staircase quantization noise; road elevations require distance-weighted bilinear interpolation + smoothing (e.g., hysteresis or Savitzky–Golay filtering) before detecting monotonic **Climbs**.

#### Copernicus DEM GLO-30 — Best for Offline Batch Extraction
- Derived from TanDEM-X radar interferometry and hosted as Cloud Optimized GeoTIFFs on AWS (`s3://copernicus-dem-30m`, `eu-central-1`).
- Significantly cleaner vertical accuracy (<4 m LE90) and polar coverage than legacy SRTM (<16 m spec, 60°N–56°S cutoff), with explicit commercial-friendly open licensing.
- Because it is a DSM (includes forest canopy height), steep forested climbs can show minor local undulations where road clearings meet canopy edges; pairing it with a minimum descent tolerance (e.g., ignoring ≤3–5 m vertical dips) or hysteresis threshold prevents artificial climb splitting.

#### Public Elevation REST APIs (`OpenTopoData`, `Open-Elevation`, `Open-Meteo`, `Valhalla`, `BRouter`)
- **None of the hosted public REST instances can power a public multi-user app on the fly.** Extracting climbs across even a single 25 km radius road network requires sampling tens of thousands of vertices (thousands of `OpenTopoData` 100-point calls at 1 req/s = hours per search).
- **Self-hosted advantage:** Both `OpenTopoData` and `Valhalla` (`/height` with `resample_distance` and `range=true`) work well inside an offline batch pipeline or private backend, while `BRouter`'s `.rd5` format already implements cycling-tuned climb noise filtering ("filtered ascend").

---

## 3. Existing Open Climb Catalogs & Datasets

A thorough survey confirms **there is no existing global, open-licensed cycling Climb catalog** with pre-segmented geometries, elevation profiles, and surface types:

1. **OpenStreetMap:** Contains **no native cycling climb entity**.
   - `mountain_pass=yes` and `natural=saddle` mark only single summit/col nodes ([OSM Wiki](https://wiki.openstreetmap.org/wiki/Tag:mountain_pass=yes)).
   - `route=bicycle` relations represent long-distance touring/numbered cycle networks, not monotonic training **Climbs**.
   - `incline=*` is sparsely mapped and applies only to short road segments or steps.
2. **Naming collisions ("OpenClimb" / "ClimbFinder"):**
   - **OpenClimbing / ClimbFinder (`climbfinder.net`)** are **rock-climbing and bouldering** crag databases (`sport=climbing`, `natural=cliff` in OSM), not road cycling catalogs.
3. **Proprietary cycling climb databases:**
   - **Climbfinder (`climbfinder.com`)**, **ClimbByBike (`climbbybike.com`)**, **PJAMM Cycling (`pjammcycling.com`)**, and **CyclingCols (`cyclingcols.com`)** curate named European and global climbs with difficulty scores (e.g., PJAMM PDI).
   - **Licensing & Access:** None offer a public open-data API or permissive open license (CC0/CC-BY/ODbL). Their profiles, metrics, and descriptions are protected by copyright/database rights, and their Terms of Service prohibit automated scraping or mass redistribution.
4. **Academic / niche datasets:**
   - Isolated datasets exist (e.g., pro cycling race course GPX/topography collections on Figshare), but they cover specific race courses rather than local training climbs worldwide.

**Implication:** WattClimb must generate its **Climb** dataset from primary open road geometry (OSM) + open elevation rasters (Copernicus DEM / NASADEM / Terrarium).

---

## 4. Official Strava API Documentation & Compliance Rules

Using Strava as a global or regional climb source is **incompatible** with a free, no-auth public web app under Strava's official technical limits and legal terms ([Strava API Reference](https://developers.strava.com/docs/reference/), [Strava Rate Limits](https://developers.strava.com/docs/rate-limits), [Strava Legal / API Agreement](https://www.strava.com/legal/api)):

| Constraint Area | Official Documented Rule | Impact on WattClimb |
| :--- | :--- | :--- |
| **Authentication (OAuth 2.0)** | All Strava API v3 requests require a valid `Authorization: Bearer {access_token}` obtained via explicit user OAuth 2.0 consent. | **Blocks "no-auth" requirement.** Unauthenticated public visitors cannot trigger Strava segment queries without signing in with a personal Strava account (or violating single-token sharing rules). |
| **`GET /segments/explore` Limits** | Accepts a `bounds` box (`[sw_lat, sw_lng, ne_lat, ne_lng]`), `activity_type` (`riding`/`running`), and `min_cat`/`max_cat` (`0–5`). **Returns at most the top 10 segments** per bounding box, and **access is restricted to approved Extended Access applications** (Standard-tier apps are blocked from broad geographic segment exploration). | Returns only popular top-10 segments (missing quieter local training **Climbs**, short repeats, and gravel climbs) and is unavailable without Strava Extended Access approval. |
| **Application Rate Limits** | Enforced per application across 15-minute and daily windows, split into **Overall** and **Read (non-upload)** buckets (`X-RateLimit-Limit`, `X-RateLimit-Usage`). Default Standard limits start at **200 overall / 100 read per 15 min** and **2,000 overall / 1,000 read per day** (approved/upgraded tiers scale higher, e.g., 400–600 / 15 min and 4,000–6,000 / day). Exceeding caps returns HTTP `429`. | Even a modest public user base searching bounding boxes exhausts 1,000–2,000 daily read calls rapidly; tile-sweeping to pre-populate a climb catalog is impossible within rate limits and prohibited. |
| **7-Day Cache Limit** | Under the Strava API Agreement, raw Strava Data (segments, leaderboards, activity payloads) **may not be cached for longer than 7 days** and must be purged immediately if deleted or upon athlete deauthorization. | Prevents building a persistent regional or global **Climb** index from Strava segments. |
| **Redistribution & Display Restrictions** | Developers **may not redistribute or display Strava Data to third parties or to any user other than the authenticated Strava user** who owns or consented to that data, nor use Strava Data to train AI/ML models or replicate core Strava product loops. | **Strictly prohibits** caching Strava segments on a backend and serving them to public, unauthenticated WattClimb users. |

**Compliance conclusion:** WattClimb must **not** depend on Strava for Climb discovery or storage. (If optional Strava integration were ever added later, it could only read an individual signed-in rider's own activities/profile strictly within OAuth and 7-day cache limits—never populate a shared Climb database.)

---

## 5. Feasibility Analysis: On-the-Fly Global vs. Regional / Hybrid Pre-Extraction

| Architecture | Global Coverage? | Free / No-Auth Public App? | Latency (5–100 km radius) | Bottlenecks & Risks | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A. Pure On-the-Fly Client-Side** *(Browser -> Public Overpass + AWS Terrarium PNG)* | Theoretically yes | **Violates Overpass Fair-Use** | 5 km: ~2–6 s<br>25–100 km: **Fails / >60–180 s** | Public Overpass forbids production app backends; `429` throttling; 50–100 km queries hit `512 MiB` / `180 s` caps and transfer tens of MBs to browsers. | **Not viable** for production or ≥15 km radii. |
| **B. Self-Hosted On-the-Fly Backend** *(Own Overpass/PostGIS + OpenTopoData/Valhalla)* | Possible with large infra (~100+ GB disk/RAM) | Yes (user sees no auth) | 5 km: ~0.5–2 s<br>100 km: ~5–20+ s | Requires paid always-on compute/RAM server (not free static hosting); traversing road graphs + sampling thousands of elevation points per search wastes redundant CPU. | **Over-engineered & costly** for static road topology. |
| **C. Hybrid: Offline Pre-Extraction + Static CDN** *(Geofabrik PBF + Copernicus GLO-30 -> Static Spatial Chunks)* | **Yes** (roll out regionally -> global incrementally) | **Yes** (100% static files, zero auth, free/near-zero egress on CDN/R2) | **<50–200 ms** for 5–100 km queries (fetch pre-indexed spatial tiles/chunks) | Requires offline ETL pipeline (`osmium` + DEM sampler + climb segmentation) and periodic refresh (e.g., monthly/quarterly); client/browser never touches Overpass. | **Recommended.** Solves 5–100 km latency, rate limits, and surface/elevation filtering cleanly. |

### Why Hybrid Pre-Extraction Fits WattClimb's Domain Model

1. **Monotonic Climb segmentation is deterministic and static:** Road networks and terrain change slowly. Pre-computing **Climbs** offline lets WattClimb run careful **Effort Window** / cadence / power math on clean, smoothed, noise-filtered elevation profiles (`Copernicus DEM GLO-30` + optional high-res national LiDAR) without runtime DEM sampling bottlenecks.
2. **Compact storage footprint:** Filtering `planet-latest.osm.pbf` (~88–89 GB) down to cyclable roads with meaningful continuous ascent eliminates >95% of OSM nodes (buildings, POIs, flat urban grids). Regional **Climb** packs (e.g., Northern Italy / Alps, Pyrenees, UK, California) fit in tens to hundreds of megabytes as spatial vector tiles (PMTiles), FlatGeobuf, or GeoParquet/JSON chunks indexed by geohash/H3/z8–z10 tile.
3. **Optional localized fallback:** If a user searches an uncovered region before global rollout finishes, a clearly rate-limited/opt-in client-side fallback (e.g., loading a small 5 km bbox from a dedicated or user-configured Overpass endpoint + AWS Terrarium PNGs) can bridge gaps without burdening core infrastructure.

---

## Primary Sources Cited

- **OpenStreetMap Overpass API Wiki & Status:** <https://wiki.openstreetmap.org/wiki/Overpass_API> · <https://overpass-api.de/api/status>
- **OpenStreetMap Tagging & Statistics:** <https://wiki.openstreetmap.org/wiki/Key:highway> · <https://wiki.openstreetmap.org/wiki/Key:surface> · <https://wiki.openstreetmap.org/wiki/Key:incline> · <https://wiki.openstreetmap.org/wiki/Tag:mountain_pass=yes> · <https://wiki.openstreetmap.org/wiki/Tag:natural=saddle> · <https://taginfo.openstreetmap.org/>
- **Geofabrik OSM Extracts:** <https://download.geofabrik.de/>
- **Copernicus DEM (GLO-30 / GLO-90) on AWS Open Data:** <https://registry.opendata.aws/copernicus-dem> · <https://doi.org/10.5270/ESA-c5d3d65>
- **AWS Terrain Tiles / Mapzen Terrarium:** <https://registry.opendata.aws/terrain-tiles> · `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png` · <https://github.com/tilezen/joerd/blob/master/docs/attribution.md>
- **OpenTopoData & Open-Elevation:** <https://www.opentopodata.org/> · <https://open-elevation.com/>
- **Open-Meteo Elevation API:** <https://open-meteo.com/en/docs/elevation-api>
- **Valhalla Elevation API & BRouter:** <https://valhalla.github.io/valhalla/api/elevation/api-reference> · <https://brouter.de/>
- **Strava Developer Documentation & Legal Agreement:** <https://developers.strava.com/docs/reference/> · <https://developers.strava.com/docs/rate-limits> · <https://www.strava.com/legal/api>
