import { Router } from "express";
import { validateBody } from "../middlewares/validate.js";
import { checkInIdSchema, checkInQuerySchema, createCheckInSchema } from "./check-ins.schema.js";
import { createCheckIn, deleteCheckIn, getCheckIn, listCheckIns } from "./check-ins.service.js";

// Pas de PUT ni de PATCH : un check-in est un événement horodaté. Corriger un scan = DELETE puis POST.
export const checkInsRouter = Router();

checkInsRouter.get("/", async (req, res) => {
  res.json(await listCheckIns(checkInQuerySchema.parse(req.query)));
});

checkInsRouter.get("/:id", async (req, res) => {
  res.json(await getCheckIn(checkInIdSchema.parse(req.params.id)));
});

checkInsRouter.post("/", validateBody(createCheckInSchema), async (req, res) => {
  const checkIn = await createCheckIn(req.body);
  res.status(201).location(`/api/v1/check-ins/${checkIn.id}`).json(checkIn);
});

checkInsRouter.delete("/:id", async (req, res) => {
  await deleteCheckIn(checkInIdSchema.parse(req.params.id));
  res.status(204).end();
});
