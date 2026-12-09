import {
  ChunkSchema,
  ManifestSchema,
  type Climb,
  type ClimbChunk,
  type DatasetManifest,
} from "@/lib/schemas";
import {
  checkManifestCoverage,
  DEFAULT_RADIUS_KM,
  haversineKm,
  MAX_RADIUS_KM,
  type CoverageCheckResult,
} from "./grid";

const DEFAULT_MANIFEST_TTL_MS = 5 * 60 * 1000;

export function getClimbDataBaseUrl(env?: {
  nextPublicClimbDataUrl?: string;
  nodeEnv?: string;
}): string {
  const configured = (
    env?.nextPublicClimbDataUrl ?? process.env.NEXT_PUBLIC_CLIMB_DATA_URL
  )?.trim();

  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  const nodeEnv = env?.nodeEnv ?? process.env.NODE_ENV;
  if (nodeEnv === "production") {
    throw new Error(
      "NEXT_PUBLIC_CLIMB_DATA_URL must be configured in production"
    );
  }

  return "/api/climb-data";
}

function isGzipBuffer(bytes: Uint8Array): boolean {
  return bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

export async function decodeMaybeGzipJson(response: Response): Promise<unknown> {
  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  let text: string;
  if (isGzipBuffer(bytes)) {
    if (typeof DecompressionStream === "undefined") {
      throw new Error(
        "DecompressionStream('gzip') is not available in this runtime"
      );
    }
    const ds = new DecompressionStream("gzip");
    const responsePromise = new Response(ds.readable).text();
    const writer = ds.writable.getWriter();
    await writer.write(bytes);
    await writer.close();
    text = await responsePromise;
  } else {
    text = new TextDecoder("utf-8").decode(bytes);
  }

  return JSON.parse(text) as unknown;
}

export interface ClimbWithDistance {
  climb: Climb;
  distanceKm: number;
}

export interface RadiusLoadResult {
  manifest: DatasetManifest;
  coverage: CoverageCheckResult;
  loadedCellKeys: string[];
  climbs: ClimbWithDistance[];
}

export interface ClimbChunkLoaderOptions {
  baseUrl?: string;
  fetcher?: typeof fetch;
  manifestTtlMs?: number;
}

export class ClimbChunkLoader {
  private readonly explicitBaseUrl?: string;
  private readonly fetcher: typeof fetch;
  private readonly manifestTtlMs: number;

  private cachedManifest: DatasetManifest | null = null;
  private manifestFetchedAt = 0;
  private manifestInFlight: Promise<DatasetManifest> | null = null;

  private readonly chunkCache = new Map<string, ClimbChunk>();
  private readonly chunkInFlight = new Map<string, Promise<ClimbChunk>>();

  constructor(options: ClimbChunkLoaderOptions = {}) {
    this.explicitBaseUrl = options.baseUrl?.trim().replace(/\/+$/, "");
    this.fetcher = options.fetcher ?? ((input, init) => fetch(input, init));
    this.manifestTtlMs = options.manifestTtlMs ?? DEFAULT_MANIFEST_TTL_MS;
  }

  private resolveBaseUrl(): string {
    return this.explicitBaseUrl ?? getClimbDataBaseUrl();
  }

  clearCache(): void {
    this.cachedManifest = null;
    this.manifestFetchedAt = 0;
    this.manifestInFlight = null;
    this.chunkCache.clear();
    this.chunkInFlight.clear();
  }

  async loadManifest(options?: {
    forceRefresh?: boolean;
  }): Promise<DatasetManifest> {
    const forceRefresh = options?.forceRefresh ?? false;
    const now = Date.now();

    if (
      !forceRefresh &&
      this.cachedManifest &&
      now - this.manifestFetchedAt < this.manifestTtlMs
    ) {
      return this.cachedManifest;
    }

    if (!forceRefresh && this.manifestInFlight) {
      return this.manifestInFlight;
    }

    const request = (async () => {
      const url = `${this.resolveBaseUrl()}/manifest.json`;
      const response = await this.fetcher(url, {
        headers: { Accept: "application/json" },
      });
      if (!response.ok) {
        throw new Error(
          `Failed to load Climb manifest (${response.status} ${response.statusText}) from ${url}`
        );
      }

      const rawJson = (await response.json()) as unknown;
      const parsed = ManifestSchema.parse(rawJson);

      if (
        this.cachedManifest &&
        this.cachedManifest.buildId !== parsed.buildId
      ) {
        this.chunkCache.clear();
      }

      this.cachedManifest = parsed;
      this.manifestFetchedAt = Date.now();
      return parsed;
    })();

    this.manifestInFlight = request;
    try {
      return await request;
    } finally {
      if (this.manifestInFlight === request) {
        this.manifestInFlight = null;
      }
    }
  }

  async loadChunk(
    cellKey: string,
    providedManifest?: DatasetManifest
  ): Promise<ClimbChunk | null> {
    const manifest = providedManifest ?? (await this.loadManifest());
    if (!Object.prototype.hasOwnProperty.call(manifest.cells, cellKey)) {
      return null;
    }

    const cacheKey = `${manifest.buildId}:${cellKey}`;
    const cached = this.chunkCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const existingFlight = this.chunkInFlight.get(cacheKey);
    if (existingFlight) {
      return existingFlight;
    }

    const request = (async () => {
      const url = `${this.resolveBaseUrl()}/${manifest.chunkPrefix}/${cellKey}.json.gz`;
      const response = await this.fetcher(url, {
        headers: { Accept: "application/json, application/gzip" },
      });
      if (!response.ok) {
        throw new Error(
          `Failed to load Climb chunk ${cellKey} (${response.status} ${response.statusText}) from ${url}`
        );
      }

      const decoded = await decodeMaybeGzipJson(response);
      const parsed = ChunkSchema.parse(decoded);

      if (parsed.buildId !== manifest.buildId) {
        throw new Error(
          `Chunk ${cellKey} buildId (${parsed.buildId}) does not match manifest (${manifest.buildId})`
        );
      }
      if (parsed.cellKey !== cellKey) {
        throw new Error(
          `Chunk cellKey (${parsed.cellKey}) does not match requested key (${cellKey})`
        );
      }

      this.chunkCache.set(cacheKey, parsed);
      return parsed;
    })();

    this.chunkInFlight.set(cacheKey, request);
    try {
      return await request;
    } finally {
      if (this.chunkInFlight.get(cacheKey) === request) {
        this.chunkInFlight.delete(cacheKey);
      }
    }
  }

  async loadClimbsInRadius(params: {
    lat: number;
    lon: number;
    radiusKm?: number;
    forceRefreshManifest?: boolean;
  }): Promise<RadiusLoadResult> {
    const radiusKm = params.radiusKm ?? DEFAULT_RADIUS_KM;
    if (!Number.isFinite(radiusKm) || radiusKm <= 0 || radiusKm > MAX_RADIUS_KM) {
      throw new RangeError(
        `radiusKm must be in (0, ${MAX_RADIUS_KM}], got ${radiusKm}`
      );
    }

    const manifest = await this.loadManifest({
      forceRefresh: params.forceRefreshManifest,
    });
    const coverage = checkManifestCoverage(
      manifest,
      params.lat,
      params.lon,
      radiusKm
    );

    const chunkResults = await Promise.all(
      coverage.overlappingCellKeys.map((key) => this.loadChunk(key, manifest))
    );

    const seenIds = new Set<string>();
    const climbs: ClimbWithDistance[] = [];
    const loadedCellKeys: string[] = [];

    for (const chunk of chunkResults) {
      if (!chunk) continue;
      loadedCellKeys.push(chunk.cellKey);
      for (const climb of chunk.climbs) {
        if (seenIds.has(climb.id)) continue;
        const distanceKm = haversineKm(
          params.lat,
          params.lon,
          climb.baseLat,
          climb.baseLon
        );
        if (distanceKm <= radiusKm) {
          seenIds.add(climb.id);
          climbs.push({ climb, distanceKm });
        }
      }
    }

    climbs.sort((a, b) => a.distanceKm - b.distanceKm);

    return {
      manifest,
      coverage,
      loadedCellKeys,
      climbs,
    };
  }
}

export const defaultClimbChunkLoader = new ClimbChunkLoader();
