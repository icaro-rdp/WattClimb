import { z } from "zod";
import {
  BoundingBoxBaseSchema,
  BoundingBoxSchema,
  BUILD_ID_REGEX,
  validateBoundingBox,
} from "./chunk";
import { CELL_KEY_REGEX, parseCellKey } from "./grid-primitives";

export const DATASET_SCOPES = ["fixture", "pilot", "europe"] as const;
export type DatasetScope = (typeof DATASET_SCOPES)[number];

export const ISO_UTC_DATETIME_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?Z$/;
export const CHUNK_PREFIX_REGEX = /^v1\/[a-z0-9][a-z0-9._-]{1,63}\/chunks$/;

export function isValidUtcIsoDateTime(value: string): boolean {
  const match = ISO_UTC_DATETIME_REGEX.exec(value);
  if (!match) {
    return false;
  }

  const year = Number.parseInt(match[1] ?? "", 10);
  const month = Number.parseInt(match[2] ?? "", 10);
  const day = Number.parseInt(match[3] ?? "", 10);
  const hour = Number.parseInt(match[4] ?? "", 10);
  const minute = Number.parseInt(match[5] ?? "", 10);
  const second = Number.parseInt(match[6] ?? "", 10);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  if (hour > 23 || minute > 59 || second > 59) {
    return false;
  }

  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date.getUTCHours() === hour &&
    date.getUTCMinutes() === minute &&
    date.getUTCSeconds() === second
  );
}

export const CoverageBoxSchema = BoundingBoxBaseSchema.extend({
  name: z.string().min(1).max(120),
})
  .strict()
  .superRefine(validateBoundingBox);

export type CoverageBox = z.infer<typeof CoverageBoxSchema>;

export const CellMetaSchema = z
  .object({
    climbCount: z.number().int().min(1),
    byteSizeGz: z.number().int().min(0).optional(),
  })
  .strict();

export type CellMeta = z.infer<typeof CellMetaSchema>;

export const ManifestSchema = z
  .object({
    schemaVersion: z.literal(1),
    buildId: z.string().regex(BUILD_ID_REGEX),
    datasetScope: z.enum(DATASET_SCOPES),
    generatedAt: z
      .string()
      .refine(isValidUtcIsoDateTime, {
        message: "generatedAt must be a valid UTC ISO-8601 date-time",
      }),
    chunkPrefix: z.string().regex(CHUNK_PREFIX_REGEX),
    cellSizeDeg: z.literal(0.5),
    stepM: z.literal(25),
    coverage: z
      .object({
        region: z.string().min(1).max(120),
        bounds: BoundingBoxSchema,
        boxes: z.array(CoverageBoxSchema).min(1),
      })
      .strict(),
    totalClimbs: z.number().int().min(0),
    cells: z.record(z.string().regex(CELL_KEY_REGEX), CellMetaSchema),
  })
  .strict()
  .superRefine((manifest, ctx) => {
    const expectedPrefix = `v1/${manifest.buildId}/chunks`;
    if (manifest.chunkPrefix !== expectedPrefix) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["chunkPrefix"],
        message: `chunkPrefix (${manifest.chunkPrefix}) must equal ${expectedPrefix}`,
      });
    }

    const { bounds, boxes } = manifest.coverage;
    boxes.forEach((box, idx) => {
      if (
        box.minLat < bounds.minLat ||
        box.maxLat > bounds.maxLat ||
        box.minLon < bounds.minLon ||
        box.maxLon > bounds.maxLon
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["coverage", "boxes", idx],
          message: `Coverage box "${box.name}" extends outside coverage.bounds`,
        });
      }
    });

    for (const key of Object.keys(manifest.cells)) {
      try {
        parseCellKey(key);
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["cells", key],
          message: `Cell key "${key}" has out-of-range indices`,
        });
      }
    }
  });

export type DatasetManifest = z.infer<typeof ManifestSchema>;
