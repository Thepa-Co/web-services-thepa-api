import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { pool } from "../src/db/index.js";

// La base est vidée avant chaque test (tests/setup.ts) : cinéma, salle et films sont recréés en SQL
let cinemaId: number;
let roomId: number;
const MOVIE_ID = "movie-120";
const SHORT_MOVIE_ID = "movie-90";

beforeEach(async () => {
  const cinema = await pool.query<{ id: number }>(
    "INSERT INTO cinemas (name, city, address) VALUES ($1, $2, $3) RETURNING id",
    ["Cinéma test séances", "Lyon", "1 rue du Test"],
  );
  cinemaId = cinema.rows[0].id;
  const room = await pool.query<{ id: number }>(
    "INSERT INTO rooms (cinema_id, name, width, height) VALUES ($1, $2, $3, $4) RETURNING id",
    [cinemaId, "Salle 1", 10, 8],
  );
  roomId = room.rows[0].id;
  await pool.query(
    `INSERT INTO movies (id, title, duration, genre, release_date, synopsis)
     VALUES ($1, 'Film long', 120, 'drame', '2026-01-01', 'Synopsis'),
            ($2, 'Film court', 90, 'comédie', '2026-01-01', 'Synopsis')`,
    [MOVIE_ID, SHORT_MOVIE_ID],
  );
});

function createScreening(body: Record<string, unknown> = {}) {
  return request(app)
    .post("/api/v1/screenings")
    .send({ movieId: MOVIE_ID, roomId, startsAt: "2026-12-10T20:00:00Z", ...body });
}

describe("POST /api/v1/screenings", () => {
  it("crée la séance et calcule endsAt (durée + 15 min) : 201 + Location", async () => {
    const res = await createScreening();
    expect(res.status).toBe(201);
    expect(res.headers.location).toBe(`/api/v1/screenings/${res.body.id}`);
    expect(res.body).toMatchObject({
      movieId: MOVIE_ID,
      roomId,
      startsAt: "2026-12-10T20:00:00.000Z",
      endsAt: "2026-12-10T22:15:00.000Z",
    });
  });

  it("ignore un endsAt envoyé par le client", async () => {
    const res = await createScreening({ endsAt: "2030-01-01T00:00:00Z" });
    expect(res.status).toBe(201);
    expect(res.body.endsAt).toBe("2026-12-10T22:15:00.000Z");
  });

  it("refuse un corps invalide : 400", async () => {
    const res = await request(app).post("/api/v1/screenings").send({ movieId: MOVIE_ID, roomId: -1, startsAt: "demain" });
    expect(res.status).toBe(400);
    expect(res.headers["content-type"]).toContain("application/problem+json");
  });

  it("répond 404 si le film n'existe pas", async () => {
    const res = await createScreening({ movieId: "inconnu" });
    expect(res.status).toBe(404);
    expect(res.body.detail).toContain("Film");
  });

  it("répond 404 si la salle n'existe pas", async () => {
    const res = await createScreening({ roomId: 999999999 });
    expect(res.status).toBe(404);
    expect(res.body.detail).toContain("Salle");
  });
});

describe("GET /api/v1/screenings", () => {
  it("filtre par film, cinéma et date : 200", async () => {
    await createScreening();
    await createScreening({ movieId: SHORT_MOVIE_ID, startsAt: "2026-12-11T20:00:00Z" });

    const byMovie = await request(app).get(`/api/v1/screenings?movieId=${SHORT_MOVIE_ID}`);
    expect(byMovie.status).toBe(200);
    expect(byMovie.body).toHaveLength(1);

    const byCinema = await request(app).get(`/api/v1/screenings?cinemaId=${cinemaId}`);
    expect(byCinema.body).toHaveLength(2);

    const byOtherCinema = await request(app).get("/api/v1/screenings?cinemaId=999999999");
    expect(byOtherCinema.body).toHaveLength(0);

    const byDate = await request(app).get("/api/v1/screenings?date=2026-12-10");
    expect(byDate.body).toHaveLength(1);
    expect(byDate.body[0].movieId).toBe(MOVIE_ID);
  });

  it("prend la date en heure de Paris (23h30 UTC = lendemain à Paris)", async () => {
    await createScreening({ startsAt: "2026-12-10T23:30:00Z" });
    expect((await request(app).get("/api/v1/screenings?date=2026-12-10")).body).toHaveLength(0);
    expect((await request(app).get("/api/v1/screenings?date=2026-12-11")).body).toHaveLength(1);
  });

  it("refuse un filtre invalide : 400", async () => {
    const res = await request(app).get("/api/v1/screenings?date=10-12-2026");
    expect(res.status).toBe(400);
  });
});

describe("/api/v1/screenings/:id", () => {
  it("GET renvoie la séance : 200", async () => {
    const { body: screening } = await createScreening();
    const res = await request(app).get(`/api/v1/screenings/${screening.id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(screening.id);
  });

  it("GET répond 404 pour une séance inconnue", async () => {
    const res = await request(app).get("/api/v1/screenings/999999999");
    expect(res.status).toBe(404);
  });

  it("PUT remplace la séance et recalcule endsAt : 200", async () => {
    const { body: screening } = await createScreening();
    const res = await request(app)
      .put(`/api/v1/screenings/${screening.id}`)
      .send({ movieId: SHORT_MOVIE_ID, roomId, startsAt: "2026-12-12T18:00:00Z" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ movieId: SHORT_MOVIE_ID, endsAt: "2026-12-12T19:45:00.000Z" });
  });

  it("PUT refuse une représentation incomplète : 400", async () => {
    const { body: screening } = await createScreening();
    const res = await request(app).put(`/api/v1/screenings/${screening.id}`).send({ startsAt: "2026-12-12T18:00:00Z" });
    expect(res.status).toBe(400);
  });

  it("PUT répond 404 si le film n'existe pas", async () => {
    const { body: screening } = await createScreening();
    const res = await request(app)
      .put(`/api/v1/screenings/${screening.id}`)
      .send({ movieId: "inconnu", roomId, startsAt: "2026-12-12T18:00:00Z" });
    expect(res.status).toBe(404);
  });

  it("PATCH décale l'horaire et recalcule endsAt : 200", async () => {
    const { body: screening } = await createScreening();
    const res = await request(app).patch(`/api/v1/screenings/${screening.id}`).send({ startsAt: "2026-12-10T21:00:00Z" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ movieId: MOVIE_ID, roomId, endsAt: "2026-12-10T23:15:00.000Z" });
  });

  it("PATCH répond 404 pour une séance inconnue", async () => {
    const res = await request(app).patch("/api/v1/screenings/999999999").send({ startsAt: "2026-12-10T21:00:00Z" });
    expect(res.status).toBe(404);
  });

  it("DELETE supprime la séance : 204 puis 404", async () => {
    const { body: screening } = await createScreening();
    expect((await request(app).delete(`/api/v1/screenings/${screening.id}`)).status).toBe(204);
    expect((await request(app).get(`/api/v1/screenings/${screening.id}`)).status).toBe(404);
  });

  it("DELETE répond 404 pour une séance inconnue", async () => {
    const res = await request(app).delete("/api/v1/screenings/999999999");
    expect(res.status).toBe(404);
  });
});
