import { z } from "zod";

export const SURFACE_VALUES = ["paved", "cobbles", "gravel"] as const;
export type ClimbSurface = (typeof SURFACE_VALUES)[number];

export const CLIMB_ID_REGEX = /^[a-z0-9][a-z0-9_-]{1,95}$/;

export const SurfaceSchema = z.enum(SURFACE_VALUES);

export const ClimbContinuationSchema = z
  .object({
    nextClimbId: z.string().regex(CLIMB_ID_REGEX),
    gapM: z.number().int().min(25),
    gapLossM: z.number().min(0),
  })
  .strict();

export type ClimbContinuation = z.infer<typeof ClimbContinuationSchema>;

export const ClimbProfileSchema = z
  .object({
    stepM: z.literal(25),
    startElevCm: z.number().int().min(-50000).max(900000),
    elevDeltaCm: z.array(z.number().int().min(-2000).max(2000)).min(12),
  })
  .strict();

export type ClimbProfile = z.infer<typeof ClimbProfileSchema>;

export const ClimbSchema = z
  .object({
    id: z.string().regex(CLIMB_ID_REGEX),
    name: z.string().min(1).max(200),
    region: z.string().min(1).max(120),
    baseLat: z.number().min(-90).max(90),
    baseLon: z.number().min(-180).max(180),
    summitLat: z.number().min(-90).max(90),
    summitLon: z.number().min(-180).max(180),
    lengthM: z
      .number()
      .int()
      .min(300)
      .refine((val) => val % 25 === 0, {
        message: "lengthM must be a multiple of 25",
      }),
    gainM: z.number().min(25),
    lossM: z.number().min(0),
    avgGrade: z.number().min(0.03).max(0.5),
    maxElevM: z.number().min(-500).max(9000),
    surface: SurfaceSchema,
    surfaceInferred: z.boolean(),
    crr: z.number().min(0.002).max(0.035),
    steepest100mGrade: z.number().min(0).max(0.6),
    steepest1kmGrade: z.number().min(0).max(0.5),
    polyline5: z.string().min(2),
    continuation: ClimbContinuationSchema.optional(),
    profile: ClimbProfileSchema,
  })
  .strict()
  .superRefine((climb, ctx) => {
    const expectedLength = climb.profile.elevDeltaCm.length * climb.profile.stepM;
    if (climb.lengthM !== expectedLength) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["lengthM"],
        message: `lengthM (${climb.lengthM}) must equal profile.elevDeltaCm.length * stepM (${expectedLength})`,
      });
    }

    const admissionMetric = climb.lengthM * (climb.avgGrade * 100);
    if (admissionMetric < 2500) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["avgGrade"],
        message: `Climb fails admission gate: lengthM * avgGrade% = ${admissionMetric.toFixed(1)} < 2500`,
      });
    }
  });

export type Climb = z.infer<typeof ClimbSchema>;
