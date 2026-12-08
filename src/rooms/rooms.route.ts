import { Router, type Request } from "express";
import { validateBody } from "../middlewares/validate.js";
import {
  cinemaIdSchema,
  createRoomSchema,
  replaceRoomSchema,
  roomIdSchema,
  updateRoomSchema,
} from "./rooms.schema.js";
import { createRoom, deleteRoom, getRoom, listCinemaRooms, replaceRoom, updateRoom } from "./rooms.service.js";

// Monté sur /api/v1/cinemas/:cinemaId/rooms : une salle se crée et se liste dans son cinéma
export const cinemaRoomsRouter = Router({ mergeParams: true });

// :cinemaId vient du chemin de montage : on déclare son type, Express ne peut pas le déduire de "/"
type CinemaParams = { cinemaId: string };

cinemaRoomsRouter.get("/", async (req: Request<CinemaParams>, res) => {
  res.json(await listCinemaRooms(cinemaIdSchema.parse(req.params.cinemaId)));
});

cinemaRoomsRouter.post("/", validateBody(createRoomSchema), async (req: Request<CinemaParams>, res) => {
  const room = await createRoom(cinemaIdSchema.parse(req.params.cinemaId), req.body);
  res.status(201).location(`/api/v1/rooms/${room.id}`).json(room);
});

// Monté sur /api/v1/rooms : une salle existante s'adresse directement par son id
export const roomsRouter = Router();

roomsRouter.get("/:id", async (req, res) => {
  res.json(await getRoom(roomIdSchema.parse(req.params.id)));
});

roomsRouter.put("/:id", validateBody(replaceRoomSchema), async (req, res) => {
  res.json(await replaceRoom(roomIdSchema.parse(req.params.id), req.body));
});

roomsRouter.patch("/:id", validateBody(updateRoomSchema), async (req, res) => {
  res.json(await updateRoom(roomIdSchema.parse(req.params.id), req.body));
});

roomsRouter.delete("/:id", async (req, res) => {
  await deleteRoom(roomIdSchema.parse(req.params.id));
  res.status(204).end();
});
