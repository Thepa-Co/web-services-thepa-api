import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";

describe("GET /health", () => {
  it("répond 200 quand la base est joignable", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", db: "ok" });
  });

  describe("routes utilisateurs", () => {
    it.each(["/api/v1/users", "/v1/users"])("accepte le préfixe %s", async (path) => {
      const res = await request(app).post(path).send({});
      expect(res.status).toBe(400);
      expect(res.body.detail).toBe("Données invalides");
    });
  });
});
