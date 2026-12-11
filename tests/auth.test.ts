import { describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";

const user = {
  email: "auth@test.fr",
  password: "motdepasse",
  firstName: "Alice",
  lastName: "Martin",
};

describe("Authentification", () => {
  it("inscrit, connecte, retrouve la session puis déconnecte", async () => {
    const registered = await request(app).post("/api/v1/auth/register").send(user);
    expect(registered.status).toBe(201);
    expect(registered.body.role).toBe("user");
    expect(JSON.stringify(registered.body)).not.toMatch(/password|hash/i);

    const login = await request(app).post("/api/v1/auth/login").send({ email: "AUTH@test.fr", password: user.password });
    expect(login.status).toBe(200);
    const authorization = `Bearer ${login.body.token}`;
    const session = await request(app).get("/api/v1/auth/session").set("Authorization", authorization);
    expect(session.status).toBe(200);
    expect(session.body.email).toBe(user.email);
    expect((await request(app).post("/api/v1/auth/logout").set("Authorization", authorization)).status).toBe(204);
    expect((await request(app).get("/api/v1/auth/session").set("Authorization", authorization)).status).toBe(401);
  });

  it("refuse les identifiants erronés et les rôles fournis à l'inscription", async () => {
    expect((await request(app).post("/api/v1/auth/register").send({ ...user, role: "admin" })).status).toBe(400);
    await request(app).post("/api/v1/auth/register").send(user);
    for (const body of [
      { email: user.email, password: "incorrect" },
      { email: "absent@test.fr", password: user.password },
    ]) {
      expect((await request(app).post("/api/v1/auth/login").send(body)).status).toBe(401);
    }
    expect((await request(app).get("/api/v1/auth/session")).status).toBe(401);
    expect((await request(app).post("/api/v1/auth/register").send(user)).status).toBe(409);
  });
});
