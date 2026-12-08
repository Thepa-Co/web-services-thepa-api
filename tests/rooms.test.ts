import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { pool } from "../src/db/index.js";

// Pas encore de CRUD Cinemas : le cinéma de test est créé directement en SQL
let cinemaId: number;

beforeAll(async () => {
  const { rows } = await pool.query<{ id: number }>(
    "INSERT INTO cinemas (name, city, address) VALUES ($1, $2, $3) RETURNING id",
    ["Cinéma test rooms", "Lyon", "1 rue du Test"],
  );
  cinemaId = rows[0].id;
});

afterAll(async () => {
  await pool.query("DELETE FROM rooms WHERE cinema_id = $1", [cinemaId]);
  await pool.query("DELETE FROM cinemas WHERE id = $1", [cinemaId]);
});

async function createRoom(name: string) {
  return request(app).post(`/api/v1/cinemas/${cinemaId}/rooms`).send({ name, width: 12, height: 8 });
}

describe("POST /api/v1/cinemas/:cinemaId/rooms", () => {
  it("crée la salle : 201 + Location", async () => {
    const res = await createRoom("Salle 1");
    expect(res.status).toBe(201);
    expect(res.headers.location).toBe(`/api/v1/rooms/${res.body.id}`);
    expect(res.body).toMatchObject({ cinemaId, name: "Salle 1", width: 12, height: 8 });
  });

  it("refuse un nom déjà pris dans le cinéma : 409", async () => {
    await createRoom("Salle doublon");
    const res = await createRoom("Salle doublon");
    expect(res.status).toBe(409);
  });

  it("refuse un corps invalide : 400", async () => {
    const res = await request(app).post(`/api/v1/cinemas/${cinemaId}/rooms`).send({ name: "", width: -1 });
    expect(res.status).toBe(400);
    expect(res.headers["content-type"]).toContain("application/problem+json");
  });

  it("répond 404 si le cinéma n'existe pas", async () => {
    const res = await request(app).post("/api/v1/cinemas/999999999/rooms").send({ name: "X", width: 1, height: 1 });
    expect(res.status).toBe(404);
  });
});

describe("GET /api/v1/cinemas/:cinemaId/rooms", () => {
  it("liste les salles du cinéma : 200", async () => {
    await createRoom("Salle liste");
    const res = await request(app).get(`/api/v1/cinemas/${cinemaId}/rooms`);
    expect(res.status).toBe(200);
    expect(res.body.map((room: { name: string }) => room.name)).toContain("Salle liste");
  });

  it("répond 404 si le cinéma n'existe pas", async () => {
    const res = await request(app).get("/api/v1/cinemas/999999999/rooms");
    expect(res.status).toBe(404);
  });
});

describe("/api/v1/rooms/:id", () => {
  it("GET répond 404 pour une salle inconnue", async () => {
    const res = await request(app).get("/api/v1/rooms/999999999");
    expect(res.status).toBe(404);
  });

  it("PUT renomme la salle si la taille est inchangée : 200", async () => {
    const { body: room } = await createRoom("Salle à remplacer");
    const res = await request(app).put(`/api/v1/rooms/${room.id}`).send({ name: "Salle remplacée", width: 12, height: 8 });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe("Salle remplacée");
  });

  it("PUT refuse un changement de taille : 409", async () => {
    const { body: room } = await createRoom("Salle taille figée");
    const res = await request(app).put(`/api/v1/rooms/${room.id}`).send({ name: "Salle taille figée", width: 20, height: 8 });
    expect(res.status).toBe(409);
  });

  it("PUT refuse une représentation incomplète : 400", async () => {
    const { body: room } = await createRoom("Salle incomplète");
    const res = await request(app).put(`/api/v1/rooms/${room.id}`).send({ name: "Sans taille" });
    expect(res.status).toBe(400);
  });

  it("PATCH renomme la salle : 200", async () => {
    const { body: room } = await createRoom("Salle à renommer");
    const res = await request(app).patch(`/api/v1/rooms/${room.id}`).send({ name: "Salle renommée" });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe("Salle renommée");
  });

  it("PATCH refuse un autre champ que name : 400", async () => {
    const { body: room } = await createRoom("Salle patch taille");
    const res = await request(app).patch(`/api/v1/rooms/${room.id}`).send({ width: 30 });
    expect(res.status).toBe(400);
  });

  it("DELETE supprime la salle : 204 puis 404", async () => {
    const { body: room } = await createRoom("Salle à supprimer");
    expect((await request(app).delete(`/api/v1/rooms/${room.id}`)).status).toBe(204);
    expect((await request(app).get(`/api/v1/rooms/${room.id}`)).status).toBe(404);
  });
});
