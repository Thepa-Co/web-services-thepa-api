import { Router } from "express";
import { validateBody } from "../middlewares/validate.js";
import { createUserSchema, replaceUserSchema, updateUserSchema, userIdSchema } from "./users.schema.js";
import { createUser, deleteUser, getUser, listUsers, updateUser } from "./users.service.js";

export const usersRouter = Router();

usersRouter.get("/", async (_req, res) => {
  res.json(await listUsers());
});

usersRouter.get("/:id", async (req, res) => {
  res.json(await getUser(userIdSchema.parse(req.params.id)));
});

usersRouter.post("/", validateBody(createUserSchema), async (req, res) => {
  const user = await createUser(req.body);
  res.status(201).location(`/api/v1/users/${user.id}`).json(user);
});

usersRouter.put("/:id", validateBody(replaceUserSchema), async (req, res) => {
  res.json(await updateUser(userIdSchema.parse(req.params.id), req.body));
});

usersRouter.patch("/:id", validateBody(updateUserSchema), async (req, res) => {
  res.json(await updateUser(userIdSchema.parse(req.params.id), req.body));
});

usersRouter.delete("/:id", async (req, res) => {
  await deleteUser(userIdSchema.parse(req.params.id));
  res.status(204).end();
});
