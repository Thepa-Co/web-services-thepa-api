import { Router } from "express";
import { validateBody } from "../../middlewares/validate.js";
import { createMovieSchema, listMoviesQuerySchema, movieIdSchema, updateMovieSchema } from "./movies.schemas.js";
import { createMovie, deleteMovie, getMovie, listMovies, updateMovie } from "./movies.service.js";

export const moviesRouter = Router();

moviesRouter.get("/", async (req, res) => {
  listMoviesQuerySchema.parse(req.query);
  res.json(await listMovies());
});

moviesRouter.get("/:id", async (req, res) => {
  res.json(await getMovie(movieIdSchema.parse(req.params.id)));
});

moviesRouter.post("/", validateBody(createMovieSchema), async (req, res) => {
  const movie = await createMovie(req.body);
  res.status(201).location(`${req.baseUrl}/${encodeURIComponent(movie.id)}`).json(movie);
});

moviesRouter.patch("/:id", validateBody(updateMovieSchema), async (req, res) => {
  res.json(await updateMovie(movieIdSchema.parse(req.params.id), req.body));
});

moviesRouter.delete("/:id", async (req, res) => {
  await deleteMovie(movieIdSchema.parse(req.params.id));
  res.status(204).end();
});
