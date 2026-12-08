import express from "express";
import { errorHandler, notFound } from "./middlewares/error-handler.js";
import { healthRouter } from "./modules/health/health.routes.js";

export const app = express();

app.use(express.json());

app.use("/health", healthRouter);

app.use(notFound);
app.use(errorHandler);
