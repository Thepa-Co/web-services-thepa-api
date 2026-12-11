import { STATUS_CODES } from "node:http";
import type { ErrorRequestHandler, RequestHandler } from "express";
import pg from "pg";
import { ZodError } from "zod";
import { HttpError } from "../errors/http-error.js";

// Contrat d'erreur de l'API (RFC 7807, application/problem+json) :
// { type, title, status, detail?, instance, errors?: [{ path, message }] }
// - errors n'apparaît que sur un 400 de validation, un élément par champ refusé
// - un 500 ne renvoie jamais de detail : ni message interne, ni stack trace
export type Problem = {
  status: number;
  title: string;
  detail?: string;
  errors?: { path: string; message: string }[];
};

const UNIQUE_VIOLATION = "23505";
const DATA_EXCEPTION_CLASS = "22"; // ex. 22P02 : format invalide, 22001 : texte trop long

export const notFound: RequestHandler = (req, _res, next) => {
  next(new HttpError(404, "Not Found", `Aucune route pour ${req.method} ${req.originalUrl}`));
};

function toProblem(err: unknown): Problem {
  if (err instanceof HttpError) {
    return { status: err.status, title: err.title, detail: err.detail };
  }

  if (err instanceof ZodError) {
    return {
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
  }

  // Filet de sécurité pour les erreurs Postgres qu'un service n'a pas traduites.
  // Le message Postgres n'est jamais renvoyé : il décrit le schéma de la base.
  if (err instanceof pg.DatabaseError) {
    if (err.code?.startsWith(DATA_EXCEPTION_CLASS)) {
      return { status: 400, title: "Bad Request", detail: "Une valeur est invalide ou hors limites" };
    }
    if (err.code === UNIQUE_VIOLATION) {
      return { status: 409, title: "Conflict", detail: "Cette ressource existe déjà" };
    }
  }

  // Erreurs client levées par Express lui-même (JSON mal formé, corps trop gros…)
  const e = err as { expose?: boolean; status?: unknown; type?: string; message?: string };
  if (e?.expose && typeof e.status === "number" && e.status >= 400 && e.status < 500) {
    const detail = e.type === "entity.parse.failed" ? "Le corps de la requête n'est pas un JSON valide" : e.message;
    return { status: e.status, title: STATUS_CODES[e.status] ?? "Error", detail };
  }

  return { status: 500, title: "Internal Server Error" };
}

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  // Réponse déjà partie : on laisse Express couper la connexion
  if (res.headersSent) return next(err);

  const problem = toProblem(err);
  if (problem.status >= 500) console.error(err);

  res
    .status(problem.status)
    .type("application/problem+json")
    .json({ type: "about:blank", ...problem, instance: req.originalUrl });
};
