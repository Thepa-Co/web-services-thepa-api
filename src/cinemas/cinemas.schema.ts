import { z } from "zod";

const cinemaFields = {
  name: z.string().trim().min(1),
  city: z.string().trim().min(1),
  address: z.string().trim().min(1),
};

export const createCinemaSchema = z.object(cinemaFields);

// PUT remplace toute la ressource : tous les champs sont requis
export const replaceCinemaSchema = z.object(cinemaFields);

export const updateCinemaSchema = z.object(cinemaFields).partial();

export const listCinemasQuerySchema = z.object({
  city: z.string().trim().min(1).optional(),
});

export const cinemaIdSchema = z.coerce.number().int().positive();

export type CreateCinemaInput = z.infer<typeof createCinemaSchema>;
export type UpdateCinemaInput = z.infer<typeof updateCinemaSchema>;
