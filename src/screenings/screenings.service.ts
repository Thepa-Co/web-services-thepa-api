import pg from "pg";
import { HttpError } from "../errors/http-error.js";
import {
  deleteScreeningById,
  findScreeningById,
  findScreenings,
  insertScreening,
  movieExists,
  updateScreeningById,
  type Screening,
} from "./screenings.repository.js";
import type { CreateScreeningInput, ScreeningQuery, UpdateScreeningInput } from "./screenings.schema.js";

const FOREIGN_KEY_VIOLATION = "23503";

function isDatabaseError(err: unknown, code: string): err is pg.DatabaseError {
  return err instanceof pg.DatabaseError && err.code === code;
}

function screeningNotFound(id: number): HttpError {
  return new HttpError(404, "Not Found", `Séance ${id} introuvable`);
}

function movieNotFound(id: string): HttpError {
  return new HttpError(404, "Not Found", `Film ${id} introuvable`);
}

function roomNotFound(id: number): HttpError {
  return new HttpError(404, "Not Found", `Salle ${id} introuvable`);
}

// Seule clé étrangère vérifiée par la base à l'écriture : room_id (le film est vérifié avant)
function toHttpError(err: unknown, roomId: number | undefined): never {
  if (isDatabaseError(err, FOREIGN_KEY_VIOLATION) && err.constraint === "screenings_room_id_fkey" && roomId) {
    throw roomNotFound(roomId);
  }
  throw err;
}

export function listScreenings(query: ScreeningQuery): Promise<Screening[]> {
  return findScreenings(query);
}

export async function getScreening(id: number): Promise<Screening> {
  const screening = await findScreeningById(id);
  if (!screening) throw screeningNotFound(id);
  return screening;
}

export async function createScreening(input: CreateScreeningInput): Promise<Screening> {
  let screening: Screening | null;
  try {
    screening = await insertScreening(input);
  } catch (err) {
    toHttpError(err, input.roomId);
  }
  if (!screening) throw movieNotFound(input.movieId);
  return screening;
}

export async function updateScreening(id: number, input: UpdateScreeningInput): Promise<Screening> {
  await getScreening(id);
  if (input.movieId !== undefined && !(await movieExists(input.movieId))) throw movieNotFound(input.movieId);

  let screening: Screening | null;
  try {
    screening = await updateScreeningById(id, input);
  } catch (err) {
    toHttpError(err, input.roomId);
  }
  // Séance supprimée entre la vérification et la mise à jour
  if (!screening) throw screeningNotFound(id);
  return screening;
}

export async function deleteScreening(id: number): Promise<void> {
  try {
    if (!(await deleteScreeningById(id))) throw screeningNotFound(id);
  } catch (err) {
    // Une réservation qui référence la séance bloque la suppression (règle complète en R4)
    if (isDatabaseError(err, FOREIGN_KEY_VIOLATION)) {
      throw new HttpError(409, "Conflict", "Impossible de supprimer une séance qui a des réservations");
    }
    throw err;
  }
}
