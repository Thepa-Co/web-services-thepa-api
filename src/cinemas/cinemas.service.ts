import pg from "pg";
import { HttpError } from "../errors/http-error.js";
import {
  deleteCinemaById,
  findAllCinemas,
  findCinemaById,
  insertCinema,
  updateCinemaById,
  type Cinema,
} from "./cinemas.repository.js";
import type { CreateCinemaInput, UpdateCinemaInput } from "./cinemas.schema.js";

function notFound(id: number): HttpError {
  return new HttpError(404, "Not Found", `Cinéma ${id} introuvable`);
}

export function listCinemas(city?: string): Promise<Cinema[]> {
  return findAllCinemas(city);
}

export async function getCinema(id: number): Promise<Cinema> {
  const cinema = await findCinemaById(id);
  if (!cinema) throw notFound(id);
  return cinema;
}

export function createCinema(input: CreateCinemaInput): Promise<Cinema> {
  return insertCinema(input);
}

export async function updateCinema(id: number, input: UpdateCinemaInput): Promise<Cinema> {
  const cinema = await updateCinemaById(id, input);
  if (!cinema) throw notFound(id);
  return cinema;
}

export async function deleteCinema(id: number): Promise<void> {
  let deleted: boolean;
  try {
    deleted = await deleteCinemaById(id);
  } catch (err) {
    // 23503 : une clé étrangère (staff, salles) référence encore ce cinéma
    if (err instanceof pg.DatabaseError && err.code === "23503") {
      throw new HttpError(409, "Conflict", "Des salles ou du staff sont encore rattachés à ce cinéma");
    }
    throw err;
  }
  if (!deleted) throw notFound(id);
}
