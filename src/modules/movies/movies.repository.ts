import { randomUUID } from "node:crypto";
import { pool, type Queryable } from "../../db/index.js";
import type { CreateMovieInput, UpdateMovieInput } from "./movies.schemas.js";

export type Movie = CreateMovieInput & {
  id: string;
  createdAt: Date;
};

type MovieRow = {
  id: string;
  title: string;
  duration: number;
  genre: string;
  release_date: string;
  synopsis: string;
  created_at: Date;
};

const MOVIE_COLUMNS = "id, title, duration, genre, to_char(release_date, 'YYYY-MM-DD') AS release_date, synopsis, created_at";
const WRITE_COLUMNS: Record<keyof CreateMovieInput, string> = {
  title: "title",
  duration: "duration",
  genre: "genre",
  releaseDate: "release_date",
  synopsis: "synopsis",
};

function toMovie(row: MovieRow): Movie {
  return {
    id: row.id,
    title: row.title,
    duration: row.duration,
    genre: row.genre,
    releaseDate: row.release_date,
    synopsis: row.synopsis,
    createdAt: row.created_at,
  };
}

export async function findAllMovies(db: Queryable = pool): Promise<Movie[]> {
  const { rows } = await db.query<MovieRow>(`SELECT ${MOVIE_COLUMNS} FROM movies ORDER BY created_at, id`);
  return rows.map(toMovie);
}

export async function findMovieById(id: string, db: Queryable = pool): Promise<Movie | null> {
  const { rows } = await db.query<MovieRow>(`SELECT ${MOVIE_COLUMNS} FROM movies WHERE id = $1`, [id]);
  return rows[0] ? toMovie(rows[0]) : null;
}

export async function insertMovie(input: CreateMovieInput, db: Queryable = pool): Promise<Movie> {
  const { rows } = await db.query<MovieRow>(
    `INSERT INTO movies (id, title, duration, genre, release_date, synopsis)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${MOVIE_COLUMNS}`,
    [randomUUID(), input.title, input.duration, input.genre, input.releaseDate, input.synopsis],
  );
  return toMovie(rows[0]);
}

export async function updateMovieById(id: string, fields: UpdateMovieInput, db: Queryable = pool): Promise<Movie | null> {
  const entries = Object.entries(fields).filter(([, value]) => value !== undefined);
  if (entries.length === 0) return findMovieById(id, db);

  const sets = entries.map(([key], i) => `${WRITE_COLUMNS[key as keyof CreateMovieInput]} = $${i + 2}`);
  const { rows } = await db.query<MovieRow>(
    `UPDATE movies SET ${sets.join(", ")} WHERE id = $1 RETURNING ${MOVIE_COLUMNS}`,
    [id, ...entries.map(([, value]) => value)],
  );
  return rows[0] ? toMovie(rows[0]) : null;
}

export async function deleteMovieById(id: string, db: Queryable = pool): Promise<boolean> {
  const { rowCount } = await db.query("DELETE FROM movies WHERE id = $1", [id]);
  return rowCount === 1;
}
