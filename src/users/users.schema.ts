import { z } from "zod";

const roleSchema = z.enum(["user", "staff", "admin"]);

const userFields = {
  // Normalisé avant la validation : z.email() vérifie le format avant un trim() chaîné après lui
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(8),
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  role: roleSchema,
  cinemaId: z.number().int().positive().nullable(),
};

// Objets stricts : un champ inconnu (ex. "isAdmin") est refusé avec 400 au lieu d'être ignoré
export const createUserSchema = z.strictObject({
  ...userFields,
  role: userFields.role.default("user"),
  cinemaId: userFields.cinemaId.default(null),
});

export const updateUserSchema = z.strictObject(userFields).partial();

// PUT remplace toute la ressource ; le mot de passe n'en fait pas partie, il reste facultatif
export const replaceUserSchema = z.strictObject({
  ...userFields,
  password: userFields.password.optional(),
});

export const userParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

// Représentation renvoyée par l'API : jamais de mot de passe ni de hash
export const userSchema = z.object({
  id: z.number().int().positive(),
  email: z.email(),
  firstName: z.string(),
  lastName: z.string(),
  role: roleSchema,
  cinemaId: z.number().int().positive().nullable(),
  createdAt: z.iso.datetime(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
