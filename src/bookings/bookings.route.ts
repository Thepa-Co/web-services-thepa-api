import { Router, type Request } from "express";
import { validateBody } from "../middlewares/validate.js";
import {
  bookingIdSchema,
  createBookingSchema,
  replaceBookingSchema,
  screeningIdSchema,
  updateBookingSchema,
  userIdSchema,
} from "./bookings.schema.js";
import {
  createBooking,
  getBooking,
  listUserBookings,
  replaceBooking,
  updateBooking,
} from "./bookings.service.js";

// Monté sur /api/v1/screenings/:screeningId/bookings : une réservation se crée pour une séance
export const screeningBookingsRouter = Router({ mergeParams: true });

type ScreeningParams = { screeningId: string };

screeningBookingsRouter.post("/", validateBody(createBookingSchema), async (req: Request<ScreeningParams>, res) => {
  const booking = await createBooking(screeningIdSchema.parse(req.params.screeningId), req.body);
  res.status(201).location(`/api/v1/bookings/${booking.id}`).json(booking);
});

// Monté sur /api/v1/users/:userId/bookings : les réservations d'un utilisateur
export const userBookingsRouter = Router({ mergeParams: true });

type UserParams = { userId: string };

userBookingsRouter.get("/", async (req: Request<UserParams>, res) => {
  res.json(await listUserBookings(userIdSchema.parse(req.params.userId)));
});

// Monté sur /api/v1/bookings : une réservation existante s'adresse directement par son id
export const bookingsRouter = Router();

bookingsRouter.get("/:id", async (req, res) => {
  res.json(await getBooking(bookingIdSchema.parse(req.params.id)));
});

bookingsRouter.put("/:id", validateBody(replaceBookingSchema), async (req, res) => {
  res.json(await replaceBooking(bookingIdSchema.parse(req.params.id), req.body));
});

bookingsRouter.patch("/:id", validateBody(updateBookingSchema), async (req, res) => {
  res.json(await updateBooking(bookingIdSchema.parse(req.params.id), req.body));
});
