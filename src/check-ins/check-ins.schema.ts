import { z } from "zod";

const idSchema = z.coerce.number().int().positive();

// Avant le JWT (R5), le membre du staff qui scanne est passé dans le corps
export const createCheckInSchema = z.strictObject({
  bookingId: z.number().int().positive(),
  staffId: z.number().int().positive(),
});

export const checkInQuerySchema = z.object({
  bookingId: idSchema.optional(),
});

export const checkInIdSchema = idSchema;

export type CreateCheckInInput = z.infer<typeof createCheckInSchema>;
export type CheckInQuery = z.infer<typeof checkInQuerySchema>;
