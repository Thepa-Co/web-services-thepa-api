import { pool, type Queryable } from "../db/index.js";

export type Cinema = {
  id: number;
  name: string;
  city: string;
  address: string;
  createdAt: Date;
};

export type CinemaWrite = Pick<Cinema, "name" | "city" | "address">;

const CINEMA_COLUMNS = "id, name, city, address, created_at";

const WRITE_COLUMNS: Record<keyof CinemaWrite, string> = {
  name: "name",
  city: "city",
  address: "address",
};

type CinemaRow = {
  id: number;
  name: string;
  city: string;
  address: string;
  created_at: Date;
};

function toCinema(row: CinemaRow): Cinema {
  return { id: row.id, name: row.name, city: row.city, address: row.address, createdAt: row.created_at };
}

export async function findAllCinemas(city?: string, db: Queryable = pool): Promise<Cinema[]> {
  const { rows } = await db.query<CinemaRow>(
    `SELECT ${CINEMA_COLUMNS} FROM cinemas
     WHERE $1::text IS NULL OR lower(city) = lower($1)
     ORDER BY id`,
    [city ?? null],
  );
  return rows.map(toCinema);
}

export async function findCinemaById(id: number, db: Queryable = pool): Promise<Cinema | null> {
  const { rows } = await db.query<CinemaRow>(`SELECT ${CINEMA_COLUMNS} FROM cinemas WHERE id = $1`, [id]);
  return rows[0] ? toCinema(rows[0]) : null;
}

export async function insertCinema(cinema: CinemaWrite, db: Queryable = pool): Promise<Cinema> {
  const { rows } = await db.query<CinemaRow>(
    `INSERT INTO cinemas (name, city, address) VALUES ($1, $2, $3) RETURNING ${CINEMA_COLUMNS}`,
    [cinema.name, cinema.city, cinema.address],
  );
  return toCinema(rows[0]);
}

export async function updateCinemaById(
  id: number,
  fields: Partial<CinemaWrite>,
  db: Queryable = pool,
): Promise<Cinema | null> {
  const entries = Object.entries(fields).filter(([, value]) => value !== undefined);
  if (entries.length === 0) return findCinemaById(id, db);

  // Les noms de colonnes viennent de WRITE_COLUMNS, jamais de la requête : seules les valeurs sont paramétrées
  const sets = entries.map(([key], i) => `${WRITE_COLUMNS[key as keyof CinemaWrite]} = $${i + 2}`);
  const { rows } = await db.query<CinemaRow>(
    `UPDATE cinemas SET ${sets.join(", ")} WHERE id = $1 RETURNING ${CINEMA_COLUMNS}`,
    [id, ...entries.map(([, value]) => value)],
  );
  return rows[0] ? toCinema(rows[0]) : null;
}

export async function deleteCinemaById(id: number, db: Queryable = pool): Promise<boolean> {
  const { rowCount } = await db.query("DELETE FROM cinemas WHERE id = $1", [id]);
  return rowCount === 1;
}
