import { OpenApiGeneratorV3 } from "@asteasolutions/zod-to-openapi";
import { registry } from "./registry.js";
import "../users/users.openapi.js";

export function generateOpenApiDocument() {
  const generator = new OpenApiGeneratorV3(registry.definitions);

  return generator.generateDocument({
    openapi: "3.0.3",
    info: {
      title: "Thépa API",
      version: "1.0.0",
      description: "API de réservation de séances de cinéma",
    },
    servers: [{ url: "/api/v1" }],
  });
}