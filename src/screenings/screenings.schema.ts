import { z } from "zod";

// endsAt n'est jamais envoyé par le client : le serveur le calcule depuis la durée du film
const screeningFields = {
  movieId: z.string().trim().min(1),
  roomId: z.number().int().positive(),
  startsAt: z.iso.datetime({ offset: true }),
};

export const createScreeningSchema = z.object(screeningFields);

// PUT remplace toute la ressource : tous les champs sont requis
export const replaceScreeningSchema = z.object(screeningFields);

export const updateScreeningSchema = z.object(screeningFields).partial();

export const screeningQuerySchema = z.object({
  movieId: z.string().trim().min(1).optional(),
  cinemaId: z.coerce.number().int().positive().optional(),
  date: z.iso.date().optional(),
});

export const screeningIdSchema = z.coerce.number().int().positive();

export type CreateScreeningInput = z.infer<typeof createScreeningSchema>;
export type UpdateScreeningInput = z.infer<typeof updateScreeningSchema>;
export type ScreeningQuery = z.infer<typeof screeningQuerySchema>;
