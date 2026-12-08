import { z } from "zod";

const movieFields = {
  title: z.string().trim().min(1),
  duration: z.number().int().positive().max(2147483647),
  genre: z.string().trim().min(1),
  releaseDate: z.iso.date().refine((date) => !date.startsWith("0000-"), "Année invalide"),
  synopsis: z.string().trim().min(1),
};

export const createMovieSchema = z.strictObject(movieFields);
export const updateMovieSchema = z.strictObject(movieFields).partial();
export const movieIdSchema = z.string().trim().min(1);
export const listMoviesQuerySchema = z.strictObject({});

export type CreateMovieInput = z.infer<typeof createMovieSchema>;
export type UpdateMovieInput = z.infer<typeof updateMovieSchema>;
