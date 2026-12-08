import { pool, type Queryable } from "../db/index.js";
import type { BOOKING_STATUSES, BookingSeatInput, TARIFFS } from "./bookings.schema.js";

export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export type Tariff = (typeof TARIFFS)[number];

export type BookingSeat = {
  seatId: number;
  tariff: Tariff;
  priceCents: number;
};

export type Booking = {
  id: number;
  userId: number;
  screeningId: number;
  status: BookingStatus;
  totalCents: number;
  ticketCode: string;
  expiresAt: Date;
  createdAt: Date;
  seats: BookingSeat[];
};

type BookingRow = {
  id: number;
  user_id: number;
  screening_id: number;
  status: BookingStatus;
  total_cents: number;
  ticket_code: string;
  expires_at: Date;
  created_at: Date;
  seats: BookingSeat[];
};

// Une réservation et ses sièges en une seule requête : les sièges sont agrégés en tableau JSON
const SELECT_BOOKINGS = `
  SELECT b.id, b.user_id, b.screening_id, b.status, b.total_cents, b.ticket_code,
         b.expires_at, b.created_at,
         COALESCE(
           json_agg(
             json_build_object('seatId', bs.seat_id, 'tariff', bs.tariff, 'priceCents', bs.price_cents)
             ORDER BY bs.seat_id
           ) FILTER (WHERE bs.seat_id IS NOT NULL),
           '[]'
         ) AS seats
  FROM bookings b
  LEFT JOIN booking_seats bs ON bs.booking_id = b.id`;

function toBooking(row: BookingRow): Booking {
  return {
    id: row.id,
    userId: row.user_id,
    screeningId: row.screening_id,
    status: row.status,
    totalCents: row.total_cents,
    ticketCode: row.ticket_code,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    seats: row.seats,
  };
}

export async function findBookingById(id: number, db: Queryable = pool): Promise<Booking | null> {
  const { rows } = await db.query<BookingRow>(`${SELECT_BOOKINGS} WHERE b.id = $1 GROUP BY b.id`, [id]);
  return rows[0] ? toBooking(rows[0]) : null;
}

export async function findBookingsByUser(userId: number, db: Queryable = pool): Promise<Booking[]> {
  const { rows } = await db.query<BookingRow>(
    `${SELECT_BOOKINGS} WHERE b.user_id = $1 GROUP BY b.id ORDER BY b.created_at DESC, b.id DESC`,
    [userId],
  );
  return rows.map(toBooking);
}

// Crée la réservation (statut pending et code du billet par défaut) ; renvoie son id
export async function insertBooking(userId: number, screeningId: number, db: Queryable = pool): Promise<number> {
  const { rows } = await db.query<{ id: number }>(
    "INSERT INTO bookings (user_id, screening_id) VALUES ($1, $2) RETURNING id",
    [userId, screeningId],
  );
  return rows[0].id;
}

// Tous les sièges en une requête : les listes sont passées en paramètres, jamais concaténées
// Prix laissé à 0 (DEFAULT) : calcul côté serveur en R4
export async function insertBookingSeats(
  bookingId: number,
  screeningId: number,
  seats: BookingSeatInput[],
  db: Queryable = pool,
): Promise<void> {
  await db.query(
    `INSERT INTO booking_seats (booking_id, screening_id, seat_id, tariff)
     SELECT $1, $2, s.seat_id, s.tariff::booking_tariff
     FROM unnest($3::bigint[], $4::text[]) AS s(seat_id, tariff)`,
    [bookingId, screeningId, seats.map((s) => s.seatId), seats.map((s) => s.tariff)],
  );
}

export async function deleteBookingSeats(bookingId: number, db: Queryable = pool): Promise<void> {
  await db.query("DELETE FROM booking_seats WHERE booking_id = $1", [bookingId]);
}

export async function updateBookingStatus(id: number, status: BookingStatus, db: Queryable = pool): Promise<boolean> {
  const { rowCount } = await db.query("UPDATE bookings SET status = $2 WHERE id = $1", [id, status]);
  return rowCount === 1;
}
