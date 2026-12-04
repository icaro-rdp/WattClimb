# Static Spatial Climb Chunks and Client-Side Web Worker Evaluation

Status: accepted

WattClimb must support up to 100 km search radii on a \$0/month v1 hosting budget without violating third-party API terms. We will pre-extract **Climbs** offline via a Python CLI (`pipeline/`) from Geofabrik OSM `.osm.pbf` extracts and Copernicus DEM GLO-30 COGs into immutable `0.5° × 0.5°` gzipped JSON chunks served from Cloudflare R2 (local disk in `next dev`), and execute spatial/attribute filtering and Martin et al. (1998) **Effort Window** physics client-side in a browser Web Worker while hosting Next.js on Vercel Hobby.

## Considered Options

- **On-the-fly Overpass API + DEM**: Rejected. Public Overpass forbids powering public web apps, enforces 2 concurrent slots per shared egress IP, and fails (512 MiB / 180 s caps) on 25–100 km radii.
- **On-the-fly or lazy-cached Overture Maps GeoParquet + Copernicus GLO-30 COGs**: Rejected for v1. Viable for small radii (~5–15 km in 3–8 s), but 50–100 km cold searches pull 50–200+ MB across Parquet partitions, risk OOM/timeout and exhausting Vercel Hobby's 4 Active CPU-hours/month, and push complex road-graph + GeoTIFF extraction into serverless functions.
- **Supabase PostGIS table**: Rejected. Bounded by Supabase Free's 500 MB DB cap, 5 GB/month egress, and 7-day inactivity pause, whereas static Europe (~250–600 MB) and even global (~1–3 GB) Climb chunks fit inside Cloudflare R2's 10 GB / \$0 egress free tier.
- **Cloudflare Workers (`@opennextjs/cloudflare`) + R2**: Deferred. Commercial-safe, but Free tier's 3 MiB gzipped Worker bundle and 10 ms active CPU limits frequently force upgrading to Workers Paid (\$5/month) for Next.js App Router + Supabase Auth. Because Climb physics runs client-side, migrating off Vercel Hobby later remains low-friction if commercial features are added.

## Consequences

- **v1 geographic scope**: Public v1 launches with **Europe** coverage (~250–600 MB on R2). The app checks browser geolocation and searched coordinates against `manifest.json` and displays a *"work in progress outside Europe"* notice with quick-jump buttons to European regions.
- **Local-first workflow**: Phase 2–4 development builds a fast regional pilot (e.g., Northern Italy / Lombardy) into a gitignored local folder served via `NEXT_PUBLIC_CLIMB_DATA_URL`, plus a tiny (~10–20 Climb, <100 KB) committed fixture for unit/integration tests. Phase 5 runs the full Europe country-by-country build and uploads versioned chunks to R2.
- **Deduplication & caching**: Each Climb is assigned to exactly one `0.5° × 0.5°` cell by its base (start) coordinate, and search radius (max 100 km) matches against base coordinates. Chunk files live under immutable versioned prefixes (`v1/<buildId>/chunks/{latIdx}_{lonIdx}.json.gz`, `max-age=31536000, immutable`) referenced by a short-TTL `manifest.json` (`max-age=300`) for atomic rollouts.
- **Thin Next.js backend**: Next.js App Router API routes handle only auth, Supabase `rider_profiles`, and optional geocoding proxy—zero Climb physics or spatial-chunk CPU load on Vercel.
