import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { pool } from "../src/db/index.js";

// resetDb() vide la base avant chaque test : le cinéma est donc recréé à chaque fois
let cinemaId: number;

beforeEach(async () => {
  const res = await request(app)
    .post("/api/v1/cinemas")
    .send({ name: "Cinéma test rooms", city: "Lyon", address: "1 rue du Test" });
  expect(res.status).toBe(201);
  cinemaId = res.body.id;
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

  it("DELETE refuse une salle qui a des séances : 409, la salle reste en place", async () => {
    const { body: room } = await createRoom("Salle programmée");
    await pool.query(
      `INSERT INTO movies (id, title, duration, genre, release_date, synopsis)
       VALUES ('movie-rooms', 'Film', 120, 'drame', '2026-01-01', 'Synopsis')`,
    );
    await pool.query(
      `INSERT INTO screenings (movie_id, room_id, starts_at, ends_at)
       VALUES ('movie-rooms', $1, '2026-12-10T20:00:00Z', '2026-12-10T22:15:00Z')`,
      [room.id],
    );

    const res = await request(app).delete(`/api/v1/rooms/${room.id}`);
    expect(res.status).toBe(409);
    expect(res.headers["content-type"]).toContain("application/problem+json");
    expect((await request(app).get(`/api/v1/rooms/${room.id}`)).status).toBe(200);
  });
});
