import { pool, type Queryable } from "../db/index.js";
import type { CreateScreeningInput, ScreeningQuery, UpdateScreeningInput } from "./screenings.schema.js";

export type Screening = {
  id: number;
  movieId: string;
  roomId: number;
  startsAt: Date;
  endsAt: Date;
  createdAt: Date;
};

type ScreeningRow = {
  id: number;
  movie_id: string;
  room_id: number;
  starts_at: Date;
  ends_at: Date;
  created_at: Date;
};

const SCREENING_COLUMNS = "id, movie_id, room_id, starts_at, ends_at, created_at";

// Durée du film + 15 min (entracte, ménage), en SQL pour rester dans la même requête
const ENDS_AT = "(m.duration + 15) * interval '1 minute'";

function toScreening(row: ScreeningRow): Screening {
  return {
    id: row.id,
    movieId: row.movie_id,
    roomId: row.room_id,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    createdAt: row.created_at,
  };
}

export async function findScreenings(query: ScreeningQuery, db: Queryable = pool): Promise<Screening[]> {
  // Filtres facultatifs : un paramètre NULL désactive son filtre. La date est le jour de la séance à Paris.
  const { rows } = await db.query<ScreeningRow>(
    `SELECT s.id, s.movie_id, s.room_id, s.starts_at, s.ends_at, s.created_at
     FROM screenings s
     JOIN rooms r ON r.id = s.room_id
     WHERE ($1::text IS NULL OR s.movie_id = $1)
       AND ($2::bigint IS NULL OR r.cinema_id = $2)
       AND ($3::date IS NULL OR (s.starts_at AT TIME ZONE 'Europe/Paris')::date = $3)
     ORDER BY s.starts_at, s.id`,
    [query.movieId ?? null, query.cinemaId ?? null, query.date ?? null],
  );
  return rows.map(toScreening);
}

export async function findScreeningById(id: number, db: Queryable = pool): Promise<Screening | null> {
  const { rows } = await db.query<ScreeningRow>(`SELECT ${SCREENING_COLUMNS} FROM screenings WHERE id = $1`, [id]);
  return rows[0] ? toScreening(rows[0]) : null;
}

export async function movieExists(id: string, db: Queryable = pool): Promise<boolean> {
  const { rowCount } = await db.query("SELECT 1 FROM movies WHERE id = $1", [id]);
  return rowCount === 1;
}

// Renvoie null si le film n'existe pas ; une salle inconnue lève une violation de clé étrangère
export async function insertScreening(input: CreateScreeningInput, db: Queryable = pool): Promise<Screening | null> {
  const { rows } = await db.query<ScreeningRow>(
    `INSERT INTO screenings (movie_id, room_id, starts_at, ends_at)
     SELECT m.id, $2, $3::timestamptz, $3::timestamptz + ${ENDS_AT}
     FROM movies m
     WHERE m.id = $1
     RETURNING ${SCREENING_COLUMNS}`,
    [input.movieId, input.roomId, input.startsAt],
  );
  return rows[0] ? toScreening(rows[0]) : null;
}

// Champs absents conservés ; ends_at toujours recalculé depuis le film et l'horaire résultants
export async function updateScreeningById(
  id: number,
  fields: UpdateScreeningInput,
  db: Queryable = pool,
): Promise<Screening | null> {
  const { rows } = await db.query<ScreeningRow>(
    `UPDATE screenings s
     SET movie_id = m.id,
         room_id = COALESCE($3, s.room_id),
         starts_at = COALESCE($4::timestamptz, s.starts_at),
         ends_at = COALESCE($4::timestamptz, s.starts_at) + ${ENDS_AT}
     FROM movies m
     WHERE s.id = $1 AND m.id = COALESCE($2, s.movie_id)
     RETURNING s.id, s.movie_id, s.room_id, s.starts_at, s.ends_at, s.created_at`,
    [id, fields.movieId ?? null, fields.roomId ?? null, fields.startsAt ?? null],
  );
  return rows[0] ? toScreening(rows[0]) : null;
}

export async function deleteScreeningById(id: number, db: Queryable = pool): Promise<boolean> {
  const { rowCount } = await db.query("DELETE FROM screenings WHERE id = $1", [id]);
  return rowCount === 1;
}
