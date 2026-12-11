import { z } from "zod";
import { registry } from "./registry.js";

// Forme des erreurs renvoyées par error-handler.ts (RFC 7807).
export const ProblemSchema = registry.register(
  "Problem",
  z.object({
    type: z.string().openapi({ example: "about:blank" }),
    title: z.string().openapi({ example: "Bad Request" }),
    status: z.number().int().openapi({ example: 400 }),
    detail: z.string().optional().openapi({ example: "Données invalides" }),
    errors: z
      .array(z.object({ path: z.string(), message: z.string() }))
      .optional()
      .openapi({ example: [{ path: "email", message: "Invalid email address" }] }),
    instance: z.string().openapi({ example: "/api/v1/users" }),
  }),
);

// Raccourci pour décrire une réponse d'erreur dans une route
export function problemResponse(description: string) {
  return {
    description,
    content: { "application/problem+json": { schema: ProblemSchema } },
  };
}