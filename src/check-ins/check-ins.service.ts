import pg from "pg";
import { withTransaction } from "../db/transaction.js";
import { HttpError } from "../errors/http-error.js";
import {
  deleteCheckInById,
  findCheckInById,
  findCheckIns,
  insertCheckIn,
  lockBookingStatus,
  setBookingStatus,
  type CheckIn,
} from "./check-ins.repository.js";
import type { CheckInQuery, CreateCheckInInput } from "./check-ins.schema.js";

const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";

function isDatabaseError(err: unknown, code: string): err is pg.DatabaseError {
  return err instanceof pg.DatabaseError && err.code === code;
}

function checkInNotFound(id: number): HttpError {
  return new HttpError(404, "Not Found", `Check-in ${id} introuvable`);
}

function toHttpError(err: unknown, input: CreateCheckInInput): never {
  // UNIQUE (booking_id) : le billet a déjà été scanné
  if (isDatabaseError(err, UNIQUE_VIOLATION)) {
    throw new HttpError(409, "Conflict", `Le billet de la réservation ${input.bookingId} a déjà été scanné`);
  }
  if (isDatabaseError(err, FOREIGN_KEY_VIOLATION) && err.constraint === "check_ins_staff_id_fkey") {
    throw new HttpError(404, "Not Found", `Utilisateur ${input.staffId} introuvable`);
  }
  throw err;
}

export function listCheckIns(query: CheckInQuery): Promise<CheckIn[]> {
  return findCheckIns(query);
}

export async function getCheckIn(id: number): Promise<CheckIn> {
  const checkIn = await findCheckInById(id);
  if (!checkIn) throw checkInNotFound(id);
  return checkIn;
}

// Scan d'un billet : check-in créé et réservation passée confirmed → used dans la même transaction
export function createCheckIn(input: CreateCheckInInput): Promise<CheckIn> {
  return withTransaction(async (client) => {
    const status = await lockBookingStatus(input.bookingId, client);
    if (status === null) throw new HttpError(404, "Not Found", `Réservation ${input.bookingId} introuvable`);

    // Insertion avant le contrôle du statut : un double scan répond 409 et non 422
    let checkIn: CheckIn;
    try {
      checkIn = await insertCheckIn(input, client);
    } catch (err) {
      toHttpError(err, input);
    }

    if (status !== "confirmed") {
      throw new HttpError(
        422,
        "Unprocessable Content",
        `La réservation ${input.bookingId} n'est pas confirmée (statut : ${status})`,
      );
    }
    await setBookingStatus(input.bookingId, "used", client);
    return checkIn;
  });
}

// Annule un scan fait par erreur : la réservation redevient confirmed
export async function deleteCheckIn(id: number): Promise<void> {
  await withTransaction(async (client) => {
    const bookingId = await deleteCheckInById(id, client);
    if (bookingId === null) throw checkInNotFound(id);
    await setBookingStatus(bookingId, "confirmed", client);
  });
}
