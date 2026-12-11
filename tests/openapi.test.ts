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

  it("GET /docs/ affiche Swagger UI", async () => {
    const res = await request(app).get("/docs/");

    expect(res.status).toBe(200);
    expect(res.type).toBe("text/html");
  });
});