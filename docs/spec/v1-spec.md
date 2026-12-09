# WattClimb v1 — Consolidated Product & Architecture Specification

**Status:** Build-ready (Phase 1 Wayfinder complete)  
**Domain Glossary:** [CONTEXT.md](../../CONTEXT.md)  
**Architecture Decision Records:**
- [ADR-0001: Static Spatial Climb Chunks & Client-Side Web Worker Evaluation](../adr/0001-static-spatial-climb-chunks-and-client-worker.md)
- [ADR-0002: Supabase Auth, DB Tester Gate, and Dual Rider Profile Persistence](../adr/0002-supabase-auth-tester-gate-and-profile-sync.md)

**Primary Research & Wayfinder Tickets:** Issues `#1`–`#10`, `#12` (prototype preserved on local branch `prototype/issue-10-physics-engine`).

---

## 1. Overview, Scope & Domain Glossary

WattClimb is an effort-based and attribute-filtered cycling climb discovery web app matching local climbs to a rider's physiological profile and structured workout targets.

- **Geographic scope (v1):** **Europe** (`~250–600 MB` static chunks). Browser geolocation or searches outside Europe display a non-blocking `CoverageBanner` (*"WattClimb currently covers Europe — worldwide coverage is in progress"*) with 1-click quick-jump chips to European areas.
- **Viewport scope (v1):** **Desktop-only** split-pane workspace (`SearchSidebar` + full-bleed `ClimbMapCanvas` + bottom-centered `FloatingGlassDock`).
- **Visual & i18n posture:** **Dark-mode-first** macOS glass aesthetic with Light/Dark toggle; bilingual **Italian (`it`) & English (`en`)** auto-detected from browser locale and switchable in Settings.
- **Hosting & cost target:** **\$0/month** — **Vercel Hobby** (Next.js App Router, non-commercial + optional Buy Me a Coffee link) + **Cloudflare R2** (10 GB free storage, 10M reads/mo, \$0 egress) + **Supabase Free** (EU region `eu-central-1`, 50k MAU, 500 MB DB).
- **Rollout posture:** Local-first development (`next dev` + local Northern Italy pilot chunks) → Phase 1 friends/tester closed beta (`ACCESS_MODE=friends_only`) → open public guest mode (`ACCESS_MODE=public`).
- **Canonical domain terms ([CONTEXT.md](../../CONTEXT.md)):** **Rider Profile**, **Gearing Setup**, **Climb**, **Target Effort**, **Effort Window**, **Match Score**.

---

## 2. Spatial Chunk Contract & Storage

- **Grid & deduplication:** `0.5° × 0.5°` cells (`chunks/{latIdx}_{lonIdx}.json.gz`). Each **Climb** is assigned to **exactly one cell** by its base (start) coordinate.
- **Search radius:** `5 / 10 / 25 / 50 / 100 km` (default `25 km`, max **`100 km`**; riders move the map/search center to explore further), matched against Climb base coordinates.
- **Top-level `manifest.json`:** Lists `schemaVersion`, active `buildId` / prefix, `generatedAt`, Europe bounding polygon/boxes, and the array/map of covered cell keys (`{latIdx}_{lonIdx}`) + climb counts. Served with `Cache-Control: public, max-age=300`.
- **Immutable versioned chunks:** Published under `v1/<buildId>/chunks/{latIdx}_{lonIdx}.json.gz` with `Cache-Control: public, max-age=31536000, immutable` for atomic rollouts.
- **Single-file payload per Climb:** Each Climb object contains compact metadata (`id`, `name`, `region`, `baseLat`, `baseLon`, `summitLat`, `summitLon`, `lengthM`, `gainM`, `lossM`, `avgGrade`, `maxElevM`, `surface`, `surfaceInferred`, `crr`, `steepest100mGrade`, `steepest1kmGrade`), optional `continuation` (`{ nextClimbId, gapM, gapLossM }`) linking contiguous Climb sections when Pass 2 splits a climb across a longer interruption, Google-encoded polyline (`polyline5`), and a uniformly resampled `25 m` elevation/grade profile (quantized integers for compact gzip size) so one fetch powers map pins, polylines, elevation charts, and Web Worker physics.
- **Environment switch:** Both local dev (`next dev`) and production read from `NEXT_PUBLIC_CLIMB_DATA_URL` (local static/API route in dev → Cloudflare R2 CDN in prod), validated against a shared JSON Schema (`schemas/`) + TypeScript Zod contract.

---

## 3. Offline Climb Extraction Pipeline (`pipeline/`)

- **Stack:** Python CLI in `pipeline/` using `pyosmium` (Geofabrik `.osm.pbf`), `rasterio` (direct COG reads from Copernicus DEM GLO-30 `s3://copernicus-dem-30m`), `scipy` (9-point quadratic Savitzky-Golay filter), and `shapely`.
- **Road filtering & surface inference:**
  - Include cyclable paved roads (`primary`, `secondary`, `tertiary`, `unclassified`, `residential`, `service`, `cycleway`) and gravel/tracks (`track`, `path` where `bicycle!=no` and `access!=private`). Exclude `motorway`, `trunk`, `footway`, `steps`.
  - **Explicit OSM `surface`:** `asphalt`/`concrete`/`paved` → `paved` ($C_{rr} = 0.0045$, refined by `smoothness` if present); `cobblestone`/`paving_stones`/`setts` → `cobbles` ($C_{rr} = 0.0150$); `compacted`/`gravel`/`unpaved`/`dirt` → `gravel` ($C_{rr} = 0.0100$ default, `0.0070` compacted, `0.0150` loose).
  - **Untagged ways:** Classified roads (`primary`–`residential`, `cycleway`) → `paved` with `surfaceInferred: true` (*Paved (unverified)*); untagged `track`/`path`/`service` → `gravel` with `surfaceInferred: true` (*Gravel/Unpaved (unverified)*, excluded under `Paved` filter).
- **Fork tracing & naming:** Trace base-to-summit climbs continuously through intersections/forks (with branch cap and urban-grid pruning). Name from OSM `mountain_pass=yes` / `natural=saddle` / summit `name`, falling back to primary road `name` + nearest locality.
- **Two-pass iterative Split → Merge extraction:**
  1. Resample road geometry onto uniform `25 m` arc-length intervals, sample Copernicus DEM GLO-30, and smooth with 9-pt quadratic Savitzky-Golay.
  2. **Pass 1 (strict uphill primitives):** Split whenever smoothed elevation drops `> 4 m` below running peak, sustained grade `< -1.0%` over `≥ 50 m`, or flat stretch `> 150 m`.
  3. **Pass 2 (iterative scale-aware merge):** Repeatedly merge adjacent uphill primitives across an interruption until convergence if:
     - Single dip vertical drop `≤ min(30 m, 5% of merged gain)`
     - Cumulative descent across whole Climb `≤ 8%` of total elevation gain
     - Single flat/dip horizontal length `≤ min(1,000 m, 10% of merged length)` *(calibrated in `#10` on Colle della Lombarda & Colle Fauniera)*
     - Cumulative non-climbing distance (`grade < 1.5%`) `≤ 15%` of total Climb length
     - Overall merged average grade `≥ 3.0%`
     - When Pass 2 keeps two nearby uphill sections split across a longer interruption, store them as two normal Climbs and optionally populate `continuation` (`{ nextClimbId, gapM, gapLossM }`) on the preceding section so the UI can visually surface the continuation.
- **Minimum Climb admission gate:** Length `≥ 300 m`, average grade `≥ 3.0%`, and elevation gain `≥ 25 m` (`length_m × avg_grade_% ≥ 2,500`).
- **Fixtures & staging:** Commit a tiny `~10–20` Climb fixture (`< 100 KB`) for CI/unit tests; generate gitignored Northern Italy pilot chunks in Phase 2 (`next dev`) and full Europe country-by-country chunks in Phase 5.

---

## 4. Cycling Physics, Effort Window & Match Score Engine

All runtime spatial filtering, physics, Effort Window scanning, and scoring execute client-side in pure TypeScript inside a **browser Web Worker** (~5 ms per 500 Climbs).

### 4.1 Cycling Power & Cadence Physics
- **Martin et al. (1998) solver:** 4-iteration Newton-Raphson per `25 m` segment ($\eta = 0.977$, $F_w = 0.0044$, wheel bearing friction $0.091 + 0.0087 v$, $g = 9.80665$).
- **Aerodynamic $C_dA$:** Du Bois scaling $C_dA_{\text{hoods}} = 0.300 (m_{\text{rider}}/75)^{0.425} (h_{\text{cm}}/175)^{0.725}$ × posture (`Upright/Tops: 1.15`, `Hoods: 1.00`, `Drops: 0.90`).
- **Air density $\rho(h, T)$:** ISA barometric pressure per segment elevation using manual ambient temperature if set, otherwise ISA lapse ($15^\circ\text{C} - 0.0065 h$).
- **Brief dips:** Speed capped at `16.7 m/s` (`60 km/h`) on negative-grade segments inside a Climb.
- **Rolling `≥ 100 m` cadence viability:** Minimum speed $v_{\min} = (\text{minCadence} \cdot L_{\text{wheel}} \cdot R_{\min}) / 60$. Evaluated conservatively at `P_low` across rolling 4-segment (`100 m`) windows; any 100 m window averaging below `minCadence` marks those segments cadence-infeasible.
- **Validation (`#10`):** Verified within `~1–2%` against real 1-second power/cadence GPX rides on Colle della Lombarda (`24.4 km`, `1:49:12`) and Colle Fauniera (`27.4 km`, `2:12:18`).

### 4.2 Effort Window Detection & Watt Ranges
- **Target Power modes:** Fixed watts `P`, `%FTP` (synced with live FTP slider), or watt range `[P_low, P_high]`. Highlighted Effort Window and Match Score use midpoint `P_mid`; card displays `[P_low, P_high]` duration & RPM band; cadence viability uses `P_low`.
- **Priority order (explicitly badged):**
  1. **Full Climb (`100%–115%` of `T_target`)** — zero rolling-100m cadence failures anywhere on the Climb.
  2. **Near-match Full Climb (`90%–99.9%` of `T_target`)** — zero cadence failures; badged *"X:XX shorter than target"*.
  3. **From-Base Partial (`100%` of `T_target` starting at km 0)** — on feasible base runs where climb exceeds `115%` of `T_target`, badged *"First X.X km from base"*.
  4. **Mid-Climb Partial (`100%` of `T_target`)** — two-pointer scan over all maximal feasible runs; selects the candidate window with the **highest Match Score**, tie-broken by **earliest start (closest to base)**, badged *"Mid-climb km A → B"*.
- **Cadence-limited climbs:** Excluded from viable Effort Windows by default; surfaced when *"Show cadence-limited climbs"* is enabled, with a **TrainerDay-style steepest-100m & steepest-1km callout** showing min speed, min RPM, and required cog tooth count or `+W` needed to hold `minCadence`.
- **Disclosures:** Disclose Climb-internal minor dips crossed inside the window (*"Includes brief dip (-X m)"*). Show the `> 1,500 m` high-altitude advisory (~5% aerobic power drop per 1,000 m above 1,500 m) based on the active **Effort Window** elevation (or note *"Climb summit > 1,500 m"* if a partial window stays below 1,500 m).

### 4.3 Match Score Formula (`0–100`, Pure Workout-Fit Quality)
Distance from search center is an independent sort option (*Best Match / Closest / Longest / Steepest*).

1. **Effort Executability (`35 pts`):** Full (`100%–115%`) = `35`; From-Base = `32`; Mid-Climb = `25`; Short Full (`90%–99.9%`) = linear `15–30`.
2. **Rider-Specific Cadence & Gearing Fit (`35 pts`):**
   - Steepest-100m headroom (`20 pts`): `minRolling100mRpm - minCadence` (`≥ +15 RPM` → `20`, `0..+15` → linear `6..20`).
   - Sustained cadence comfort (`15 pts`): fraction of Effort Window time spent `≥ minCadence + 5 RPM`.
3. **Gradient Steadiness & Dip Purity (`20 pts`):** `max(0, 20 - min(14, max(0, (gradeStdDevPct - 1.5) * 2.5)) - min(10, descentInWindowM / 3))`.
4. **Surface & Data Confidence (`10 pts`):** Explicit paved = `10`; inferred paved = `7`; cobbles/gravel/unpaved = `6`.

**Tiers:** `85–100` **Excellent** · `70–84` **Good** · `50–69` **Fair** · `< 50` **Marginal**.

---

## 5. Rider Profile, Supabase Auth, Tester Gate & EU/GDPR Privacy

- **Shared Zod `RiderProfile` (`schemaVersion: 1`):**
  - **4 blank biometrics unlocking Effort Search:** Rider Weight (`30–200 kg`), Rider Height (`120–230 cm`), Bike + Gear Weight (`4–35 kg`), FTP (`50–600 W`).
  - **Operational defaults:** Unit System (locale auto-detected `en-US` → Imperial, else Metric; canonical SI storage), Min Cadence `70 RPM` (`40–100`), Default Surface `Paved` (`Paved / Cobbles / Gravel / Any`).
  - **Advanced physics (collapsed by default):** Gearing Setup (`50/34` + `11-30` default, front `22–60T`, rear `10–54T`), Tire Size (`700x28c`, `2.136 m` default), Climbing Posture (`Upright/Tops` `1.15×` default), Ambient Temp (`-15..50 °C` optional; blank → ISA lapse).
- **Auth & Beta Access Gate:**
  - **Supabase Auth (`@supabase/ssr`)** in **EU region (`eu-central-1`)**, supporting **Google OAuth** + **Email Magic Link**.
  - **`ACCESS_MODE=friends_only | public`** env flag (defaults to `public` in local dev; `friends_only` for Phase 1 beta).
  - **`user_access` table:** `user_id uuid PK → auth.users(id) ON DELETE CASCADE`, `email text UNIQUE`, `is_tester boolean DEFAULT false`, `granted_at timestamptz`. **`SELECT`-only user RLS** (`auth.uid() = user_id`) prevents self-promotion; testers are approved in Supabase Dashboard.
- **Dual `ProfileRepository` & Sync:**
  - **`rider_profiles` table:** `user_id uuid PK → auth.users(id) ON DELETE CASCADE`, `schema_version int DEFAULT 1`, `profile jsonb`, `updated_at timestamptz`. Strict RLS (`auth.uid() = user_id`) for `SELECT/INSERT/UPDATE/DELETE`.
  - **Guest mode (`localStorage` key `wattclimb:rider-profile`):** Works without login when `ACCESS_MODE=public`.
  - **Sign-in sync:** Empty cloud + local data → auto-import `localStorage` into Supabase; empty local → hydrate from Supabase; both exist and differ → load cloud profile with a non-blocking *"Keep local edits?"* undo toast.
  - **Sign-out:** Clears Supabase session and clears `wattclimb:rider-profile` from `localStorage`.
- **EU/GDPR Privacy Controls:** Strictly functional storage (no tracking/ad cookies); concise bilingual (`IT`/`EN`) `/privacy` route linked at `/login` and in the Dock; 1-click **"Export my profile (JSON)"** and **"Delete my account & data"** (service-role admin API deleting `rider_profiles`, `user_access`, and `auth.users`) in the `Account` window.

---

## 6. Desktop UX, Floating Glass Dock & Atomic Design

- **Workspace template (`DiscoveryWorkspaceTemplate`):** Left `SearchSidebar` (`~420–460 px`, search controls + ranked list + `ClimbDetailPanel` drill-in) + right full-bleed `ClimbMapCanvas` (`next/dynamic` `ssr: false`, MapLibre GL JS + `@vis.gl/react-maplibre` + OpenFreeMap tiles).
- **Centered Bottom `FloatingGlassDock`:** Frosted glass pill anchored bottom-center over the map with vertical divider between groups, hover tooltips, active/amber status dots, and single-window `DockPopoverWindow` popovers (`Esc`/map click dismisses):
  - *Setup:* **Rider** · **Bike & Gearing** · **Surface** · **Environment**
  - *App:* **Settings** (`IT`/`EN`, Metric/Imperial, Dark/Light) · **Account** (auth, sync, JSON export, account deletion) · **Support** (Buy Me a Coffee)
- **Search modes:** Explicit `By Effort` | `By Attributes` toggle (defaults to `By Attributes` when biometrics are blank, `By Effort` once complete; clicking `By Effort` when blank opens the `Rider` window).
  - `By Effort` controls: single watts, watt range, synced `%FTP` input + live FTP slider, 1-click presets (`4m VO2`, `20m SST`, `40m FTP`, etc.), custom duration, *Full climbs only* / *Show cadence-limited* toggles, sort selector.
  - `By Attributes` controls: length, avg grade, elevation gain, surface filters + standard sort.
- **Location & Radius (`US2`):** Debounced Geoapify/LocationIQ autosuggest + `"Use my location"` + radius selector (`5–100 km`, `25 km` default) + `"Search this area"` on map pan. Graceful fallbacks for denied geolocation, geocoding error (click map to set center), unverified OSM surfaces, and empty results.
- **Map ↔ Chart sync:** Selected Climb renders grade-colored on MapLibre with the Effort Window highlighted; hovering `ElevationProfileChart` updates a live map marker via GPU `setFeatureState`, and hovering the map polyline scrubs the chart.
- **Atomic Design structure (`src/components/`):**
  - `atoms/`: `Badge`, `IconButton`, `NumberInput`, `Slider`, `TogglePill`, `StatusDot`, `Spinner`
  - `molecules/`: `LocationSearchBox`, `RadiusSelector`, `PowerRangeControl`, `WorkoutPresetBar`, `ClimbListItem`, `SteepestPitchCallout`, `DockIconTrigger`
  - `organisms/`: `SearchSidebar`, `ClimbDetailPanel`, `ElevationProfileChart`, `ClimbMapCanvas`, `FloatingGlassDock`, `DockPopoverWindow`, `CoverageBanner`
  - `templates/`: `DiscoveryWorkspaceTemplate`

---

## 7. Delivery Phases & Local-First Rollout

1. **Phase 2 (Local Climb Data & Pipeline):** Shared Climb/manifest schema + small committed fixture → Python `pipeline/` extractor → local Northern Italy pilot build + manual spot-check validation.
2. **Phase 3 (Local Web App MVP — `next dev`):** Scaffold Next.js App Router + Tailwind/shadcn + IT/EN i18n + local chunk route → Web Worker physics/Effort Window/Match Score engine → Rider Profile + Supabase Auth/DB + Floating Glass Dock → MapLibre + Location/Radius + Attribute Search → Effort-Based Search + Climb Detail + Map-Chart hover sync.
3. **Phase 4 (Local Verification & Polish):** Automated physics/monotonicity/cadence/Effort-Window test suite + real-climb sanity checks + edge-case/degradation polish.
4. **Phase 5 (Public Hosting & Launch):** Full Europe offline build + Cloudflare R2 upload → Vercel Hobby + Supabase EU deployment (`ACCESS_MODE=friends_only`) + production smoke tests.
