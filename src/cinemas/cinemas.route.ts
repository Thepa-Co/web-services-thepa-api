import { Router } from "express";
import { validateBody } from "../middlewares/validate.js";
import {
  cinemaIdSchema,
  createCinemaSchema,
  listCinemasQuerySchema,
  replaceCinemaSchema,
  updateCinemaSchema,
} from "./cinemas.schema.js";
import { createCinema, deleteCinema, getCinema, listCinemas, updateCinema } from "./cinemas.service.js";

export const cinemasRouter = Router();

cinemasRouter.get("/", async (req, res) => {
  const { city } = listCinemasQuerySchema.parse(req.query);
  res.json(await listCinemas(city));
});

cinemasRouter.get("/:id", async (req, res) => {
  res.json(await getCinema(cinemaIdSchema.parse(req.params.id)));
});

cinemasRouter.post("/", validateBody(createCinemaSchema), async (req, res) => {
  const cinema = await createCinema(req.body);
  res.status(201).location(`/api/v1/cinemas/${cinema.id}`).json(cinema);
});

cinemasRouter.put("/:id", validateBody(replaceCinemaSchema), async (req, res) => {
  res.json(await updateCinema(cinemaIdSchema.parse(req.params.id), req.body));
});

cinemasRouter.patch("/:id", validateBody(updateCinemaSchema), async (req, res) => {
  res.json(await updateCinema(cinemaIdSchema.parse(req.params.id), req.body));
});

cinemasRouter.delete("/:id", async (req, res) => {
  await deleteCinema(cinemaIdSchema.parse(req.params.id));
  res.status(204).end();
});
