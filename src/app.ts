import express from "express";
import { errorHandler, notFound } from "./middlewares/error-handler.js";
import { healthRouter } from "./health/health.route.js";
import { usersRouter } from "./users/users.route.js";

export const app = express();

app.use(express.json());

app.use("/health", healthRouter);
app.use("/api/v1/users", usersRouter);

app.use(notFound);
app.use(errorHandler);
