import { Router } from "express";
import { validateBody } from "../middlewares/validate.js";
import {
  createScreeningSchema,
  replaceScreeningSchema,
  screeningIdSchema,
  screeningQuerySchema,
  updateScreeningSchema,
} from "./screenings.schema.js";
import {
  createScreening,
  deleteScreening,
  getScreening,
  listScreenings,
  updateScreening,
} from "./screenings.service.js";

export const screeningsRouter = Router();

screeningsRouter.get("/", async (req, res) => {
  res.json(await listScreenings(screeningQuerySchema.parse(req.query)));
});

screeningsRouter.get("/:id", async (req, res) => {
  res.json(await getScreening(screeningIdSchema.parse(req.params.id)));
});

screeningsRouter.post("/", validateBody(createScreeningSchema), async (req, res) => {
  const screening = await createScreening(req.body);
  res.status(201).location(`/api/v1/screenings/${screening.id}`).json(screening);
});

screeningsRouter.put("/:id", validateBody(replaceScreeningSchema), async (req, res) => {
  res.json(await updateScreening(screeningIdSchema.parse(req.params.id), req.body));
});

screeningsRouter.patch("/:id", validateBody(updateScreeningSchema), async (req, res) => {
  res.json(await updateScreening(screeningIdSchema.parse(req.params.id), req.body));
});

screeningsRouter.delete("/:id", async (req, res) => {
  await deleteScreening(screeningIdSchema.parse(req.params.id));
  res.status(204).end();
});
