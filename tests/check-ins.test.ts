import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { pool } from "../src/db/index.js";

// La base est vidée avant chaque test (tests/setup.ts) : tout le contexte est recréé en SQL
let staffId: number;
let userId: number;
let screeningId: number;

beforeEach(async () => {
  const cinema = await pool.query<{ id: number }>(
    "INSERT INTO cinemas (name, city, address) VALUES ('Cinéma test check-ins', 'Lyon', '1 rue du Test') RETURNING id",
  );
  const cinemaId = cinema.rows[0].id;
  const users = await pool.query<{ id: number }>(
    `INSERT INTO users (email, password_hash, first_name, last_name, role, cinema_id)
     VALUES ('staff@test.fr', 'x', 'Sam', 'Staff', 'staff', $1),
            ('client@test.fr', 'x', 'Cleo', 'Client', 'user', NULL)
     RETURNING id`,
    [cinemaId],
  );
  [staffId, userId] = users.rows.map((r) => r.id);
  const room = await pool.query<{ id: number }>(
    "INSERT INTO rooms (cinema_id, name, width, height) VALUES ($1, 'Salle 1', 10, 8) RETURNING id",
    [cinemaId],
  );
  await pool.query(
    `INSERT INTO movies (id, title, duration, genre, release_date, synopsis)
     VALUES ('movie-1', 'Film', 120, 'drame', '2026-01-01', 'Synopsis')`,
  );
  const screening = await pool.query<{ id: number }>(
    `INSERT INTO screenings (movie_id, room_id, starts_at, ends_at)
     VALUES ('movie-1', $1, '2026-12-10T20:00:00Z', '2026-12-10T22:15:00Z') RETURNING id`,
    [room.rows[0].id],
  );
  screeningId = screening.rows[0].id;
});

async function createBooking(status: string): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    "INSERT INTO bookings (user_id, screening_id, status) VALUES ($1, $2, $3) RETURNING id",
    [userId, screeningId, status],
  );
  return rows[0].id;
}

async function bookingStatus(id: number): Promise<string> {
  const { rows } = await pool.query<{ status: string }>("SELECT status FROM bookings WHERE id = $1", [id]);
  return rows[0].status;
}

async function ticketCodeOf(bookingId: number): Promise<string> {
  const { rows } = await pool.query<{ ticket_code: string }>("SELECT ticket_code FROM bookings WHERE id = $1", [
    bookingId,
  ]);
  return rows[0].ticket_code;
}

// Simule le scan du QR : on envoie le code du billet de la réservation, pas son id
async function scan(bookingId: number, body: Record<string, unknown> = {}) {
  const ticketCode = await ticketCodeOf(bookingId);
  return request(app).post("/api/v1/check-ins").send({ ticketCode, staffId, ...body });
}

describe("POST /api/v1/check-ins", () => {
  it("scanne un billet confirmé : 201 + Location, réservation passée à used", async () => {
    const bookingId = await createBooking("confirmed");
    const res = await scan(bookingId);
    expect(res.status).toBe(201);
    expect(res.headers.location).toBe(`/api/v1/check-ins/${res.body.id}`);
    expect(res.body).toMatchObject({ bookingId, staffId });
    expect(res.body.scannedAt).toBeDefined();
    expect(await bookingStatus(bookingId)).toBe("used");
  });

  it("refuse un double scan : 409", async () => {
    const bookingId = await createBooking("confirmed");
    await scan(bookingId);
    const res = await scan(bookingId);
    expect(res.status).toBe(409);
    expect(res.headers["content-type"]).toContain("application/problem+json");
  });

  it.each(["pending", "cancelled", "expired"])("refuse une réservation %s : 422 sans rien écrire", async (status) => {
    const bookingId = await createBooking(status);
    const res = await scan(bookingId);
    expect(res.status).toBe(422);
    expect(await bookingStatus(bookingId)).toBe(status);
    expect((await request(app).get(`/api/v1/check-ins?bookingId=${bookingId}`)).body).toHaveLength(0);
  });

  it("répond 404 si aucun billet ne correspond au code scanné", async () => {
    const res = await request(app).post("/api/v1/check-ins").send({ ticketCode: "code-inconnu", staffId });
    expect(res.status).toBe(404);
    expect(res.body.detail).toContain("code-inconnu");
  });

  it("refuse l'ancien corps { bookingId } : 400", async () => {
    const bookingId = await createBooking("confirmed");
    const res = await request(app).post("/api/v1/check-ins").send({ bookingId, staffId });
    expect(res.status).toBe(400);
    expect(await bookingStatus(bookingId)).toBe("confirmed");
  });

  it("répond 404 si le membre du staff n'existe pas", async () => {
    const bookingId = await createBooking("confirmed");
    const res = await scan(bookingId, { staffId: 999999999 });
    expect(res.status).toBe(404);
    expect(res.body.detail).toContain("Utilisateur");
    expect(await bookingStatus(bookingId)).toBe("confirmed");
  });

  it("refuse un corps invalide ou un champ inconnu : 400", async () => {
    expect((await request(app).post("/api/v1/check-ins").send({ ticketCode: 42, staffId })).status).toBe(400);
    expect((await request(app).post("/api/v1/check-ins").send({ ticketCode: "  ", staffId })).status).toBe(400);
    const bookingId = await createBooking("confirmed");
    expect((await scan(bookingId, { scannedAt: "2026-01-01T00:00:00Z" })).status).toBe(400);
  });
});

describe("GET /api/v1/check-ins", () => {
  it("liste les check-ins et filtre par bookingId : 200", async () => {
    const first = await createBooking("confirmed");
    const second = await createBooking("confirmed");
    await scan(first);
    await scan(second);

    const all = await request(app).get("/api/v1/check-ins");
    expect(all.status).toBe(200);
    expect(all.body).toHaveLength(2);

    const filtered = await request(app).get(`/api/v1/check-ins?bookingId=${second}`);
    expect(filtered.body).toHaveLength(1);
    expect(filtered.body[0].bookingId).toBe(second);
  });

  it("refuse un filtre invalide : 400", async () => {
    expect((await request(app).get("/api/v1/check-ins?bookingId=abc")).status).toBe(400);
  });
});

describe("/api/v1/check-ins/:id", () => {
  it("GET renvoie le check-in : 200", async () => {
    const { body: checkIn } = await scan(await createBooking("confirmed"));
    const res = await request(app).get(`/api/v1/check-ins/${checkIn.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: checkIn.id, bookingId: checkIn.bookingId });
  });

  it("GET répond 404 pour un check-in inconnu", async () => {
    expect((await request(app).get("/api/v1/check-ins/999999999")).status).toBe(404);
  });

  it("DELETE annule le scan : 204, réservation de nouveau confirmed et rescannable", async () => {
    const bookingId = await createBooking("confirmed");
    const { body: checkIn } = await scan(bookingId);

    expect((await request(app).delete(`/api/v1/check-ins/${checkIn.id}`)).status).toBe(204);
    expect((await request(app).get(`/api/v1/check-ins/${checkIn.id}`)).status).toBe(404);
    expect(await bookingStatus(bookingId)).toBe("confirmed");
    expect((await scan(bookingId)).status).toBe(201);
  });

  it("DELETE répond 404 pour un check-in inconnu", async () => {
    expect((await request(app).delete("/api/v1/check-ins/999999999")).status).toBe(404);
  });

  it("PUT et PATCH n'existent pas : 404", async () => {
    const { body: checkIn } = await scan(await createBooking("confirmed"));
    expect((await request(app).put(`/api/v1/check-ins/${checkIn.id}`).send({})).status).toBe(404);
    expect((await request(app).patch(`/api/v1/check-ins/${checkIn.id}`).send({})).status).toBe(404);
  });
});
