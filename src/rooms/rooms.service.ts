import pg from "pg";
import { HttpError } from "../errors/http-error.js";
import {
  cinemaExists,
  deleteRoomById,
  findRoomById,
  findRoomsByCinema,
  insertRoom,
  renameRoomById,
  type Room,
} from "./rooms.repository.js";
import type { CreateRoomInput, ReplaceRoomInput, UpdateRoomInput } from "./rooms.schema.js";

const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";

function isDatabaseError(err: unknown, code: string): err is pg.DatabaseError {
  return err instanceof pg.DatabaseError && err.code === code;
}

function nameTaken(): HttpError {
  return new HttpError(409, "Conflict", "Ce nom de salle est déjà utilisé dans ce cinéma");
}

function roomNotFound(id: number): HttpError {
  return new HttpError(404, "Not Found", `Salle ${id} introuvable`);
}

function cinemaNotFound(id: number): HttpError {
  return new HttpError(404, "Not Found", `Cinéma ${id} introuvable`);
}

async function rename(id: number, name: string): Promise<Room> {
  let room: Room | null;
  try {
    room = await renameRoomById(id, name);
  } catch (err) {
    if (isDatabaseError(err, UNIQUE_VIOLATION)) throw nameTaken();
    throw err;
  }
  if (!room) throw roomNotFound(id);
  return room;
}

export async function listCinemaRooms(cinemaId: number): Promise<Room[]> {
  if (!(await cinemaExists(cinemaId))) throw cinemaNotFound(cinemaId);
  return findRoomsByCinema(cinemaId);
}

export async function getRoom(id: number): Promise<Room> {
  const room = await findRoomById(id);
  if (!room) throw roomNotFound(id);
  return room;
}

export async function createRoom(cinemaId: number, input: CreateRoomInput): Promise<Room> {
  try {
    return await insertRoom({ cinemaId, ...input });
  } catch (err) {
    if (isDatabaseError(err, UNIQUE_VIOLATION)) throw nameTaken();
    // Seule clé étrangère de rooms : cinema_id
    if (isDatabaseError(err, FOREIGN_KEY_VIOLATION)) throw cinemaNotFound(cinemaId);
    throw err;
  }
}

export async function replaceRoom(id: number, input: ReplaceRoomInput): Promise<Room> {
  const room = await getRoom(id);
  if (input.width !== room.width || input.height !== room.height) {
    throw new HttpError(409, "Conflict", "La taille d'une salle est figée : width et height doivent rester identiques");
  }
  return rename(id, input.name);
}

export async function updateRoom(id: number, input: UpdateRoomInput): Promise<Room> {
  if (input.name === undefined) return getRoom(id);
  return rename(id, input.name);
}

export async function deleteRoom(id: number): Promise<void> {
  try {
    if (!(await deleteRoomById(id))) throw roomNotFound(id);
  } catch (err) {
    // Les sièges partent en cascade ; une séance qui référence la salle bloque la suppression
    if (isDatabaseError(err, FOREIGN_KEY_VIOLATION)) {
      throw new HttpError(409, "Conflict", "Impossible de supprimer une salle qui a des séances programmées");
    }
    throw err;
  }
}
