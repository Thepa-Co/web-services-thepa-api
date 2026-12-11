import pg from "pg";
import { withTransaction } from "../db/transaction.js";
import { HttpError } from "../errors/http-error.js";
import {
  deleteCheckInById,
  findCheckInById,
  findCheckIns,
  insertCheckIn,
  lockBookingByTicketCode,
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

function toHttpError(err: unknown, bookingId: number, staffId: number): never {
  // UNIQUE (booking_id) : le billet a déjà été scanné
  if (isDatabaseError(err, UNIQUE_VIOLATION)) {
    throw new HttpError(409, "Conflict", `Le billet de la réservation ${bookingId} a déjà été scanné`);
  }
  if (isDatabaseError(err, FOREIGN_KEY_VIOLATION) && err.constraint === "check_ins_staff_id_fkey") {
    throw new HttpError(404, "Not Found", `Utilisateur ${staffId} introuvable`);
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

// Scan d'un billet (QR → ticketCode) : check-in créé et réservation passée confirmed → used dans la même transaction.
// Une réservation pending, cancelled ou expired est refusée avec 422 et rien n'est écrit.
export function createCheckIn(input: CreateCheckInInput): Promise<CheckIn> {
  return withTransaction(async (client) => {
    const booking = await lockBookingByTicketCode(input.ticketCode, client);
    if (booking === null) {
      throw new HttpError(404, "Not Found", `Aucune réservation pour le billet ${input.ticketCode}`);
    }

    // Insertion avant le contrôle du statut : un double scan répond 409 et non 422.
    // Si le statut est refusé, l'erreur annule la transaction, donc l'insertion aussi.
    let checkIn: CheckIn;
    try {
      checkIn = await insertCheckIn(booking.id, input.staffId, client);
    } catch (err) {
      toHttpError(err, booking.id, input.staffId);
    }

    if (booking.status !== "confirmed") {
      throw new HttpError(
        422,
        "Unprocessable Content",
        `La réservation ${booking.id} n'est pas confirmée (statut : ${booking.status})`,
      );
    }
    await setBookingStatus(booking.id, "used", client);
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
