import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";

// Vérifie que les opérations du CRUD Users fonctionnent ensemble, pas seulement isolément.
// La base est réinitialisée avant chaque test par tests/setup.ts (resetDb).
describe("Workflow complet /api/v1/users", () => {
  it("enchaîne POST, GET, PATCH, DELETE puis GET 404", async () => {
    const payload = {
      email: "workflow@test.fr",
      password: "motdepasse",
      firstName: "Wanda",
      lastName: "Flow",
    };

    // 1. Création : 201 + Location, on récupère l'id
    const created = await request(app).post("/api/v1/users").send(payload);
    expect(created.status).toBe(201);
    const id: number = created.body.id;
    expect(created.headers.location).toBe(`/api/v1/users/${id}`);

    // 2. Lecture : 200, mêmes données que celles envoyées
    const read = await request(app).get(created.headers.location);
    expect(read.status).toBe(200);
    expect(read.body).toMatchObject({
      id,
      email: payload.email,
      firstName: payload.firstName,
      lastName: payload.lastName,
      role: "user",
      cinemaId: null,
    });

    // 3. Modification partielle : 200, seul le champ modifié a changé
    const patched = await request(app).patch(`/api/v1/users/${id}`).send({ firstName: "Wendy" });
    expect(patched.status).toBe(200);
    expect(patched.body).toEqual({ ...read.body, firstName: "Wendy" });

    // 4. Suppression : 204
    const deleted = await request(app).delete(`/api/v1/users/${id}`);
    expect(deleted.status).toBe(204);

    // 5. Relecture : 404, la ressource a disparu
    const gone = await request(app).get(`/api/v1/users/${id}`);
    expect(gone.status).toBe(404);
  });
});
