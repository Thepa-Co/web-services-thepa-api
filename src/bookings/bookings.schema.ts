import { z } from "zod";


export const TARIFFS = ["full", "reduced", "child"] as const;
export const BOOKING_STATUSES = ["pending", "confirmed", "used", "expired", "cancelled"] as const;

const idSchema = z.coerce.number().int().positive();

// Un siège réservé : quel siège + quel tarif (le prix est calculé côté serveur en R4)
const bookingSeatSchema = z.strictObject({
  seatId: z.number().int().positive(),
  tariff: z.enum(TARIFFS),
});

const seatsSchema = z
  .array(bookingSeatSchema)
  .min(1)
  .refine((seats) => new Set(seats.map((s) => s.seatId)).size === seats.length, {
    message: "Un même siège ne peut pas apparaître deux fois",
  });

// POST /screenings/:id/bookings — pas encore de JWT : l'utilisateur est dans le corps
export const createBookingSchema = z.strictObject({
  userId: z.number().int().positive(),
  seats: seatsSchema,
});

// PUT : remplacement complet des sièges ; status, userId, screeningId interdits (→ 400)
export const replaceBookingSchema = z.strictObject({
  seats: seatsSchema,
});

// PATCH : modification partielle des sièges et/ou du status ; userId, screeningId interdits (→ 400)
export const updateBookingSchema = z
  .strictObject({
    seats: seatsSchema,
    status: z.enum(BOOKING_STATUSES),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, { message: "Corps vide" });

export const bookingIdSchema = idSchema;
export const screeningIdSchema = idSchema;
export const userIdSchema = idSchema;

export type BookingSeatInput = z.infer<typeof bookingSeatSchema>;
export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type ReplaceBookingInput = z.infer<typeof replaceBookingSchema>;
export type UpdateBookingInput = z.infer<typeof updateBookingSchema>;
