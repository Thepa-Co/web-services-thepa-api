import "./openapi/registry.js";
import express from "express";
import { errorHandler, notFound } from "./middlewares/error-handler.js";
import { cinemasRouter } from "./cinemas/cinemas.route.js";
import { healthRouter } from "./health/health.route.js";
import { moviesRouter } from "./modules/movies/movies.routes.js";
import { usersRouter } from "./users/users.route.js";
import { authRouter } from "./users/auth.route.js";
import { cinemaRoomsRouter, roomsRouter } from "./rooms/rooms.route.js";
import { screeningsRouter } from "./screenings/screenings.route.js";
import { bookingsRouter, screeningBookingsRouter, userBookingsRouter } from "./bookings/bookings.route.js";
import { checkInsRouter } from "./check-ins/check-ins.route.js";
import swaggerUi from "swagger-ui-express";
import { generateOpenApiDocument } from "./openapi/document.js";


export const app = express();

app.use(express.json());

app.use("/health", healthRouter);
app.use("/api/v1/auth", authRouter);
app.use(["/api/v1/movies", "/v1/movies"], moviesRouter);
app.use("/api/v1/users/:userId/bookings", userBookingsRouter);       
app.use(["/api/v1/users", "/v1/users"], usersRouter);
app.use("/api/v1/cinemas/:cinemaId/rooms", cinemaRoomsRouter);
app.use("/api/v1/cinemas", cinemasRouter);
app.use("/api/v1/rooms", roomsRouter);
app.use("/api/v1/screenings/:screeningId/bookings", screeningBookingsRouter);
app.use("/api/v1/screenings", screeningsRouter);
app.use("/api/v1/bookings", bookingsRouter);
app.use("/api/v1/check-ins", checkInsRouter);


// Documentation OpenAPI générée depuis les schémas Zod
const openApiDocument = generateOpenApiDocument();
app.get("/docs/openapi.json", (_req, res) => {
  res.json(openApiDocument);
});
app.use("/docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));

app.use(notFound);
app.use(errorHandler);
