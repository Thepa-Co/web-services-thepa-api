import pg from "pg";
import { withTransaction } from "../db/transaction.js";
import { HttpError } from "../errors/http-error.js";
import { findScreeningById } from "../screenings/screenings.repository.js";
import { findUserById } from "../users/users.repository.js";
import {
  deleteBookingSeats,
  findBookingById,
  findBookingsByUser,
  insertBooking,
  insertBookingSeats,
  updateBookingStatus,
  type Booking,
} from "./bookings.repository.js";
import type {
  BookingSeatInput,
  CreateBookingInput,
  ReplaceBookingInput,
  UpdateBookingInput,
} from "./bookings.schema.js";

function bookingNotFound(id: number): HttpError {
  return new HttpError(404, "Not Found", `Réservation ${id} introuvable`);
}

// Traduit les erreurs Postgres connues en erreurs HTTP ; les autres restent des 500
function toHttpError(err: unknown): never {
  if (err instanceof pg.DatabaseError) {
    if (err.constraint === "booking_seats_screening_seat_key") {
      throw new HttpError(409, "Conflict", "Un des sièges est déjà réservé pour cette séance");
    }
    if (err.constraint === "booking_seats_seat_id_fkey") {
      throw new HttpError(400, "Bad Request", "Un des sièges n'existe pas");
    }
    if (err.constraint === "bookings_user_id_fkey") {
      throw new HttpError(400, "Bad Request", "Utilisateur inconnu");
    }
  }
  throw err;
}

// Seule une réservation pending peut changer de sièges (verrouillage FOR UPDATE : R4)
async function replaceSeats(booking: Booking, seats: BookingSeatInput[], client: pg.PoolClient): Promise<void> {
  if (booking.status !== "pending") {
    throw new HttpError(
      422,
      "Unprocessable Entity",
      `Réservation ${booking.status} : seuls les sièges d'une réservation pending sont modifiables`,
    );
  }
  await deleteBookingSeats(booking.id, client);
  await insertBookingSeats(booking.id, booking.screeningId, seats, client);
}

export async function getBooking(id: number): Promise<Booking> {
  const booking = await findBookingById(id);
  if (!booking) throw bookingNotFound(id);
  return booking;
}

export async function listUserBookings(userId: number): Promise<Booking[]> {
  if (!(await findUserById(userId))) {
    throw new HttpError(404, "Not Found", `Utilisateur ${userId} introuvable`);
  }
  return findBookingsByUser(userId);
}

export async function createBooking(screeningId: number, input: CreateBookingInput): Promise<Booking> {
  if (!(await findScreeningById(screeningId))) {
    throw new HttpError(404, "Not Found", `Séance ${screeningId} introuvable`);
  }
  try {
    // Réservation + sièges : tout est enregistré, ou rien
    return await withTransaction(async (client) => {
      const id = await insertBooking(input.userId, screeningId, client);
      await insertBookingSeats(id, screeningId, input.seats, client);
      return (await findBookingById(id, client)) as Booking;
    });
  } catch (err) {
    toHttpError(err);
  }
}

export async function replaceBooking(id: number, input: ReplaceBookingInput): Promise<Booking> {
  try {
    return await withTransaction(async (client) => {
      const booking = await findBookingById(id, client);
      if (!booking) throw bookingNotFound(id);
      await replaceSeats(booking, input.seats, client);
      return (await findBookingById(id, client)) as Booking;
    });
  } catch (err) {
    toHttpError(err);
  }
}

// Transitions d'état (pending → confirmed…) et leurs 422 : R4
export async function updateBooking(id: number, input: UpdateBookingInput): Promise<Booking> {
  try {
    return await withTransaction(async (client) => {
      const booking = await findBookingById(id, client);
      if (!booking) throw bookingNotFound(id);
      if (input.seats) await replaceSeats(booking, input.seats, client);
      if (input.status) await updateBookingStatus(id, input.status, client);
      return (await findBookingById(id, client)) as Booking;
    });
  } catch (err) {
    toHttpError(err);
  }
}
