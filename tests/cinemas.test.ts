import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";

const cinema = { name: "Ciné Lumière", city: "Lyon", address: "1 rue du Cinéma" };

async function createCinema(body = cinema) {
  const res = await request(app).post("/api/v1/cinemas").send(body);
  expect(res.status).toBe(201);
  return res.body as { id: number };
}

describe("CRUD /api/v1/cinemas", () => {
  it("crée un cinéma : 201, en-tête Location et ressource complète", async () => {
    const res = await request(app).post("/api/v1/cinemas").send(cinema);

    expect(res.status).toBe(201);
    expect(res.headers.location).toBe(`/api/v1/cinemas/${res.body.id}`);
    expect(res.body).toMatchObject(cinema);
    expect(res.body).toHaveProperty("createdAt");
  });

  it("filtre la liste par ville, sans tenir compte de la casse", async () => {
    await createCinema();
    await createCinema({ name: "Ciné Rex", city: "Paris", address: "2 rue du Film" });

    const res = await request(app).get("/api/v1/cinemas?city=lyon");

    expect(res.status).toBe(200);
    expect(res.body.map((c: { city: string }) => c.city)).toEqual(["Lyon"]);
  });

  it("remplace un cinéma avec PUT et le modifie partiellement avec PATCH", async () => {
    const { id } = await createCinema();

    const put = await request(app)
      .put(`/api/v1/cinemas/${id}`)
      .send({ name: "Ciné Lumière 2", city: "Lyon", address: "3 rue du Cinéma" });
    expect(put.status).toBe(200);
    expect(put.body).toMatchObject({ name: "Ciné Lumière 2", address: "3 rue du Cinéma" });

    const patch = await request(app).patch(`/api/v1/cinemas/${id}`).send({ name: "Ciné Lumière 3" });
    expect(patch.status).toBe(200);
    expect(patch.body).toMatchObject({ name: "Ciné Lumière 3", address: "3 rue du Cinéma" });
  });

  it("refuse un corps invalide avec 400 au format RFC 7807", async () => {
    const res = await request(app).post("/api/v1/cinemas").send({ name: "Sans ville" });

    expect(res.status).toBe(400);
    expect(res.headers["content-type"]).toContain("application/problem+json");
    expect(res.body.errors.map((e: { path: string }) => e.path)).toEqual(["city", "address"]);
  });

  it("refuse un PUT incomplet avec 400", async () => {
    const { id } = await createCinema();

    const res = await request(app).put(`/api/v1/cinemas/${id}`).send({ name: "Seulement le nom" });

    expect(res.status).toBe(400);
  });

  it("répond 404 pour un cinéma inexistant", async () => {
    const res = await request(app).get("/api/v1/cinemas/999999");

    expect(res.status).toBe(404);
    expect(res.body.detail).toBe("Cinéma 999999 introuvable");
  });

  it("supprime un cinéma : 204, puis 404", async () => {
    const { id } = await createCinema();

    expect((await request(app).delete(`/api/v1/cinemas/${id}`)).status).toBe(204);
    expect((await request(app).get(`/api/v1/cinemas/${id}`)).status).toBe(404);
  });

  it("refuse de supprimer un cinéma qui a encore du staff avec 409", async () => {
    const { id } = await createCinema();
    const staff = await request(app).post("/api/v1/users").send({
      email: "staff@test.fr",
      password: "motdepasse",
      firstName: "Sam",
      lastName: "Staff",
      role: "staff",
      cinemaId: id,
    });
    expect(staff.status).toBe(201);

    const res = await request(app).delete(`/api/v1/cinemas/${id}`);

    expect(res.status).toBe(409);
  });
});
