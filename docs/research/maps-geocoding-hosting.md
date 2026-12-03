# Free-Tier Mapping, Geocoding, and Next.js Hosting Constraints

Research survey for WattClimb evaluating free, open-source, public-web-safe map renderers, tile providers, place-search autosuggest services, and Next.js Node.js hosting constraints.

---

## Executive Recommendation for WattClimb

| Layer | Recommended Option | Why It Fits WattClimb | Key Caveat |
| :--- | :--- | :--- | :--- |
| **Map Renderer** | **MapLibre GL JS** (`maplibre-gl` + `@vis.gl/react-maplibre`) | Native WebGL vector tiles, GPU `setFeatureState` & `line-gradient` for lag-free Climb / Effort Window elevation-profile hover sync and grade coloring, 3D terrain support | ~296 KB gzipped bundle; must be lazy-loaded via `next/dynamic(..., { ssr: false })` |
| **Basemap Tiles** | **OpenFreeMap** (primary) / **Self-hosted regional PMTiles on Cloudflare R2** (fallback/scale) | Zero API keys, unlimited views, commercial- and donation-compatible, MapLibre auto-attribution; regional `.pmtiles` fits easily inside R2's 10 GB free tier | OpenFreeMap public instance has no SLA; self-hosted planet PMTiles (~110–140 GB) exceeds R2's 10 GB free storage |
| **Place Search / Autosuggest** | **Geoapify** (3,000 req/day, 5 RPS) or **LocationIQ** (5,000 req/day, 2 RPS) | Both explicitly allow client-side live keystroke autosuggest on public web apps with CORS + HTTP Referrer key restrictions | Requires visible attribution (`Powered by Geoapify` or `Search by LocationIQ.com`) + client-side debouncing (~300 ms); **never** use public Nominatim for autocomplete |
| **Next.js Hosting** | **Vercel Hobby** (non-commercial) or **Cloudflare Workers + OpenNext** (commercial-safe) | Vercel Hobby gives native Node.js (2 GB RAM, 300s Fluid Compute maxDuration) for heavy Climb geometry/elevation processing; Cloudflare allows commercial use | Vercel Hobby forbids commercial use (non-perks donation badge is fine); Cloudflare Free's 10 ms CPU & 3 MiB gzip Worker cap can choke heavy Next.js SSR |

---

## 1. Map Renderers: MapLibre GL JS vs. Leaflet

Both libraries depend on browser globals (`window`, `document`) and cannot run during Next.js Server-Side Rendering (SSR). Both must be isolated in `'use client'` modules and imported via `next/dynamic(..., { ssr: false })`.

| Dimension | MapLibre GL JS | Leaflet |
| :--- | :--- | :--- |
| **Core Bundle Size** | ~296.3 KB gzipped (~940+ KB minified) ([Bundlephobia](https://bundlephobia.com/package/maplibre-gl)) | ~41.7 KB gzipped (~145 KB minified) ([Bundlephobia](https://bundlephobia.com/package/leaflet)) |
| **React Wrapper** | `@vis.gl/react-maplibre` (or `react-map-gl/maplibre`) ([docs](https://visgl.github.io/react-maplibre/)) | `react-leaflet` ([docs](https://react-leaflet.js.org/)) |
| **Rendering Pipeline** | WebGL (GPU-accelerated) + Web Worker tile parsing ([MapLibre Docs](https://maplibre.org/maplibre-gl-js/docs/)) | DOM / SVG / 2D HTML5 Canvas ([Leaflet Docs](https://leafletjs.com/)) |
| **Tile Support** | Native Vector Tiles (MVT `.pbf`, PMTiles) + Raster ([MapLibre Style Spec](https://maplibre.org/maplibre-style-spec/)) | Native Raster PNG/JPEG; vector tiles only via plugins (`Leaflet.VectorGrid`), which strain CPU/DOM on dense data |
| **3D Terrain / Pitch / Rotate** | Yes — continuous fractional zoom, pitch, rotation, 3D hillshade/terrain | No — 2D integer/stepped zoom only |
| **Next.js SSR Integration** | `'use client'` + `next/dynamic(..., { ssr: false })`; dynamic import isolates ~296 KB + Web Worker from initial bundle | `'use client'` + `next/dynamic(..., { ssr: false })`; plugins modifying global `L` must also be dynamically imported inside `useEffect` |
| **Elevation-Profile & Climb Hover Sync** | High performance: `GeoJSON` source + `map.setFeatureState()` + `queryRenderedFeatures()` + `line-gradient` update GPU paint properties directly without React re-renders; prebuilt option `@maptoolkit/maplibre-elevation-control` | Viable for single tracks via `L.Polyline` / Canvas or `@raruto/leaflet-elevation` (`followMarker: true`), but imperative plugin lifecycle in React and DOM/SVG overhead degrade when rendering many simultaneous Climbs or dense Effort Window overlays |

### Verdict for WattClimb
**MapLibre GL JS** (`@vis.gl/react-maplibre`) is the stronger fit. WattClimb needs crisp vector basemaps, slope/grade color gradients along a Climb and Effort Window, smooth hover synchronization between the elevation profile chart and the map, and optional 3D terrain context—all of which run on the GPU via `setFeatureState` and `line-gradient` without triggering React reconciliation on every `mousemove` event. Lazy-loading the map via `next/dynamic(..., { ssr: false })` keeps the ~296 KB payload out of non-map routes.

---

## 2. Free Map Tile Sources & Usage Policies

All OpenStreetMap-derived sources legally require visible attribution under the [Open Database License (ODbL)](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines).

| Provider / Source | Tile Type | Free Tier Quota & Rate Limits | Commercial & Donation-Badge Compatibility | Mandatory Attribution | SLA & Reliability |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **OpenFreeMap** ([site](https://openfreemap.org/), [ToS](https://openfreemap.org/tos)) | Vector (OpenMapTiles) | **Unlimited** map views/requests; no API key; offline download caps: max **3,000 tiles**, **50 MB**, **4 parallel requests**, unique `User-Agent` ([ToS](https://openfreemap.org/tos)) | **Commercial use allowed**; funded by voluntary donations (no badge required) | `OpenFreeMap © OpenMapTiles Data from OpenStreetMap` (auto-added by MapLibre) | Best-effort, "as-is", **no SLA**; basemap only (no search/routing) |
| **Protomaps Hosted API** ([API docs](https://docs.protomaps.com/basemaps/api), [pricing/limits](https://protomaps.com/api)) | Vector (MVT `.mvt` / TileJSON / Style JSON) | **~1,000,000 tile requests/month** soft limit (API key required; maintainers contact over-limit sites to migrate to self-hosting) | Free for **non-commercial** only; commercial use requires **GitHub Sponsorship** | `© OpenStreetMap` + Protomaps ([Attribution docs](https://docs.protomaps.com/basemaps/attribution)) | Best-effort demo/community CDN API |
| **Protomaps Self-Hosted PMTiles** ([PMTiles docs](https://docs.protomaps.com/pmtiles/), [R2 pricing](https://developers.cloudflare.com/r2/pricing/)) | Single-file `.pmtiles` via HTTP Range requests | Limited only by host storage/CDN; e.g., **Cloudflare R2 Free Tier**: **10 GB storage/mo**, **10M Class B reads/mo**, **1M Class A writes/mo**, **\$0 egress** | **Commercial & donation-safe** (spec is public domain, tools BSD, styles CC0; ODbL data) | `© OpenStreetMap` + Protomaps | Full self-controlled reliability; full planet (~110–140 GB) exceeds R2 10 GB free cap, **regional extracts fit free tier** |
| **OSM Standard (`tile.openstreetmap.org`)** ([Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/)) | Raster PNG | Light/mapper use only; requires unique `User-Agent`, valid HTTP `Referer`, client caching **>= 7 days**, no bulk/offline prefetch, no `no-cache` | **Not suitable for production/commercial apps**; zero-notice IP/app blocking if traffic impacts mappers | `© OpenStreetMap contributors` + `openstreetmap.org/fixthemap` link recommended | Strictly best-effort, **no SLA** |
| **OpenTopoMap** ([about](https://opentopomap.org/about), [OpenMaps.fr mirror](https://openmaps.fr/)) | Raster (OSM + SRTM contours) | Official server for light non-commercial use only; community mirrors like `tile.openmaps.fr` cap at **500,000 tiles/month** | **Strictly non-commercial**; commercial use requires self-hosting the OpenTopoMap stack | `© OpenStreetMap contributors`, OpenTopoMap (CC-BY-SA), SRTM, plus **host donation link** on community mirrors | Best-effort, **no SLA** |
| **Thunderforest (Hobby Project)** ([pricing](https://www.thunderforest.com/pricing/), [terms](https://www.thunderforest.com/terms/)) | Raster / Vector / Static | **150,000 tile requests/month** (API key required; Static Map and Vector Tile calls count as **10 requests** each) | **Commercial use allowed** within quota; soft overage policy (they contact you to upgrade rather than cutting off) | `Maps © Thunderforest, Data © OpenStreetMap contributors` | Commercial API infrastructure |
| **MapTiler Cloud (Free Plan)** ([pricing](https://www.maptiler.com/cloud/pricing/), [terms](https://docs.maptiler.com/cloud/terms/)) | Vector / Raster / Terrain | **5,000 map sessions** and **100,000 API requests/month** (API key required; service pauses at cap) | **Strictly non-commercial** (testing, R&D, personal only) | Clickable **MapTiler logo** + `© MapTiler © OpenStreetMap contributors` | Commercial platform, non-commercial free tier |

### Tile Source Takeaways
- **Best zero-cost default:** **OpenFreeMap** with MapLibre GL JS (unlimited views, zero API keys, commercial-safe).
- **Best fallback / zero-third-party-dependency path:** **Regional Protomaps `.pmtiles`** hosted on **Cloudflare R2** (free up to 10 GB storage and 10M reads/month with zero egress fees), optionally paired with OpenFreeMap as primary or fallback.
- **Avoid for production basemaps:** `tile.openstreetmap.org` and public `opentopomap.org` (strictly non-commercial, zero-notice blocking).

---

## 3. Geocoding & Place Search Autosuggest

Live keystroke autosuggest on a public web app generates bursty, per-keystroke requests from untrusted browser clients. **Rate limits, CORS, API key protection, and explicit autocomplete policy permissions** determine whether a provider is safe.

| Service | Live Keystroke Autosuggest Allowed on Public Web App? | Free Tier Quota & Rate Limits | API Key & Browser Security (CORS / Referrer Lock) | Commercial Use & Mandatory Attribution |
| :--- | :--- | :--- | :--- | :--- |
| **OSM Nominatim (`nominatim.openstreetmap.org`)** ([Usage Policy](https://operations.osmfoundation.org/policies/nominatim/)) | **NO — Explicitly prohibited.** Sending per-keystroke autocomplete queries violates the policy and triggers blocking. | **Max 1 req/sec** aggregated across the entire app; no heavy uses; requires unique `User-Agent`/`Referer` and caching | N/A (not allowed for autocomplete) | Not allowed for live autocomplete; bulk/production requires self-hosting Nominatim |
| **Photon (`photon.komoot.io`)** ([site](https://photon.komoot.io/), [GitHub](https://github.com/komoot/photon)) | **Discouraged on public demo server.** Software supports search-as-you-type, *but* `photon.komoot.io` is a demo server that throttles/bans heavy traffic without notice. | Informal "please be fair" policy (conventionally ~1 req/sec for polite clients); **unlimited if self-hosted** (OpenSearch/Java) | No API key; public demo has no SLA | OSM attribution (`© OpenStreetMap contributors`). Safe for production autocomplete **only if self-hosted** |
| **OpenRouteService / Pelias** ([restrictions](https://openrouteservice.org/restrictions/), [ToS](https://openrouteservice.org/terms-of-service/)) | **Yes (with backend proxy).** Powered by Pelias `/geocode/autocomplete`, designed for search-as-you-type. | **3,000 requests/day**, **100 requests/minute** (Standard free API key) | CORS enabled (`*`), **but lacks granular browser HTTP-referrer key locking**—exposing the key in client JS risks theft; proxy via Next.js API route (sharing the 3k/day key quota) or self-host Pelias | Free tier for standard/light projects (HeiGIT non-profit); API responses return mandatory attribution URL (`openrouteservice.org/terms-of-service/#attribution-geocode`) + OSM |
| **LocationIQ** ([pricing](https://locationiq.com/pricing), [ToS](https://locationiq.com/tos)) | **Yes.** Dedicated Autocomplete API built for frontend search bars (use ~300 ms debounce). | **5,000 requests/day**, **2 req/sec (RPS)**, **60 req/min** | **CORS enabled + HTTP Referrer / IP key restrictions** in dashboard (safe for direct browser calls) | **Commercial use allowed** on free tier; **requires visible `"Search by LocationIQ.com"` link** + OSM attribution; **48-hour max cache** on free plan |
| **Geoapify** ([pricing](https://www.geoapify.com/pricing/), [ToS](https://www.geoapify.com/terms-and-conditions/)) | **Yes.** Dedicated Address Autocomplete API + official debounced client (`@geoapify/geocoder-autocomplete`). | **3,000 credits/day** (1 autocomplete request = 1 credit), **5 req/sec (RPS)** | **CORS enabled + Allowed HTTP Referrers / Origins** restrictions in dashboard (safe for direct browser calls) | **Commercial use explicitly allowed** on free tier; **requires visible `"Powered by Geoapify"` link** + OSM attribution |

### Geocoding Takeaways
- **Never** wire a keystroke search box to `nominatim.openstreetmap.org` (instant policy violation) or rely on `photon.komoot.io` for public production traffic.
- **Best public-web-safe zero-backend options:** **Geoapify** (5 RPS burst headroom handles typing bursts better, official debounced component) or **LocationIQ** (higher 5,000/day daily cap, stricter 2 RPS cap), both locked down via **HTTP Referrer/Origin allowlists** and debounced at `>= 300 ms` with minimum 3-character query triggers.
- **Zero-quota alternative:** Self-host **Photon** (lightweight prebuilt OSM index) if running a dedicated backend VM/container later.

---

## 4. Free Next.js Hosting Constraints: Vercel Hobby vs. Cloudflare Workers/Pages

WattClimb uses Next.js (App Router / API routes) to query or process Climb geometry and elevation data, making serverless compute limits, payload caps, Node.js compatibility, and commercial rules critical.

| Constraint | Vercel Hobby Plan | Cloudflare Workers / Pages (`@opennextjs/cloudflare`) Free Tier |
| :--- | :--- | :--- |
| **Primary Docs** | [Vercel Limits](https://vercel.com/docs/limits), [Hobby Plan](https://vercel.com/docs/plans/hobby), [Function Duration](https://vercel.com/docs/functions/configuring-functions/duration), [Edge Cache](https://vercel.com/docs/edge-cache), [Terms](https://vercel.com/legal/terms) | [Workers Limits](https://developers.cloudflare.com/workers/platform/limits/), [Pages Limits](https://developers.cloudflare.com/pages/platform/limits/), [Cloudflare Next.js Guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/), [Self-Serve Terms](https://www.cloudflare.com/terms/) |
| **Commercial & Donation-Badge Policy** | **Strictly non-commercial, personal use only** (no ads, paid tiers, client work, or business revenue). Non-transactional donation/tip-jar badges with no paid perks are permitted per Vercel community guidance. | **Commercial use allowed** on Free tier as long as usage stays within technical limits. |
| **Execution Timeout / CPU Limit** | **300s (5 min)** default & max `maxDuration` with **Fluid Compute**; **4 Active CPU-hours/month** (I/O wait excluded from CPU billing) | **10 ms active CPU time per request** (I/O wait excluded, *but* heavy SSR or geometry parsing causes `1102` CPU exceeded errors); **100,000 Worker requests/day** |
| **Memory** | **2 GB RAM / 1 vCPU** default | **128 MB RAM** per V8 isolate |
| **Request & Response Payload** | **4.5 MB** default body limit (HTTP `413` above); inbound up to **20 MiB** beta via `VERCEL_SUPPORT_LARGE_REQUEST_BODY=1` (Node.js 4 GB perf setting, not Edge); streamed responses bypass 4.5 MB response cap | Governed by Cloudflare HTTP body/memory caps (128 MB isolate RAM bounds in-memory JSON/GeoJSON parsing) |
| **Function / Bundle Size** | **250 MB** uncompressed Node.js function bundle | **64 MiB uncompressed / 3 MiB compressed (gzip)** Worker script upload cap on Free tier (tight for full-stack Next.js OpenNext bundles; Cloudflare also notes evaluating `vinext`) |
| **Subrequests & Bandwidth** | **1,000,000 invocations/month**, **100 GB Fast Data Transfer**, **10 GB Fast Origin Transfer**, **1M CDN requests/month** | **50 subrequests per request** on Free tier; **unlimited static asset requests/bandwidth** on Pages (max 20,000 files, 25 MiB/file) |
| **Edge Caching & ISR** | Max cacheable CDN response **10 MB**; max TTL **1 year** (`s-maxage=31536000`); `GET`/`HEAD` only (no `Set-Cookie`/`private`/`no-store`); ISR has no hard storage limit (31-day idle eviction) | Programmable edge caching via Cache API (`caches.default`) + `Cache-Control` headers; cache hits bypass Worker invocation & 10 ms CPU cap |
| **Cron Jobs** | **100 per project**, **15-minute minimum jitter** window | Cron Triggers supported on Workers (subject to 10 ms CPU limit) |
| **Node.js Runtime Compatibility** | **Native Node.js** (full Next.js App Router, Server Actions, ISR, `fs`/streams) | V8 isolates with `unenv` Node.js polyfills (some Node-native packages require adaptation) |

### Hosting Takeaways for WattClimb
- **If non-commercial (or donation-badge only without paid perks):** **Vercel Hobby** is significantly easier and safer for Node.js compute—300s Fluid Compute duration and 2 GB RAM handle Overpass/DEM elevation fetching and Climb/Effort Window spatial filtering without tripping a 10 ms CPU or 3 MiB gzip bundle ceiling. Keep GeoJSON API responses under **4.5 MB** (or stream them) and under **10 MB** if caching via `s-maxage` at the CDN.
- **If commercial features are planned (or to pair with R2 PMTiles):** **Cloudflare Workers + `@opennextjs/cloudflare`** permits commercial use on Free, *provided* heavy spatial/elevation computation is cached aggressively at the edge (or offloaded to client Web Workers / precomputed static chunks) so per-request CPU stays under **10 ms**, memory stays under **128 MB**, subrequests stay under **50**, and the compressed Worker bundle stays under **3 MiB**.
