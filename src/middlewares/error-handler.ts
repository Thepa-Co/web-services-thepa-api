import { STATUS_CODES } from "node:http";
import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { HttpError } from "../errors/http-error.js";

type Problem = {
  status: number;
  title: string;
  detail?: string;
  errors?: { path: string; message: string }[];
};

export const notFound: RequestHandler = (req, _res, next) => {
  next(new HttpError(404, "Not Found", `Aucune route pour ${req.method} ${req.originalUrl}`));
};

// Format RFC 7807 : https://www.rfc-editor.org/rfc/rfc7807
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let problem: Problem;

  if (err instanceof HttpError) {
    problem = { status: err.status, title: err.title, detail: err.detail };
  } else if (err instanceof ZodError) {
    problem = {
      status: 400,
      title: "Bad Request",
      detail: "Données invalides",
      // Un champ inconnu (objet strict) est signalé par Zod sans chemin : on nomme chaque champ refusé
      errors: err.issues.flatMap((issue) =>
        issue.code === "unrecognized_keys"
          ? issue.keys.map((key) => ({ path: [...issue.path, key].map(String).join("."), message: "Champ inconnu" }))
          : [{ path: issue.path.map(String).join("."), message: issue.message }],
      ),
    };
  } else if (err?.expose && typeof err.status === "number") {
    // Erreurs client levées par Express lui-même (ex. JSON mal formé)
    problem = { status: err.status, title: STATUS_CODES[err.status] ?? "Error", detail: err.message };
  } else {
    console.error(err);
    problem = { status: 500, title: "Internal Server Error" };
  }

  res
    .status(problem.status)
    .type("application/problem+json")
    .json({ type: "about:blank", ...problem, instance: req.originalUrl });
};
