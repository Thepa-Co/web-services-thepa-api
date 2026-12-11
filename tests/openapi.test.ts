import { describe, expect, it } from "vitest";
import request from "supertest";
import SwaggerParser from "@apidevtools/swagger-parser";
import { app } from "../src/app.js";

describe("Documentation OpenAPI", () => {
  it("GET /docs/openapi.json renvoie un document OpenAPI valide", async () => {
    const res = await request(app).get("/docs/openapi.json");

    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe("3.0.3");
    expect(res.body.paths).toHaveProperty("/users");
    expect(res.body.paths).toHaveProperty("/users/{id}");

    // Lève une erreur si le document ne respecte pas la norme OpenAPI
    await expect(SwaggerParser.validate(structuredClone(res.body))).resolves.toBeDefined();
  });

  it("documente chaque réponse de Users avec un exemple, et les erreurs au format Problem", async () => {
    const { body } = await request(app).get("/docs/openapi.json");
    type Media = { schema?: { $ref?: string }; example?: unknown; examples?: object };
    type Operation = {
      requestBody?: { content: Record<string, Media> };
      responses: Record<string, { content?: Record<string, Media> }>;
    };

    for (const path of ["/users", "/users/{id}"]) {
      for (const [method, op] of Object.entries(body.paths[path] as Record<string, Operation>)) {
        const where = `${method.toUpperCase()} ${path}`;

        if (op.requestBody) {
          expect(op.requestBody.content["application/json"].example, `${where} : corps`).toBeDefined();
        }

        for (const [status, response] of Object.entries(op.responses)) {
          if (status === "204") continue;
          if (Number(status) >= 400) {
            const problem = response.content?.["application/problem+json"];
            expect(problem?.schema?.$ref, `${where} ${status}`).toBe("#/components/schemas/Problem");
            expect(Object.keys(problem?.examples ?? {}).length, `${where} ${status} : exemples`).toBeGreaterThan(0);
          } else {
            expect(response.content?.["application/json"].example, `${where} ${status} : exemple`).toBeDefined();
          }
        }
      }
    }
  });

  it("GET /docs/ affiche Swagger UI", async () => {
    const res = await request(app).get("/docs/");

    expect(res.status).toBe(200);
    expect(res.type).toBe("text/html");
  });
});