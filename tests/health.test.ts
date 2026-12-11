import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";

describe("GET /health", () => {
  it("répond 200 quand la base est joignable", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", db: "ok" });
  });

  describe("préfixe d'URI", () => {
    it("sert les utilisateurs sous /api/v1/users", async () => {
      const res = await request(app).post("/api/v1/users").send({});
      expect(res.status).toBe(400);
      expect(res.body.detail).toBe("Données invalides");
    });

    it("ne sert plus l'ancien préfixe /v1/users", async () => {
      const res = await request(app).post("/v1/users").send({});
      expect(res.status).toBe(404);
    });
  });
});
