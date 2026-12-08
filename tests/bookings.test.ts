import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { pool } from "../src/db/index.js";

// La base est vidée avant chaque test (tests/setup.ts) : toute la chaîne est recréée en SQL
let userId: number;
let screeningId: number;
let seatIds: number[];

beforeEach(async () => {
  const user = await pool.query<{ id: number }>(
    `INSERT INTO users (email, password_hash, first_name, last_name)
     VALUES ('client@test.local', 'hash', 'Client', 'Test') RETURNING id`,
  );
  userId = user.rows[0].id;

  const cinema = await pool.query<{ id: number }>(
    "INSERT INTO cinemas (name, city, address) VALUES ('Cinéma test', 'Lyon', '1 rue du Test') RETURNING id",
  );
  const room = await pool.query<{ id: number }>(
    "INSERT INTO rooms (cinema_id, name, width, height) VALUES ($1, 'Salle 1', 3, 1) RETURNING id",
    [cinema.rows[0].id],
  );
  const roomId = room.rows[0].id;

  const seats = await pool.query<{ id: number }>(
    `INSERT INTO seats (room_id, row_label, number, x, y, type)
     VALUES ($1, 'A', 1, 0, 0, 'standard'), ($1, 'A', 2, 1, 0, 'standard'), ($1, 'A', 3, 2, 0, 'standard')
     RETURNING id`,
    [roomId],
  );
  seatIds = seats.rows.map((row) => row.id);

  await pool.query(
    `INSERT INTO movies (id, title, duration, genre, release_date, synopsis)
     VALUES ('movie-test', 'Film test', 120, 'drame', '2026-01-01', 'Synopsis')`,
  );
  const screening = await pool.query<{ id: number }>(
    `INSERT INTO screenings (movie_id, room_id, starts_at, ends_at)
     VALUES ('movie-test', $1, '2026-12-20T20:00:00Z', '2026-12-20T22:15:00Z') RETURNING id`,
    [roomId],
  );
  screeningId = screening.rows[0].id;
});

function createBooking(body: Record<string, unknown> = {}) {
  return request(app)
    .post(`/api/v1/screenings/${screeningId}/bookings`)
    .send({ userId, seats: [{ seatId: seatIds[0], tariff: "full" }], ...body });
}

describe("POST /api/v1/screenings/:screeningId/bookings", () => {
  it("crée la réservation en pending : 201 + Location", async () => {
    const res = await createBooking();
    expect(res.status).toBe(201);
    expect(res.headers.location).toBe(`/api/v1/bookings/${res.body.id}`);
    expect(res.body).toMatchObject({
      userId,
      screeningId,
      status: "pending",
      seats: [{ seatId: seatIds[0], tariff: "full" }],
    });
  });

  it("répond 404 si la séance n'existe pas", async () => {
    const res = await request(app)
      .post("/api/v1/screenings/999999/bookings")
      .send({ userId, seats: [{ seatId: seatIds[0], tariff: "full" }] });
    expect(res.status).toBe(404);
    expect(res.headers["content-type"]).toContain("application/problem+json");
  });

  it("refuse une réservation sans siège : 400", async () => {
    const res = await createBooking({ seats: [] });
    expect(res.status).toBe(400);
  });

  it("refuse un tarif inconnu : 400", async () => {
    const res = await createBooking({ seats: [{ seatId: seatIds[0], tariff: "gratuit" }] });
    expect(res.status).toBe(400);
  });

  it("refuse un siège déjà pris pour la séance : 409", async () => {
    await createBooking();
    const res = await createBooking();
    expect(res.status).toBe(409);
  });
});

describe("GET /api/v1/bookings/:id", () => {
  it("renvoie la réservation : 200", async () => {
    const { body: booking } = await createBooking();
    const res = await request(app).get(`/api/v1/bookings/${booking.id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(booking.id);
  });

  it("répond 404 pour une réservation inconnue", async () => {
    const res = await request(app).get("/api/v1/bookings/999999");
    expect(res.status).toBe(404);
  });
});

describe("GET /api/v1/users/:userId/bookings", () => {
  it("liste les réservations de l'utilisateur : 200", async () => {
    await createBooking();
    const res = await request(app).get(`/api/v1/users/${userId}/bookings`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  it("répond 404 si l'utilisateur n'existe pas", async () => {
    const res = await request(app).get("/api/v1/users/999999/bookings");
    expect(res.status).toBe(404);
  });
});

describe("PUT /api/v1/bookings/:id", () => {
  it("remplace les sièges d'une réservation pending : 200", async () => {
    const { body: booking } = await createBooking();
    const res = await request(app)
      .put(`/api/v1/bookings/${booking.id}`)
      .send({ seats: [{ seatId: seatIds[1], tariff: "reduced" }, { seatId: seatIds[2], tariff: "child" }] });
    expect(res.status).toBe(200);
    expect(res.body.seats).toEqual([
      { seatId: seatIds[1], tariff: "reduced", priceCents: 0 },
      { seatId: seatIds[2], tariff: "child", priceCents: 0 },
    ]);
  });

  it("refuse une représentation incomplète : 400", async () => {
    const { body: booking } = await createBooking();
    const res = await request(app).put(`/api/v1/bookings/${booking.id}`).send({});
    expect(res.status).toBe(400);
  });

  it("refuse status dans le corps (réservé au PATCH) : 400", async () => {
    const { body: booking } = await createBooking();
    const res = await request(app)
      .put(`/api/v1/bookings/${booking.id}`)
      .send({ seats: [{ seatId: seatIds[1], tariff: "full" }], status: "confirmed" });
    expect(res.status).toBe(400);
  });

  it("répond 404 pour une réservation inconnue", async () => {
    const res = await request(app)
      .put("/api/v1/bookings/999999")
      .send({ seats: [{ seatId: seatIds[1], tariff: "full" }] });
    expect(res.status).toBe(404);
  });

  it("refuse une réservation qui n'est plus pending : 422", async () => {
    const { body: booking } = await createBooking();
    await pool.query("UPDATE bookings SET status = 'confirmed' WHERE id = $1", [booking.id]);
    const res = await request(app)
      .put(`/api/v1/bookings/${booking.id}`)
      .send({ seats: [{ seatId: seatIds[1], tariff: "full" }] });
    expect(res.status).toBe(422);
  });
});

describe("PATCH /api/v1/bookings/:id", () => {
  it("change le statut : 200", async () => {
    const { body: booking } = await createBooking();
    const res = await request(app).patch(`/api/v1/bookings/${booking.id}`).send({ status: "confirmed" });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("confirmed");
  });

  it("refuse un corps vide : 400", async () => {
    const { body: booking } = await createBooking();
    const res = await request(app).patch(`/api/v1/bookings/${booking.id}`).send({});
    expect(res.status).toBe(400);
  });

  it("répond 404 pour une réservation inconnue", async () => {
    const res = await request(app).patch("/api/v1/bookings/999999").send({ status: "confirmed" });
    expect(res.status).toBe(404);
  });
});
