import { z } from "zod";

const userFields = {
  email: z.email(),
  password: z.string().min(8),
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  role: z.enum(["user", "staff", "admin"]),
  cinemaId: z.number().int().positive().nullable(),
};

export const createUserSchema = z.object({
  ...userFields,
  role: userFields.role.default("user"),
  cinemaId: userFields.cinemaId.default(null),
});

export const updateUserSchema = z.object(userFields).partial();

// PUT remplace toute la ressource ; le mot de passe n'en fait pas partie, il reste facultatif
export const replaceUserSchema = z.object({
  ...userFields,
  password: userFields.password.optional(),
});

export const userIdSchema = z.coerce.number().int().positive();

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
