import { z } from "zod";

const roomFields = {
  name: z.string().trim().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
};

export const createRoomSchema = z.object(roomFields);

// PUT envoie la représentation complète ; seul name peut changer, la taille est vérifiée par le service
export const replaceRoomSchema = z.object(roomFields);

// Décision du 19/11 : la taille est figée, PATCH n'accepte que name (tout autre champ → 400)
export const updateRoomSchema = z.strictObject({ name: roomFields.name }).partial();

export const roomIdSchema = z.coerce.number().int().positive();
export const cinemaIdSchema = z.coerce.number().int().positive();

export type CreateRoomInput = z.infer<typeof createRoomSchema>;
export type ReplaceRoomInput = z.infer<typeof replaceRoomSchema>;
export type UpdateRoomInput = z.infer<typeof updateRoomSchema>;
