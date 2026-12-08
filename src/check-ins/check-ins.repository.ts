import { pool, type Queryable } from "../db/index.js";
import type { CheckInQuery, CreateCheckInInput } from "./check-ins.schema.js";

export type CheckIn = {
  id: number;
  bookingId: number;
  staffId: number;
  scannedAt: Date;
};

type CheckInRow = {
  id: number;
  booking_id: number;
  staff_id: number;
  scanned_at: Date;
};

const CHECK_IN_COLUMNS = "id, booking_id, staff_id, scanned_at";

function toCheckIn(row: CheckInRow): CheckIn {
  return { id: row.id, bookingId: row.booking_id, staffId: row.staff_id, scannedAt: row.scanned_at };
}

export async function findCheckIns(query: CheckInQuery, db: Queryable = pool): Promise<CheckIn[]> {
  // Un bookingId NULL désactive le filtre
  const { rows } = await db.query<CheckInRow>(
    `SELECT ${CHECK_IN_COLUMNS} FROM check_ins
     WHERE ($1::bigint IS NULL OR booking_id = $1)
     ORDER BY scanned_at, id`,
    [query.bookingId ?? null],
  );
  return rows.map(toCheckIn);
}

export async function findCheckInById(id: number, db: Queryable = pool): Promise<CheckIn | null> {
  const { rows } = await db.query<CheckInRow>(`SELECT ${CHECK_IN_COLUMNS} FROM check_ins WHERE id = $1`, [id]);
  return rows[0] ? toCheckIn(rows[0]) : null;
}

// Verrouille la réservation jusqu'à la fin de la transaction : deux scans simultanés passent l'un après l'autre
export async function lockBookingStatus(bookingId: number, db: Queryable): Promise<string | null> {
  const { rows } = await db.query<{ status: string }>("SELECT status FROM bookings WHERE id = $1 FOR UPDATE", [
    bookingId,
  ]);
  return rows[0]?.status ?? null;
}

export async function setBookingStatus(bookingId: number, status: string, db: Queryable): Promise<void> {
  await db.query("UPDATE bookings SET status = $2 WHERE id = $1", [bookingId, status]);
}

export async function insertCheckIn(input: CreateCheckInInput, db: Queryable = pool): Promise<CheckIn> {
  const { rows } = await db.query<CheckInRow>(
    `INSERT INTO check_ins (booking_id, staff_id) VALUES ($1, $2) RETURNING ${CHECK_IN_COLUMNS}`,
    [input.bookingId, input.staffId],
  );
  return toCheckIn(rows[0]);
}

// Renvoie la réservation du check-in supprimé, ou null s'il n'existait pas
export async function deleteCheckInById(id: number, db: Queryable = pool): Promise<number | null> {
  const { rows } = await db.query<{ booking_id: number }>("DELETE FROM check_ins WHERE id = $1 RETURNING booking_id", [
    id,
  ]);
  return rows[0]?.booking_id ?? null;
}
