import { z } from "zod";
import {
  DEFAULT_ERROR_CORRECTION_LEVEL,
  DEFAULT_QUIET_ZONE,
  MAX_QR_VERSION,
  MAX_QUIET_ZONE,
  MIN_QR_VERSION,
  MIN_QUIET_ZONE,
} from "@/engine/qr/qrOptions";

export const errorCorrectionLevelSchema = z.enum(["L", "M", "Q", "H"]);
export const qrThemeIdSchema = z.enum(["pagoda", "tree"]);

export const payloadSchema = z
  .string()
  .min(1, "Enter a URL or text to encode.")
  .max(600, "Input is too long for a readable 3D QR sculpture.")
  .refine((value) => value.trim().length > 0, {
    message: "Payload cannot be only whitespace.",
  });

export const qrInputSchema = z.object({
  payload: payloadSchema,
  errorCorrectionLevel: errorCorrectionLevelSchema.default(
    DEFAULT_ERROR_CORRECTION_LEVEL,
  ),
  quietZone: z
    .number()
    .int("Quiet zone must be a whole number of modules.")
    .min(MIN_QUIET_ZONE, `Quiet zone must be at least ${MIN_QUIET_ZONE} modules.`)
    .max(MAX_QUIET_ZONE, `Quiet zone cannot exceed ${MAX_QUIET_ZONE} modules.`)
    .default(DEFAULT_QUIET_ZONE),
  minVersion: z
    .number()
    .int()
    .min(1)
    .max(MAX_QR_VERSION)
    .default(MIN_QR_VERSION),
  maxVersion: z
    .number()
    .int()
    .min(1)
    .max(40)
    .default(MAX_QR_VERSION),
});

export const generationSettingsSchema = z.object({
  payload: payloadSchema,
  themeId: qrThemeIdSchema.default("pagoda"),
  errorCorrectionLevel: errorCorrectionLevelSchema.default(
    DEFAULT_ERROR_CORRECTION_LEVEL,
  ),
  quietZone: z
    .number()
    .int()
    .min(MIN_QUIET_ZONE)
    .max(MAX_QUIET_ZONE)
    .default(DEFAULT_QUIET_ZONE),
  moduleSize: z.number().min(0.2).max(2.0).default(1),
});

export type GenerationSettingsInput = z.input<typeof generationSettingsSchema>;
export type GenerationSettings = z.output<typeof generationSettingsSchema>;
