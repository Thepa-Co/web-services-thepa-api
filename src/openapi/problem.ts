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

type ProblemExample = { summary: string; value: z.infer<typeof ProblemSchema> };

// Raccourci pour décrire une réponse d'erreur dans une route.
// Chaque exemple nommé apparaît dans la liste déroulante de Swagger UI.
export function problemResponse(description: string, examples?: Record<string, ProblemExample>) {
  return {
    description,
    content: { "application/problem+json": { schema: ProblemSchema, examples } },
  };
}