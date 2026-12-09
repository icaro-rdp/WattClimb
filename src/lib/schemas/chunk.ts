import { z } from "zod";
import { ClimbSchema } from "./climb";
import {
  assignCell,
  CELL_KEY_REGEX,
  cellBounds,
  formatCellKey,
} from "./grid-primitives";

export const BUILD_ID_REGEX = /^[a-z0-9][a-z0-9._-]{1,63}$/;

export const BoundingBoxBaseSchema = z.object({
  minLat: z.number().min(-90).max(90),
  maxLat: z.number().min(-90).max(90),
  minLon: z.number().min(-180).max(180),
  maxLon: z.number().min(-180).max(180),
});

export function validateBoundingBox(
  box: { minLat: number; maxLat: number; minLon: number; maxLon: number },
  ctx: z.RefinementCtx
): void {
  if (box.minLat >= box.maxLat) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["minLat"],
      message: `minLat (${box.minLat}) must be < maxLat (${box.maxLat})`,
    });
  }
  if (box.minLon >= box.maxLon) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["minLon"],
      message: `minLon (${box.minLon}) must be < maxLon (${box.maxLon})`,
    });
  }
}

export const BoundingBoxSchema = BoundingBoxBaseSchema.strict().superRefine(
  validateBoundingBox
);

export type BoundingBox = z.infer<typeof BoundingBoxSchema>;

export const ChunkSchema = z
  .object({
    schemaVersion: z.literal(1),
    buildId: z.string().regex(BUILD_ID_REGEX),
    cellKey: z.string().regex(CELL_KEY_REGEX),
    latIdx: z.number().int().min(-180).max(179),
    lonIdx: z.number().int().min(-360).max(359),
    bounds: BoundingBoxSchema,
    climbs: z.array(ClimbSchema).min(1),
  })
  .strict()
  .superRefine((chunk, ctx) => {
    const expectedKey = formatCellKey(chunk.latIdx, chunk.lonIdx);
    if (chunk.cellKey !== expectedKey) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["cellKey"],
        message: `cellKey (${chunk.cellKey}) must match latIdx_lonIdx (${expectedKey})`,
      });
    }

    const expectedBounds = cellBounds(chunk.latIdx, chunk.lonIdx);
    if (
      chunk.bounds.minLat !== expectedBounds.minLat ||
      chunk.bounds.maxLat !== expectedBounds.maxLat ||
      chunk.bounds.minLon !== expectedBounds.minLon ||
      chunk.bounds.maxLon !== expectedBounds.maxLon
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["bounds"],
        message: `bounds must equal exact 0.5° cell bounds (${JSON.stringify(expectedBounds)})`,
      });
    }

    chunk.climbs.forEach((climb, idx) => {
      const assigned = assignCell(climb.baseLat, climb.baseLon);
      if (assigned.latIdx !== chunk.latIdx || assigned.lonIdx !== chunk.lonIdx) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["climbs", idx, "baseLat"],
          message: `Climb ${climb.id} base (${climb.baseLat}, ${climb.baseLon}) belongs to cell ${assigned.latIdx}_${assigned.lonIdx}, not ${expectedKey}`,
        });
      }
    });
  });

export type ClimbChunk = z.infer<typeof ChunkSchema>;
