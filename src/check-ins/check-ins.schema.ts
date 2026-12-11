import { z } from "zod";

const idSchema = z.coerce.number().int().positive();

// Le corps porte le code du billet, c'est-à-dire le contenu du QR scanné.
// Avant le JWT (R5), le membre du staff qui scanne est aussi passé dans le corps ; en R5 il sortira du jeton.
export const createCheckInSchema = z.strictObject({
  ticketCode: z.string().trim().min(1),
  staffId: z.number().int().positive(),
});

export const checkInQuerySchema = z.object({
  bookingId: idSchema.optional(),
});

export const checkInIdSchema = idSchema;

export type CreateCheckInInput = z.infer<typeof createCheckInSchema>;
export type CheckInQuery = z.infer<typeof checkInQuerySchema>;
