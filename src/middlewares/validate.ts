import type { RequestHandler } from "express";
import type { ZodType } from "zod";

// En cas d'échec, la ZodError part dans le gestionnaire d'erreurs (400).
export const validateBody =
  (schema: ZodType): RequestHandler =>
  (req, _res, next) => {
    req.body = schema.parse(req.body);
    next();
  };
