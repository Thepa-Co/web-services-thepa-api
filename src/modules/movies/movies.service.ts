import { HttpError } from "../../errors/http-error.js";
import {
  deleteMovieById,
  findAllMovies,
  findMovieById,
  insertMovie,
  updateMovieById,
  type Movie,
} from "./movies.repository.js";
import type { CreateMovieInput, UpdateMovieInput } from "./movies.schemas.js";

function notFound(id: string): HttpError {
  return new HttpError(404, "Not Found", `Film ${id} introuvable`);
}

export function listMovies(): Promise<Movie[]> {
  return findAllMovies();
}

export async function getMovie(id: string): Promise<Movie> {
  const movie = await findMovieById(id);
  if (!movie) throw notFound(id);
  return movie;
}

export function createMovie(input: CreateMovieInput): Promise<Movie> {
  return insertMovie(input);
}

export async function updateMovie(id: string, input: UpdateMovieInput): Promise<Movie> {
  const movie = await updateMovieById(id, input);
  if (!movie) throw notFound(id);
  return movie;
}

export async function deleteMovie(id: string): Promise<void> {
  if (!(await deleteMovieById(id))) throw notFound(id);
}
